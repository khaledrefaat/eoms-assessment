import { expect, test } from "@playwright/test";
import { signIn } from "./support";

test("viewer monitors Live Operations over WebSocket, filters providers, observes live updates, and reconnects with resync", async ({
	page,
}) => {
	await signIn(page, "viewer");


	// Navigate to Live Operations via the sidebar
	await page.getByRole("link", { name: "Live operations" }).click();
	await expect(page).toHaveURL(/\/live$/);

	// WebSocket transport connects cleanly
	await expect(page.getByText("Connected · WS")).toBeVisible();

	// All 6 seeded providers load, with Carlos Mendez marked stale
	await expect(
		page.getByRole("heading", { name: "Providers (6)" }),
	).toBeVisible();
	await expect(page.getByText("1 stale")).toBeVisible();

	const providerList = page.getByRole("list", { name: "Provider list" });
	await expect(providerList.getByRole("listitem")).toHaveCount(6);

	const carlosCard = providerList.getByRole("button", {
		name: /Carlos Mendez/,
	});
	await expect(carlosCard.getByText("Stale location", { exact: false })).toBeVisible();
	await expect(carlosCard.getByText("Available", { exact: true })).toBeVisible();

	// Filter providers and clear filter
	const filterInput = page.getByLabel("Filter providers");
	await filterInput.fill("Priya");
	await expect(providerList.getByRole("listitem")).toHaveCount(1);
	await filterInput.fill("");
	await expect(providerList.getByRole("listitem")).toHaveCount(6);

	// Select Marcus Vance and verify detail overlay appears
	const marcusCard = providerList.getByRole("button", {
		name: /Marcus Vance/,
	});
	const initialCoords = await marcusCard
		.locator("span.font-mono")
		.first()
		.textContent();
	await marcusCard.click();

	const selectedCard = page.getByRole("region", {
		name: "Selected provider Marcus Vance",
	});
	await expect(selectedCard).toBeVisible();

	// Wait for live WebSocket update to move Marcus Vance without a page reload
	await expect(marcusCard.locator("span.font-mono").first()).not.toHaveText(
		initialCoords ?? "",
		{ timeout: 10_000 },
	);
	await expect(carlosCard.getByText("Stale location")).toBeVisible();

	// Disconnect and reconnect triggers API resync
	await page.getByRole("button", { name: "Disconnect live updates" }).click();
	await expect(page.getByText("Disconnected")).toBeVisible();

	const resyncPromise = page.waitForResponse(
		(response) =>
			response.url().includes("/api/providers") && response.status() === 200,
	);
	await page.getByRole("button", { name: "Reconnect live updates" }).click();
	await expect(page.getByText("Connected · WS")).toBeVisible();
	await resyncPromise;
});

test("falls back to SSE when WebSocket becomes unavailable after connecting", async ({ page, context }) => {
	await signIn(page, "viewer");
	await page.goto("/live");
	await expect(page.getByText("Connected · WS")).toBeVisible();
	await page.getByRole("button", { name: "Disconnect live updates" }).click();
	await context.routeWebSocket("**/api/live/ws", socket => socket.close());
	const resync = page.waitForResponse(response => response.url().includes("/api/providers") && response.ok());
	await page.getByRole("button", { name: "Reconnect live updates" }).click();
	await expect(page.getByText("Connected · SSE")).toBeVisible({ timeout: 10_000 });
	await resync;
	await expect(page.getByRole("heading", { name: "Providers (6)" })).toBeVisible();
});

test("Fit all providers stays centered after the desktop sidebar resizes the map", async ({ page }) => {
	await signIn(page, "viewer");
	await page.getByRole("button", { name: "Disconnect live updates" }).click();
	await page.getByRole("link", { name: "Live operations" }).click();
	await page.getByLabel("Filter providers").fill("Carlos");
	const map = page.locator(".leaflet-container");
	const marker = map.locator(".metrodispatch-provider-marker");
	await expect(marker).toBeVisible();
	const initialWidth = (await map.boundingBox())!.width;

	for (const expanded of [false, true]) {
		await page.getByRole("button", { name: "Toggle Sidebar", exact: true }).click();
		await page.locator('[data-slot="sidebar-gap"]').evaluate(async element => {
			await Promise.all(element.getAnimations().map(animation => animation.finished));
		});
		if (expanded) {
			await expect.poll(async () => Math.round((await map.boundingBox())!.width)).toBe(Math.round(initialWidth));
		} else {
			await expect.poll(async () => (await map.boundingBox())!.width).toBeGreaterThan(initialWidth);
		}
		await page.getByRole("button", { name: "Fit all providers" }).click();
		await expect.poll(async () => {
			const mapBox = (await map.boundingBox())!;
			const markerBox = (await marker.boundingBox())!;
			return Math.abs(markerBox.x + markerBox.width / 2 - (mapBox.x + mapBox.width / 2));
		}).toBeLessThanOrEqual(2);
	}
});
