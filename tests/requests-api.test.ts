import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { GET as getRequestDetails } from "@/app/api/requests/[id]/route";
import { POST as cancelRequest } from "@/app/api/requests/[id]/cancel/route";
import { getRequestById, summarizeRequests } from "@/lib/db/request-queries";
import { demoPendingRequestId } from "@/lib/demo";
import { getLiveSimulatorHub } from "@/lib/live-simulator-hub";
import type { LiveEvent } from "@/lib/live-events";
import type { RequestDetails } from "@/lib/requests";
import { getCurrentSession } from "@/lib/session";

vi.mock("@/lib/session", () => ({
	getCurrentSession: vi.fn(),
}));

const mockedGetSession = vi.mocked(getCurrentSession);

const adminSession = {
	user: {
		id: "demo-admin",
		name: "Jordan Hayes",
		email: "admin@metrodispatch.test",
		role: "admin",
	},
} as Awaited<ReturnType<typeof getCurrentSession>>;

const viewerSession = {
	user: {
		id: "demo-viewer",
		name: "Morgan Lee",
		email: "viewer@metrodispatch.test",
		role: "viewer",
	},
} as Awaited<ReturnType<typeof getCurrentSession>>;

const TRUSTED_ORIGIN = "http://localhost:3000";

function makeCancelRequest(id: string, headers?: HeadersInit) {
	return new Request(`${TRUSTED_ORIGIN}/api/requests/${id}/cancel`, {
		method: "POST",
		headers,
	});
}

function makeDetailsRequest(id: string) {
	return new Request(`${TRUSTED_ORIGIN}/api/requests/${id}`, {
		method: "GET",
	});
}

describe("Request details and admin cancellation APIs", () => {
	let tempDir: string;
	let templateDbPath: string;
	let testCounter = 0;

	beforeAll(() => {
		tempDir = mkdtempSync(join(tmpdir(), "metrodispatch-vitest-"));
		templateDbPath = join(tempDir, "template.sqlite");
		const env = { ...process.env, DATABASE_PATH: templateDbPath };
		execFileSync("pnpm", ["db:migrate"], { env, stdio: "pipe" });
		execFileSync("pnpm", ["db:seed"], { env, stdio: "pipe" });
	});

	beforeEach(() => {
		testCounter += 1;
		const dbPath = join(tempDir, `case-${testCounter}.sqlite`);
		copyFileSync(templateDbPath, dbPath);
		process.env.DATABASE_PATH = dbPath;
		process.env.BETTER_AUTH_URL = TRUSTED_ORIGIN;
		mockedGetSession.mockReset();
	});

	afterAll(() => {
		rmSync(tempDir, { recursive: true, force: true });
	});

	it("returns 401 for signed-out access to details and cancellation", async () => {
		mockedGetSession.mockResolvedValue(null);

		const detailsRes = await getRequestDetails(
			makeDetailsRequest(demoPendingRequestId),
			{ params: Promise.resolve({ id: demoPendingRequestId }) },
		);
		expect(detailsRes.status).toBe(401);
		expect(detailsRes.headers.get("cache-control")).toBe("private, no-store");

		const cancelRes = await cancelRequest(
			makeCancelRequest(demoPendingRequestId, { origin: TRUSTED_ORIGIN }),
			{ params: Promise.resolve({ id: demoPendingRequestId }) },
		);
		expect(cancelRes.status).toBe(401);
		expect(cancelRes.headers.get("cache-control")).toBe("private, no-store");
	});

	it("allows both admin and viewer roles to inspect request details", async () => {
		for (const session of [adminSession, viewerSession]) {
			mockedGetSession.mockResolvedValue(session);

			const res = await getRequestDetails(
				makeDetailsRequest(demoPendingRequestId),
				{ params: Promise.resolve({ id: demoPendingRequestId }) },
			);

			expect(res.status).toBe(200);
			expect(res.headers.get("cache-control")).toBe("private, no-store");

			const body = (await res.json()) as RequestDetails;
			expect(body.id).toBe(demoPendingRequestId);
			expect(body.status).toBe("pending");
			expect(body.customerName).toBeTruthy();
			expect(body.provider).toBeNull();
			expect(typeof body.pickup.latitude).toBe("number");
			expect(typeof body.pickup.longitude).toBe("number");
			expect(typeof body.destination.latitude).toBe("number");
			expect(typeof body.destination.longitude).toBe("number");
			expect(Number.isNaN(Date.parse(body.createdAt))).toBe(false);
			expect(Number.isNaN(Date.parse(body.updatedAt))).toBe(false);
		}
	});

	it("returns 404 for unknown requests and 400 for malformed IDs", async () => {
		mockedGetSession.mockResolvedValue(adminSession);

		const unknownDetails = await getRequestDetails(
			makeDetailsRequest("REQ-9999"),
			{ params: Promise.resolve({ id: "REQ-9999" }) },
		);
		expect(unknownDetails.status).toBe(404);

		const unknownCancel = await cancelRequest(
			makeCancelRequest("REQ-9999", { origin: TRUSTED_ORIGIN }),
			{ params: Promise.resolve({ id: "REQ-9999" }) },
		);
		expect(unknownCancel.status).toBe(404);

		const invalidDetails = await getRequestDetails(
			makeDetailsRequest("bad id!"),
			{ params: Promise.resolve({ id: "bad id!" }) },
		);
		expect(invalidDetails.status).toBe(400);
	});

	it("rejects cancellation from a Read-only Viewer with 403", async () => {
		mockedGetSession.mockResolvedValue(viewerSession);

		const res = await cancelRequest(
			makeCancelRequest(demoPendingRequestId, { origin: TRUSTED_ORIGIN }),
			{ params: Promise.resolve({ id: demoPendingRequestId }) },
		);

		expect(res.status).toBe(403);
		expect(getRequestById(demoPendingRequestId)?.status).toBe("pending");
	});

	it("rejects cancellation from an untrusted or missing origin with 403", async () => {
		mockedGetSession.mockResolvedValue(adminSession);

		const untrusted = await cancelRequest(
			makeCancelRequest(demoPendingRequestId, {
				origin: "https://evil.example",
			}),
			{ params: Promise.resolve({ id: demoPendingRequestId }) },
		);
		expect(untrusted.status).toBe(403);

		const missingOrigin = await cancelRequest(
			makeCancelRequest(demoPendingRequestId),
			{ params: Promise.resolve({ id: demoPendingRequestId }) },
		);
		expect(missingOrigin.status).toBe(403);
		expect(getRequestById(demoPendingRequestId)?.status).toBe("pending");
	});

	it("allows an Operations Admin to cancel a pending request and updates summary counts", async () => {
		mockedGetSession.mockResolvedValue(adminSession);
		const beforeSummary = summarizeRequests();
		const beforeDetails = getRequestById(demoPendingRequestId);

		const res = await cancelRequest(
			makeCancelRequest(demoPendingRequestId, { origin: TRUSTED_ORIGIN }),
			{ params: Promise.resolve({ id: demoPendingRequestId }) },
		);

		expect(res.status).toBe(200);
		expect(res.headers.get("cache-control")).toBe("private, no-store");

		const body = (await res.json()) as RequestDetails;
		expect(body.id).toBe(demoPendingRequestId);
		expect(body.status).toBe("cancelled");
		expect(Date.parse(body.updatedAt)).toBeGreaterThanOrEqual(
			Date.parse(beforeDetails!.updatedAt),
		);

		const afterSummary = summarizeRequests();
		expect(afterSummary.pending).toBe(beforeSummary.pending - 1);
		expect(afterSummary.cancelled).toBe(beforeSummary.cancelled + 1);
	});

	it("broadcasts only successful cancellations with the shared simulator sequence", async () => {
		mockedGetSession.mockResolvedValue(adminSession);
		const hub = getLiveSimulatorHub();
		const received: LiveEvent[] = [];
		const unsubscribe = hub.subscribe(event => received.push(event));
		try {
			const previous = hub.stepNow();
			const response = await cancelRequest(
				makeCancelRequest(demoPendingRequestId, { origin: TRUSTED_ORIGIN }),
				{ params: Promise.resolve({ id: demoPendingRequestId }) },
			);
			expect(response.status).toBe(200);
			const event = received.at(-1)!;
			expect(event.sequence).toBeGreaterThan(previous.at(-1)!.sequence);
			expect(event).toMatchObject({
				entityId: demoPendingRequestId,
				entityType: "request",
				payload: { status: "cancelled" },
			});
			expect(getRequestById(event.entityId)?.status).toBe("cancelled");
			const count = received.length;
			const conflict = await cancelRequest(
				makeCancelRequest(demoPendingRequestId, { origin: TRUSTED_ORIGIN }),
				{ params: Promise.resolve({ id: demoPendingRequestId }) },
			);
			expect(conflict.status).toBe(409);
			expect(received).toHaveLength(count);
			mockedGetSession.mockResolvedValue(viewerSession);
			const denied = await cancelRequest(
				makeCancelRequest("REQ-1002", { origin: TRUSTED_ORIGIN }),
				{ params: Promise.resolve({ id: "REQ-1002" }) },
			);
			expect(denied.status).toBe(403);
			expect(received).toHaveLength(count);
		} finally {
			unsubscribe();
		}
	});

	it("produces one success and one 409 conflict for competing or repeated cancellations", async () => {
		mockedGetSession.mockResolvedValue(adminSession);

		const [first, second] = await Promise.all([
			cancelRequest(
				makeCancelRequest(demoPendingRequestId, { origin: TRUSTED_ORIGIN }),
				{ params: Promise.resolve({ id: demoPendingRequestId }) },
			),
			cancelRequest(
				makeCancelRequest(demoPendingRequestId, { origin: TRUSTED_ORIGIN }),
				{ params: Promise.resolve({ id: demoPendingRequestId }) },
			),
		]);

		const statuses = [first.status, second.status].sort();
		expect(statuses).toEqual([200, 409]);

		const third = await cancelRequest(
			makeCancelRequest(demoPendingRequestId, { origin: TRUSTED_ORIGIN }),
			{ params: Promise.resolve({ id: demoPendingRequestId }) },
		);
		expect(third.status).toBe(409);
	});
});
