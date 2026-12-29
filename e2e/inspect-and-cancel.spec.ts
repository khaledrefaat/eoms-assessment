import { expect, test, type Request } from "@playwright/test";
import { signIn } from "./support";
import { demoPendingRequestId } from "../lib/demo";

test("admin signs in, inspects REQ-1001, confirms cancellation, and sees live dashboard updates", async ({
	page,
}) => {
	await signIn(page, "admin");


	const summarySection = page.getByRole("region", { name: "Request summary" });
	await expect(summarySection).toBeVisible();

	const cancelledCount = summarySection.getByTestId("request-count-cancelled");
	const initialCancelled = Number(await cancelledCount.textContent());

	// Inspect REQ-1001 from the table
	const requestRow = page.getByRole("row", {
		name: new RegExp(demoPendingRequestId),
	});
	await expect(requestRow).toBeVisible();
	await requestRow
		.getByRole("button", { name: `Inspect ${demoPendingRequestId}` })
		.click();

	const sheet = page.getByRole("dialog", { name: demoPendingRequestId });
	await expect(sheet).toBeVisible();
	await expect(sheet.getByText("Pickup coordinates")).toBeVisible();
	await expect(sheet.getByText("Destination coordinates")).toBeVisible();
	await expect(sheet.getByText("Pending")).toBeVisible();

	// Open confirmation AlertDialog and confirm cancellation
	await sheet.getByRole("button", { name: "Cancel request" }).click();

	const confirmDialog = page.getByRole("alertdialog", {
		name: `Cancel ${demoPendingRequestId}?`,
	});
	await expect(confirmDialog).toBeVisible();
	await confirmDialog
		.getByRole("button", { name: "Confirm cancellation" })
		.click();

	// Sheet stays open, shows Cancelled status, and hides the Cancel button
	await expect(confirmDialog).toBeHidden();
	await expect(
		sheet.getByText(`Request ${demoPendingRequestId} has been cancelled.`),
	).toBeVisible();
	await expect(sheet.getByText("Cancelled", { exact: true })).toBeVisible();
	await expect(
		sheet.getByRole("button", { name: "Cancel request" }),
	).toHaveCount(0);

	// Close the sheet and verify the table row and summary cards updated without reloading
	await sheet.getByRole("button", { name: "Close" }).click();
	await expect(sheet).toBeHidden();

	await expect(requestRow.getByText("Cancelled")).toBeVisible();
	await expect(cancelledCount).toHaveText(String(initialCancelled + 1));
});

test("a delayed detail refresh cannot restore Pending after cancellation", async ({ page }) => {
	await signIn(page, "admin");
	await page.getByRole("button", { name: "Disconnect live updates" }).click();
	const pending = await page.request.get("/api/requests?status=pending&sort=id&direction=desc");
	const { rows } = await pending.json() as { rows: { id: string }[] };
	const id = rows[0].id;
	await page.getByRole("textbox", { name: "Search requests" }).fill(id);
	await page.getByRole("button", { name: "Search", exact: true }).click();
	const inspect = page.getByRole("button", { name: `Inspect ${id}`, exact: true });
	await inspect.click();
	const sheet = page.getByRole("dialog", { name: id, exact: true });
	await expect(sheet.getByText("Pending", { exact: true })).toBeVisible();
	await sheet.getByRole("button", { name: "Close", exact: true }).click();

	let release!: () => void;
	const delayed = new Promise<void>(resolve => { release = resolve; });
	let captured!: () => void;
	const snapshotCaptured = new Promise<void>(resolve => { captured = resolve; });
	let oldFetchFinished!: () => void;
	const oldFetchComplete = new Promise<void>(resolve => { oldFetchFinished = resolve; });
	let oldRequest: Request | undefined;
	let delayNext = true;
	await page.route(`**/api/requests/${id}`, async route => {
		if (!delayNext) { await route.continue(); return; }
		delayNext = false;
		oldRequest = route.request();
		const snapshot = await route.fetch();
		expect((await snapshot.json()).status).toBe("pending");
		captured();
		await delayed;
		try {
			await route.fulfill({ response: snapshot });
		} catch (error) {
			if (!route.request().failure()) throw error;
		} finally {
			oldFetchFinished();
		}
	});
	await inspect.click();
	await snapshotCaptured;
	const cancelledRefetch = page.waitForResponse(async response =>
		response.url().endsWith(`/api/requests/${id}`) && response.ok() &&
		(await response.json()).status === "cancelled");
	await sheet.getByRole("button", { name: "Cancel request", exact: true }).click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Confirm cancellation" }).click();
	await expect(sheet.getByText(`Request ${id} has been cancelled.`)).toBeVisible();
	await expect.poll(() => oldRequest?.failure()?.errorText).toContain("ERR_ABORTED");
	release();
	await oldFetchComplete;
	await cancelledRefetch;
	await expect(sheet.getByText("Cancelled", { exact: true })).toBeVisible();
	await expect(sheet.getByText("Pending", { exact: true })).toHaveCount(0);
	await expect(sheet.getByRole("button", { name: "Cancel request", exact: true })).toHaveCount(0);
});
