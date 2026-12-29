import { expect, test } from "@playwright/test";
import type { RequestPage } from "../lib/requests";
import { signIn } from "./support";

for (const transport of ["ws", "sse"] as const) {
	test(`admin cancellation reaches another client's open details over ${transport}`, async ({ page, browser, baseURL }) => {
		const viewerContext = await browser.newContext({ baseURL });
		try {
			if (transport === "sse") {
				await viewerContext.routeWebSocket("**/api/live/ws", socket => socket.close());
			}
			const viewer = await viewerContext.newPage();
			// Capture the actual transport frames, so unrelated simulator refetches cannot mask a missing broadcast.
			await viewer.addInitScript(() => {
				const frames: string[] = [];
				(window as unknown as { liveTestFrames: string[] }).liveTestFrames = frames;
				const NativeSocket = window.WebSocket;
				window.WebSocket = class extends NativeSocket {
					constructor(url: string | URL, protocols?: string | string[]) {
						super(url, protocols);
						this.addEventListener("message", event => frames.push(String(event.data)));
					}
				};
				const NativeSource = window.EventSource;
				window.EventSource = class extends NativeSource {
					constructor(url: string | URL, options?: EventSourceInit) {
						super(url, options);
						this.addEventListener("live", event => frames.push(event.data));
					}
				};
			});
			await signIn(page, "admin");
			await signIn(viewer, "viewer");
			const response = await page.request.get("/api/requests?status=pending&sort=id&direction=desc");
			const data = await response.json() as RequestPage;
			const id = data.rows[0].id;
			await viewer.goto(`/dashboard?q=${id}`);
			await expect(viewer.getByRole("status", { name: `Connected · ${transport.toUpperCase()}`, exact: true })).toBeVisible();
			await viewer.getByRole("button", { name: `Inspect ${id}` }).click();
			const sheet = viewer.getByRole("dialog", { name: id });
			await expect(sheet.getByText("Pending", { exact: true })).toBeVisible();
			const cancelled = viewer.getByTestId("request-count-cancelled");
			const beforeCount = Number(await cancelled.textContent());
			const result = await page.request.post(`/api/requests/${id}/cancel`, {
				headers: { Origin: new URL(page.url()).origin },
			});
			expect(result.status()).toBe(200);
			await expect.poll(() => viewer.evaluate((requestId) => {
				return (window as unknown as { liveTestFrames: string[] }).liveTestFrames.some(raw => {
					const frame = JSON.parse(raw);
					const event = frame.event ?? frame;
					return event.entityId === requestId && event.payload?.status === "cancelled";
				});
			}, id)).toBe(true);
			await expect(sheet.getByText("Cancelled", { exact: true })).toBeVisible();
			await expect(cancelled).toHaveText(String(beforeCount + 1));
			await sheet.getByRole("button", { name: "Close", exact: true }).click();
			await expect(viewer.getByRole("row", { name: new RegExp(id) }).getByText("Cancelled", { exact: true })).toBeVisible();
		} finally {
			await viewerContext.close();
		}
	});
}
