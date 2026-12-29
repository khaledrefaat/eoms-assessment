import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Database from "better-sqlite3";
import { expect, it } from "vitest";

it("preserves a used demo on seed and restores only the configured database on reset", () => {
	const directory = mkdtempSync(join(tmpdir(), "metrodispatch-reset-"));
	const databasePath = join(directory, "demo.sqlite");
	const otherFile = join(directory, "untouched.sqlite");
	const env = { ...process.env, DATABASE_PATH: databasePath };
	const run = (script: string) => execFileSync("pnpm", [script], { env, stdio: "pipe" });
	try {
		writeFileSync(otherFile, "keep me");
		run("db:reset");
		let db = new Database(databasePath);
		try {
			expect(db.prepare("SELECT count(*) AS count FROM requests").get()).toEqual({ count: 84 });
			db.prepare("UPDATE requests SET status = 'cancelled' WHERE id = 'REQ-1001'").run();
		} finally {
			db.close();
		}
		run("db:seed");
		db = new Database(databasePath);
		try {
			expect(db.prepare("SELECT status FROM requests WHERE id = 'REQ-1001'").get()).toEqual({ status: "cancelled" });
		} finally {
			db.close();
		}
		run("db:reset");
		db = new Database(databasePath);
		try {
			expect(db.prepare("SELECT status FROM requests WHERE id = 'REQ-1001'").get()).toEqual({ status: "pending" });
			expect(db.prepare("SELECT count(*) AS count FROM requests").get()).toEqual({ count: 84 });
			expect(db.prepare("SELECT count(*) AS count FROM user").get()).toEqual({ count: 2 });
		} finally {
			db.close();
		}
		expect(readFileSync(otherFile, "utf8")).toBe("keep me");
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
}, 15_000);
