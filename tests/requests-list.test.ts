import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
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
import { GET as exportRequestsCsv } from "@/app/api/requests/export/route";
import { GET as listRequestsRoute } from "@/app/api/requests/route";
import { GET as getSummaryRoute } from "@/app/api/requests/summary/route";
import { formatCsvCell } from "@/lib/csv";
import { summarizeRequests } from "@/lib/db/request-queries";
import { demoPendingRequestId } from "@/lib/demo";
import type { RequestPage, RequestSummary } from "@/lib/requests";
import { getCurrentSession } from "@/lib/session";

vi.mock("@/lib/session", () => ({
	getCurrentSession: vi.fn(),
}));

const mockedGetSession = vi.mocked(getCurrentSession);

const viewerSession = {
	user: {
		id: "demo-viewer",
		name: "Morgan Lee",
		email: "viewer@metrodispatch.test",
		role: "viewer",
	},
} as Awaited<ReturnType<typeof getCurrentSession>>;

describe("Request list filtering, sorting, pagination, and CSV export", () => {
	let tempDir: string;
	let dbPath: string;

	beforeAll(() => {
		tempDir = mkdtempSync(join(tmpdir(), "metrodispatch-list-"));
		dbPath = join(tempDir, "list.sqlite");
		const env = { ...process.env, DATABASE_PATH: dbPath };
		execFileSync("pnpm", ["db:migrate"], { env, stdio: "pipe" });
		execFileSync("pnpm", ["db:seed"], { env, stdio: "pipe" });
	});

	beforeEach(() => {
		process.env.DATABASE_PATH = dbPath;
		mockedGetSession.mockReset();
	});

	afterAll(() => {
		rmSync(tempDir, { recursive: true, force: true });
	});

	it("returns 401 for signed-out access and 400 for invalid query filters", async () => {
		mockedGetSession.mockResolvedValue(null);

		const unauthList = await listRequestsRoute(
			new Request("http://localhost:3000/api/requests"),
		);
		expect(unauthList.status).toBe(401);

		const unauthExport = await exportRequestsCsv(
			new Request("http://localhost:3000/api/requests/export"),
		);
		expect(unauthExport.status).toBe(401);

		mockedGetSession.mockResolvedValue(viewerSession);
		const invalidStatus = await listRequestsRoute(
			new Request("http://localhost:3000/api/requests?status=unknown"),
		);
		expect(invalidStatus.status).toBe(400);

		const invalidPage = await listRequestsRoute(
			new Request("http://localhost:3000/api/requests?page=0"),
		);
		expect(invalidPage.status).toBe(400);
	});

	it("filters by status and search query while escaping LIKE wildcards", async () => {
		mockedGetSession.mockResolvedValue(viewerSession);
		const expectedPending = summarizeRequests().pending;

		const pendingRes = await listRequestsRoute(
			new Request("http://localhost:3000/api/requests?status=pending&pageSize=20"),
		);
		expect(pendingRes.status).toBe(200);
		const pendingPage = (await pendingRes.json()) as RequestPage;
		expect(pendingPage.total).toBe(expectedPending);
		expect(pendingPage.rows.every((row) => row.status === "pending")).toBe(true);
		expect(
			pendingPage.rows.some((row) => row.id === demoPendingRequestId),
		).toBe(true);

		const searchRes = await listRequestsRoute(
			new Request(`http://localhost:3000/api/requests?q=${demoPendingRequestId}`),
		);
		const searchPage = (await searchRes.json()) as RequestPage;
		expect(searchPage.total).toBe(1);
		expect(searchPage.rows[0].id).toBe(demoPendingRequestId);

		// SQL LIKE wildcard characters must be treated literally
		const wildcardRes = await listRequestsRoute(
			new Request("http://localhost:3000/api/requests?q=%25"),
		);
		const wildcardPage = (await wildcardRes.json()) as RequestPage;
		expect(wildcardPage.total).toBe(0);
	});

	it("paginates and sorts deterministically with disjoint pages", async () => {
		mockedGetSession.mockResolvedValue(viewerSession);

		const page1Res = await listRequestsRoute(
			new Request(
				"http://localhost:3000/api/requests?sort=id&direction=asc&page=1&pageSize=5",
			),
		);
		const page2Res = await listRequestsRoute(
			new Request(
				"http://localhost:3000/api/requests?sort=id&direction=asc&page=2&pageSize=5",
			),
		);

		const page1 = (await page1Res.json()) as RequestPage;
		const page2 = (await page2Res.json()) as RequestPage;

		expect(page1.total).toBe(84);
		expect(page1.rows).toHaveLength(5);
		expect(page2.rows).toHaveLength(5);

		const page1Ids = page1.rows.map((row) => row.id);
		const page2Ids = page2.rows.map((row) => row.id);
		expect(page1Ids[0]).toBe(demoPendingRequestId);
		expect(new Set([...page1Ids, ...page2Ids]).size).toBe(10);
	});

	it("exports filtered requests as CSV and neutralizes formula injection", async () => {
		mockedGetSession.mockResolvedValue(viewerSession);

		const res = await exportRequestsCsv(
			new Request("http://localhost:3000/api/requests/export?status=pending"),
		);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
		expect(res.headers.get("cache-control")).toBe("private, no-store");

		const csv = await res.text();
		const lines = csv.split("\r\n");
		const expectedPending = summarizeRequests().pending;
		expect(lines[0]).toBe(
			"Request ID,Customer,Assigned Provider,Status,Created,Last Updated",
		);
		expect(lines).toHaveLength(expectedPending + 1);
		expect(csv).toContain(demoPendingRequestId);

		// Formula injection and RFC-4180 quoting checks
		expect(formatCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
		expect(formatCsvCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
		expect(formatCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
	});

	it("uses UTC labels regardless of the server timezone and aggregates trend counts correctly", () => {
		const now = new Date();
		const utc = summarizeRequests("12h", now);
		vi.stubEnv("TZ", "America/Los_Angeles");
		try {
			expect(summarizeRequests("12h", now)).toEqual(utc);
			const expectedHour = String(now.getUTCHours()).padStart(2, "0");
			expect(utc.trend.at(-1)?.label).toBe(expectedHour);
			const week = summarizeRequests("7d", now);
			for (const status of ["pending", "accepted", "completed", "cancelled"] as const) {
				expect(week.trend.reduce((sum, bucket) => sum + bucket[status], 0)).toBe(week[status]);
			}
		} finally {
			vi.unstubAllEnvs();
		}
	});

	it("returns summary analytics across 12h, 24h, and 7d ranges and rejects invalid ranges", async () => {
		mockedGetSession.mockResolvedValue(viewerSession);

		const badRange = await getSummaryRoute(
			new Request("http://localhost:3000/api/requests/summary?range=30d"),
		);
		expect(badRange.status).toBe(400);

		for (const [range, expectedBuckets] of [
			["12h", 12],
			["24h", 12],
			["7d", 7],
		] as const) {
			const res = await getSummaryRoute(
				new Request(`http://localhost:3000/api/requests/summary?range=${range}`),
			);
			expect(res.status).toBe(200);
			const body = (await res.json()) as RequestSummary;
			expect(body.range).toBe(range);
			expect(body.total).toBe(84);
			expect(body.trend).toHaveLength(expectedBuckets);
			expect(body.fulfillmentRate).toBeGreaterThan(0);
		}
	});
});
