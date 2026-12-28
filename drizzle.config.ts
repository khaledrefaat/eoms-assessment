import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { loadEnvFile } from "node:process";
import { defineConfig } from "drizzle-kit";
import { getDatabasePath } from "./lib/db/path.ts";

if (existsSync(".env.local")) loadEnvFile(".env.local");

const url = getDatabasePath();
mkdirSync(dirname(url), { recursive: true });

export default defineConfig({
  dialect: "sqlite",
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url },
});
