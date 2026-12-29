import { expect, test } from "@playwright/test";
import { signIn } from "./support";
import { demoPendingRequestId } from "../lib/demo";

test("viewer filters and paginates requests, persists URL state, and recovers from API errors", async ({
	page,
}) => {
	await signIn(page, "viewer");


	// Chart and table load cleanly
	await expect(
		page.getByRole("region", { name: "Request status breakdown chart" }),
	).toBeVisible();
	await expect(page.getByRole("link", { name: "Export CSV" })).toBeVisible();

	// Paginate forward and back
	await expect(page.getByText(/Page 1 of/)).toBeVisible();
	await page.getByRole("button", { name: "Next" }).click();
	await expect(page).toHaveURL(/page=2/);
	await expect(page.getByText(/Page 2 of/)).toBeVisible();

	await page.getByRole("button", { name: "Previous" }).click();
	await expect(page).toHaveURL(/page=1/);

	// Filter by status = Completed, then clear back to All statuses and search REQ-1001
	await page.getByRole("combobox", { name: "Filter by status" }).click();
	await page.getByRole("option", { name: "Completed" }).click();
	await expect(page).toHaveURL(/status=completed/);
	await expect(page.getByRole("row").nth(1)).toContainText("Completed");

	await page.getByRole("combobox", { name: "Filter by status" }).click();
	await page.getByRole("option", { name: "All statuses" }).click();
	await expect(page).not.toHaveURL(/status=/);

	const searchInput = page.getByRole("textbox", { name: "Search requests" });
	await searchInput.fill(demoPendingRequestId);
	await page.getByRole("button", { name: "Search" }).click();

	await expect(page).toHaveURL(new RegExp(`q=${demoPendingRequestId}`));
	await expect(
		page.getByRole("row", { name: new RegExp(demoPendingRequestId) }),
	).toBeVisible();

	// Reload preserves URL-backed filters
	await page.reload();
	await expect(
		page.getByRole("row", { name: new RegExp(demoPendingRequestId) }),
	).toBeVisible();

	// Simulate an API error on the next request list fetch, then recover via Retry
	let failNext = true;
	await page.route("**/api/requests?*", async (route) => {
		if (failNext) {
			failNext = false;
			await route.fulfill({
				status: 500,
				contentType: "application/json",
				body: JSON.stringify({ error: "Simulated outage" }),
			});
			return;
		}
		await route.continue();
	});

	await searchInput.fill("Alex");
	await page.getByRole("button", { name: "Search" }).click();

	await expect(page.getByText("Could not load requests.")).toBeVisible();
	await page.getByRole("button", { name: "Retry" }).click();

	await expect(page.getByText("Could not load requests.")).toBeHidden();
	await expect(page.getByRole("row", { name: /Alex/ }).first()).toBeVisible();
});
