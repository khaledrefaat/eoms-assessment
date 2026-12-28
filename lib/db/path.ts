import { z } from "zod";

const databasePath = z.string().trim().min(1, "Set DATABASE_PATH to a SQLite file path.");

export function getDatabasePath() {
  return databasePath.parse(process.env.DATABASE_PATH ?? "./data/metrodispatch.sqlite");
}
