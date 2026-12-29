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
import { GET as getLiveEvents } from "@/app/api/live/events/route";
import { listProviders } from "@/lib/db/provider-queries";
import { getRequestById, summarizeRequests } from "@/lib/db/request-queries";
import { demoPendingRequestId } from "@/lib/demo";
import {
	applyProviderEvent,
	createLiveEventTracker,
	type ProviderLiveEvent,
	type RequestLiveEvent,
	shouldAcceptLiveEvent,
} from "@/lib/live-events";
import {
	createSimulatorState,
	STALE_DEMO_PROVIDER_ID,
	stepSimulation,
} from "@/lib/live-simulator";
import { isProviderLocationStale } from "@/lib/providers";
import { getCurrentSession } from "@/lib/session";

vi.mock("@/lib/session", () => ({
	getCurrentSession: vi.fn(),
}));

const mockedGetSession = vi.mocked(getCurrentSession);

describe("Deterministic live simulator and event reconciliation", () => {
	let tempDir: string;
	let templateDbPath: string;
	let caseCounter = 0;

	beforeAll(() => {
		tempDir = mkdtempSync(join(tmpdir(), "metrodispatch-live-"));
		templateDbPath = join(tempDir, "template.sqlite");
		const env = { ...process.env, DATABASE_PATH: templateDbPath };
		execFileSync("pnpm", ["db:migrate"], { env, stdio: "pipe" });
		execFileSync("pnpm", ["db:seed"], { env, stdio: "pipe" });
	});

	beforeEach(() => {
		caseCounter += 1;
		const dbPath = join(tempDir, `case-${caseCounter}.sqlite`);
		copyFileSync(templateDbPath, dbPath);
		process.env.DATABASE_PATH = dbPath;
		mockedGetSession.mockReset();
	});

	afterAll(() => {
		rmSync(tempDir, { recursive: true, force: true });
	});

	it("returns 401 for signed-out access to GET /api/live/events", async () => {
		mockedGetSession.mockResolvedValue(null);

		const response = await getLiveEvents(
			new Request("http://localhost:3000/api/live/events"),
		);
		expect(response.status).toBe(401);
		expect(response.headers.get("cache-control")).toBe("private, no-store");
	});

	it("moves active providers in SQLite while keeping Carlos Mendez stale and REQ-1001 pending", () => {
		const state = createSimulatorState();
		const initialProviders = listProviders();
		const initialStale = initialProviders.find(
			(provider) => provider.id === STALE_DEMO_PROVIDER_ID,
		)!;
		const initialSummary = summarizeRequests();

		const baseTime = Date.now() + 1_000;
		const emittedRequestEvents: RequestLiveEvent[] = [];
		const emittedProviderEvents: ProviderLiveEvent[] = [];

		for (let step = 0; step < 20; step += 1) {
			const events = stepSimulation(state, new Date(baseTime + step * 2_500));
			for (const event of events) {
				if (event.entityType === "request") {
					emittedRequestEvents.push(event);
				} else {
					emittedProviderEvents.push(event);
				}
			}
		}

		expect(emittedProviderEvents.length).toBeGreaterThanOrEqual(20);
		expect(emittedRequestEvents.length).toBeGreaterThanOrEqual(4);
		expect(
			emittedRequestEvents.some(
				(event) => event.entityId === demoPendingRequestId,
			),
		).toBe(false);

		// REQ-1001 must remain pending for manual Admin cancellation
		expect(getRequestById(demoPendingRequestId)?.status).toBe("pending");

		// Carlos Mendez (PRO-3) must remain stale and untouched
		const updatedProviders = listProviders();
		const updatedStale = updatedProviders.find(
			(provider) => provider.id === STALE_DEMO_PROVIDER_ID,
		)!;
		expect(updatedStale.locationUpdatedAt).toBe(
			initialStale.locationUpdatedAt,
		);
		expect(
			isProviderLocationStale(updatedStale.locationUpdatedAt, baseTime + 50_000),
		).toBe(true);

		// Active providers must have updated in SQLite and match emitted events
		const lastPro1Event = [...emittedProviderEvents]
			.reverse()
			.find((event) => event.entityId === "PRO-1")!;
		const dbPro1 = updatedProviders.find((provider) => provider.id === "PRO-1")!;
		expect(dbPro1.latitude).toBe(lastPro1Event.payload.latitude);
		expect(dbPro1.longitude).toBe(lastPro1Event.payload.longitude);
		expect(dbPro1.locationUpdatedAt).toBe(
			lastPro1Event.payload.locationUpdatedAt,
		);

		// Request transitions must stay persisted in SQLite
		const lastRequestEvent =
			emittedRequestEvents[emittedRequestEvents.length - 1];
		expect(getRequestById(lastRequestEvent.entityId)?.status).toBe(
			lastRequestEvent.payload.status,
		);
		const updatedSummary = summarizeRequests();
		expect(
			updatedSummary.pending +
				updatedSummary.accepted +
				updatedSummary.completed +
				updatedSummary.cancelled,
		).toBe(
			initialSummary.pending +
				initialSummary.accepted +
				initialSummary.completed +
				initialSummary.cancelled + Math.floor(20 / 8),
		);
	});

	it("continues request lifecycles after a long run and a simulator restart", () => {
		const initial = summarizeRequests();
		const staleBefore = listProviders().find(p => p.id === STALE_DEMO_PROVIDER_ID)!.locationUpdatedAt;
		let state = createSimulatorState();
		const baseTime = Date.now();
		const seenIds = new Set<string>();
		let lateTransitions = 0;
		for (let step = 1; step <= 1_200; step += 1) {
			if (step === 601) state = createSimulatorState();
			for (const event of stepSimulation(state, new Date(baseTime + step * 2_000))) {
				if (event.entityType !== "request") continue;
				expect(getRequestById(event.entityId)?.status).toBe(event.payload.status);
				if (event.payload.status === "pending") {
					expect(seenIds.has(event.entityId)).toBe(false);
					seenIds.add(event.entityId);
				}
				if (step > 1_100 && event.payload.status !== "pending") lateTransitions++;
			}
		}
		const summary = summarizeRequests();
		expect(summary.total).toBe(initial.total + 150);
		expect(summary.pending).toBeGreaterThan(1);
		expect(summary.accepted).toBeGreaterThan(0);
		expect(lateTransitions).toBeGreaterThan(0);
		expect(getRequestById(demoPendingRequestId)?.status).toBe("pending");
		expect(listProviders().find(p => p.id === STALE_DEMO_PROVIDER_ID)?.locationUpdatedAt)
			.toBe(staleBefore);
	});

	it("rejects duplicate and out-of-order events without overwriting newer state", () => {
		const tracker = createLiveEventTracker();

		const newerEvent: ProviderLiveEvent = {
			eventId: "evt-10-PRO-1",
			sequence: 10,
			timestamp: "2026-12-29T01:00:10.000Z",
			entityType: "provider",
			entityId: "PRO-1",
			payload: {
				status: "en_route",
				latitude: 37.781,
				longitude: -122.411,
				locationUpdatedAt: "2026-12-29T01:00:10.000Z",
				assignedRequest: null,
			},
		};

		const duplicateEvent: ProviderLiveEvent = { ...newerEvent };

		const olderSequenceEvent: ProviderLiveEvent = {
			...newerEvent,
			eventId: "evt-9-PRO-1",
			sequence: 9,
			timestamp: "2026-12-29T01:00:11.000Z",
			payload: {
				...newerEvent.payload,
				latitude: 37.77,
			},
		};

		const olderTimestampEvent: ProviderLiveEvent = {
			...newerEvent,
			eventId: "evt-11-PRO-1",
			sequence: 11,
			timestamp: "2026-12-29T01:00:05.000Z",
			payload: {
				...newerEvent.payload,
				latitude: 37.771,
			},
		};

		expect(shouldAcceptLiveEvent(tracker, newerEvent)).toBe(true);
		expect(shouldAcceptLiveEvent(tracker, duplicateEvent)).toBe(false);
		expect(shouldAcceptLiveEvent(tracker, olderSequenceEvent)).toBe(false);
		expect(shouldAcceptLiveEvent(tracker, olderTimestampEvent)).toBe(false);

		const initialSnapshot = {
			providers: listProviders().map(provider => ({ ...provider, locationUpdatedAt: "2026-12-29T01:00:00.000Z" })),
			serverTime: "2026-12-29T01:00:00.000Z",
		};
		const afterNewer = applyProviderEvent(initialSnapshot, newerEvent);
		expect(
			afterNewer.providers.find((p) => p.id === "PRO-1")?.latitude,
		).toBe(37.781);
	});

});
