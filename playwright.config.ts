import { defineConfig, devices } from "@playwright/test";
import { E2E_DB_PATH } from "./e2e/support";

const PORT = 3005;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const E2E_SECRET = "e2e-test-secret-key-at-least-32-characters-long";

export default defineConfig({
	testDir: "./e2e",
	fullyParallel: false,
	workers: 1,
	retries: process.env.CI ? 1 : 0,
	reporter: "list",
	use: {
		baseURL: BASE_URL,
		trace: "on-first-retry",
	},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"] },
		},
	],
	webServer: {
		command: `pnpm db:reset && pnpm build && pnpm start`,
		url: `${BASE_URL}/sign-in`,
		reuseExistingServer: false,
		timeout: 120_000,
		env: {
			...process.env,
			PORT: String(PORT),
			HOSTNAME: "127.0.0.1",
			DATABASE_PATH: E2E_DB_PATH,
			BETTER_AUTH_URL: BASE_URL,
			BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET ?? E2E_SECRET,
			LIVE_SIMULATOR_INTERVAL_MS: "1000",
		},
	},
});
