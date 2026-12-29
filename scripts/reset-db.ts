import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { getDatabasePath } from "../lib/db/path.ts";

// Stop the app before running: deleting an open SQLite file is unsafe.
const databasePath = resolve(getDatabasePath());
for (const suffix of ["", "-shm", "-wal"]) {
	rmSync(`${databasePath}${suffix}`, { force: true });
}
const env = { ...process.env, DATABASE_PATH: databasePath };
execFileSync("pnpm", ["db:migrate"], { env, stdio: "inherit" });
execFileSync("pnpm", ["db:seed"], { env, stdio: "inherit" });
console.log(`Reset demo database: ${databasePath}`);
