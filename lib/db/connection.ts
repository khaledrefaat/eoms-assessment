import { resolve } from "node:path";
import { openDatabase } from "./index";
import { getDatabasePath } from "./path";

let cachedDatabase:
	| { path: string; db: ReturnType<typeof openDatabase> }
	| undefined;

export function getDatabase() {
	const path = resolve(getDatabasePath());
	if (!cachedDatabase || cachedDatabase.path !== path) {
		cachedDatabase?.db.$client.close();
		cachedDatabase = { path, db: openDatabase() };
	}
	return cachedDatabase.db;
}
