import { setTimeout as delay } from "node:timers/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { demoAccounts, demoPassword } from "../lib/demo";

export const E2E_DB_PATH = join(tmpdir(), "metrodispatch-e2e.sqlite");

// Keep production auth protections enabled. Its 3-attempt bucket resets after
// 10 seconds of inactivity, so wait from the last completed sign-in.
let signInCount = 0;
let lastSignIn = 0;

export async function signIn(page: Page, role: "admin" | "viewer") {
	if (Date.now() - lastSignIn >= 10_500) signInCount = 0;
	if (signInCount >= 3) {
		await delay(Math.max(0, 10_500 - (Date.now() - lastSignIn)));
		signInCount = 0;
	}
	const account = demoAccounts.find(account => account.role === role)!;
	await page.goto("/sign-in");
	await page.getByLabel("Email", { exact: true }).fill(account.email);
	await page.getByLabel("Password", { exact: true }).fill(demoPassword);
	await page.getByRole("button", { name: "Sign in", exact: true }).click();
	await expect(page).toHaveURL(/\/dashboard$/);
	signInCount++;
	lastSignIn = Date.now();
}
