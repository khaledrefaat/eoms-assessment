import { expect, test } from "@playwright/test";
import Database from "better-sqlite3";
import type { RequestPage } from "../lib/requests";
import { E2E_DB_PATH, signIn } from "./support";

test("viewer cannot cancel, can sign out, and signed-out routes and APIs are protected", async ({ page }) => {
	await signIn(page, "viewer");
	const response = await page.request.get("/api/requests?status=pending&sort=id&direction=desc");
	const data = await response.json() as RequestPage;
	const id = data.rows[0].id;
	await page.goto(`/dashboard?q=${id}`);
	await page.getByRole("button", { name: `Inspect ${id}` }).click();
	const sheet = page.getByRole("dialog", { name: id });
	await expect(sheet.getByText("Pending", { exact: true })).toBeVisible();
	await expect(sheet.getByRole("button", { name: "Cancel request" })).toHaveCount(0);
	const denied = await page.request.post(`/api/requests/${id}/cancel`, {
		headers: { Origin: new URL(page.url()).origin },
	});
	expect(denied.status()).toBe(403);
	await sheet.getByRole("button", { name: "Close", exact: true }).click();
	await page.getByRole("button", { name: "Sign out", exact: true }).click();
	await expect(page).toHaveURL(/\/sign-in$/);
	for (const route of ["/dashboard", "/live"]) {
		await page.goto(route);
		await expect(page).toHaveURL(/\/sign-in$/);
	}
	for (const route of ["/api/requests", "/api/providers", `/api/requests/${id}`, "/api/live/events"]) {
		expect((await page.request.get(route)).status()).toBe(401);
	}
});

for (const invalidation of ["expired", "invalid"] as const) {
	test(`${invalidation} session returns 401 and redirects an open dashboard on refetch`, async ({ page, context }) => {
		await signIn(page, "viewer");
		await expect(page.getByRole("button", { name: "Search", exact: true })).toBeVisible();
		if (invalidation === "expired") {
			const db = new Database(E2E_DB_PATH);
			try {
				db.prepare("UPDATE session SET expires_at = ? WHERE user_id = ?")
					.run(Date.now() - 60_000, "demo-viewer");
			} finally {
				db.close();
			}
		} else {
			const cookie = (await context.cookies()).find(cookie => cookie.name.endsWith("session_token"))!;
			await context.addCookies([{ ...cookie, value: "invalid-session-cookie" }]);
		}
		const unauthorized = page.waitForResponse(response =>
			response.url().includes("/api/requests?") && response.status() === 401);
		await page.getByRole("textbox", { name: "Search requests" }).fill("session-check");
		await page.getByRole("button", { name: "Search", exact: true }).click();
		await unauthorized;
		await expect(page).toHaveURL(/\/sign-in$/);
		expect((await page.request.get("/api/providers")).status()).toBe(401);
		await page.goto("/dashboard");
		await expect(page).toHaveURL(/\/sign-in$/);
	});
}

for (const transport of ["ws", "sse"] as const) {
	test(`${transport} stream closes and redirects after session ${transport === "ws" ? "expiry" : "revocation"}`, async ({ page, context }) => {
		test.setTimeout(45_000);
		if (transport === "sse") {
			await context.routeWebSocket("**/api/live/ws", socket => socket.close());
		}
		let streamExpired = false;
		await page.exposeFunction("reportStreamExpiry", () => { streamExpired = true; });
		await page.addInitScript(() => {
			const report = () => {
				void (window as unknown as { reportStreamExpiry: () => Promise<void> }).reportStreamExpiry();
			};
			const NativeSocket = window.WebSocket;
			window.WebSocket = class extends NativeSocket {
				constructor(url: string | URL, protocols?: string | string[]) {
					super(url, protocols);
					this.addEventListener("close", event => { if (event.code === 4401) report(); });
				}
			};
			const NativeSource = window.EventSource;
			window.EventSource = class extends NativeSource {
				constructor(url: string | URL, options?: EventSourceInit) {
					super(url, options);
					this.addEventListener("unauthorized", report);
				}
			};
		});
		await signIn(page, "viewer");
		await page.goto("/live");
		await expect(page.getByRole("status", { name: `Connected · ${transport.toUpperCase()}`, exact: true })).toBeVisible();
		await expect(page.getByRole("heading", { name: "Providers (6)" })).toBeVisible();
		// Ensure a background API 401 cannot mask a missing stream-expiry signal.
		await page.route("**/api/requests**", route => route.abort());
		await page.route("**/api/providers", route => route.abort());
		const db = new Database(E2E_DB_PATH);
		try {
			if (transport === "ws") {
				db.prepare("UPDATE session SET expires_at = ? WHERE user_id = ?").run(Date.now() - 60_000, "demo-viewer");
			} else {
				db.prepare("DELETE FROM session WHERE user_id = ?").run("demo-viewer");
			}
		} finally {
			db.close();
		}
		await expect.poll(() => streamExpired, { timeout: 25_000 }).toBe(true);
		await expect(page).toHaveURL(/\/sign-in$/);
	});
}

for (const transport of ["ws", "sse"] as const) {
	test(`${transport} redirects when reconnecting after revocation while disconnected`, async ({ page, context }) => {
		if (transport === "sse") {
			await context.routeWebSocket("**/api/live/ws", socket => socket.close());
		}
		await signIn(page, "viewer");
		await page.goto("/live");
		await expect(page.getByRole("status", { name: `Connected · ${transport.toUpperCase()}`, exact: true })).toBeVisible();
		await page.getByRole("button", { name: "Disconnect live updates" }).click();
		await expect(page.getByText("Disconnected", { exact: true })).toBeVisible();
		const db = new Database(E2E_DB_PATH);
		try {
			db.prepare("DELETE FROM session WHERE user_id = ?").run("demo-viewer");
		} finally {
			db.close();
		}
		// Only transport recovery may discover expiry in this test.
		await page.route("**/api/providers", route => route.abort());
		await page.route("**/api/requests**", route => route.abort());
		await page.getByRole("button", { name: "Reconnect live updates" }).click();
		await expect(page).toHaveURL(/\/sign-in$/);
	});
}
