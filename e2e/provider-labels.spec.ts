import { expect, test, type WebSocketRoute } from "@playwright/test";
import { signIn } from "./support";

test("provider status stays visible when location is stale and marker labels follow changes", async ({ page, context }) => {
	await page.setViewportSize({ width: 320, height: 800 });
	let liveSocket: WebSocketRoute | undefined;
	// Control event ordering without unrelated simulator changes.
	await context.routeWebSocket("**/api/live/ws", socket => { liveSocket = socket; });
	await signIn(page, "viewer");
	await page.clock.install();
	await page.goto("/live");
	await expect(page.getByRole("status", { name: "Connected · WS", exact: true })).toBeVisible();
	await page.getByLabel("Filter providers").fill("Marcus");
	const marker = page.locator(".metrodispatch-provider-marker");
	await expect(marker).toHaveAttribute("title", /Marcus Vance/);
	const timestamp = new Date(Date.now() + 1_000).toISOString();
	liveSocket!.send(JSON.stringify({ type: "live", event: {
		eventId: "label-update", sequence: 100, timestamp,
		entityType: "provider", entityId: "PRO-1",
		payload: { status: "offline", latitude: 37.77, longitude: -122.43,
			locationUpdatedAt: timestamp, assignedRequest: null },
	} }));
	await expect(marker).toHaveAttribute("title", "Marcus Vance (Offline)");
	await expect(marker).toHaveAttribute("aria-label", "Marcus Vance (Offline)");
	await expect(marker).toHaveAttribute("alt", "Marcus Vance (Offline)");
	await page.clock.fastForward(6 * 60_000);
	await expect(marker).toHaveAttribute("title", "Marcus Vance (Offline, Stale location)");
	await expect(marker).toHaveAttribute("aria-label", "Marcus Vance (Offline, Stale location)");
	await expect(marker).toHaveAttribute("alt", "Marcus Vance (Offline, Stale location)");
	const card = page.getByRole("list", { name: "Provider list" }).getByRole("button", { name: /Marcus Vance/ });
	await expect(card.getByText("Offline", { exact: true })).toBeVisible();
	await expect(card.getByText(/Stale location/)).toBeVisible();
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	await card.click();
	const selected = page.getByRole("region", { name: "Selected provider Marcus Vance" });
	await expect(selected.getByText("Offline", { exact: true })).toBeVisible();
	await expect(selected.getByText(/Stale location/)).toBeVisible();
});
