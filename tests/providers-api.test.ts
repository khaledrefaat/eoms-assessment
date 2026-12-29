import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getProviders } from "@/app/api/providers/route";
import {
	isProviderLocationStale,
	type ProvidersResponse,
	STALE_LOCATION_THRESHOLD_MS,
} from "@/lib/providers";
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

describe("GET /api/providers", () => {
	let tempDir: string;
	let dbPath: string;

	beforeAll(() => {
		tempDir = mkdtempSync(join(tmpdir(), "metrodispatch-providers-"));
		dbPath = join(tempDir, "providers.sqlite");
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

	it("returns 401 for signed-out requests", async () => {
		mockedGetSession.mockResolvedValue(null);

		const response = await getProviders();
		expect(response.status).toBe(401);
		expect(response.headers.get("cache-control")).toBe("private, no-store");
	});

	it("returns the six seeded providers with coordinates, statuses, and stale fixture for both roles", async () => {
		for (const session of [adminSession, viewerSession]) {
			mockedGetSession.mockResolvedValue(session);

			const response = await getProviders();
			expect(response.status).toBe(200);
			expect(response.headers.get("cache-control")).toBe("private, no-store");

			const body = (await response.json()) as ProvidersResponse;
			expect(body.providers).toHaveLength(6);
			expect(Number.isNaN(Date.parse(body.serverTime))).toBe(false);

			const nowMs = Date.parse(body.serverTime);
			const staleProviders = body.providers.filter((provider) =>
				isProviderLocationStale(provider.locationUpdatedAt, nowMs),
			);
			expect(staleProviders.map((provider) => provider.name)).toEqual([
				"Carlos Mendez",
			]);

			for (const provider of body.providers) {
				expect(provider.id).toMatch(/^PRO-\d+$/);
				expect(typeof provider.latitude).toBe("number");
				expect(typeof provider.longitude).toBe("number");
				expect(["available", "en_route", "offline"]).toContain(provider.status);
			}
		}
	});

	it("evaluates stale location threshold at 5 minutes", () => {
		const now = Date.parse("2026-12-29T00:10:00.000Z");
		const exactBoundary = new Date(
			now - STALE_LOCATION_THRESHOLD_MS,
		).toISOString();
		const justStale = new Date(
			now - STALE_LOCATION_THRESHOLD_MS - 1_000,
		).toISOString();

		expect(isProviderLocationStale(exactBoundary, now)).toBe(false);
		expect(isProviderLocationStale(justStale, now)).toBe(true);
	});
});
