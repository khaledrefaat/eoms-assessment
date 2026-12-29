import { expect, test } from "@playwright/test";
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
