import { and, asc, count, desc, eq, or, sql } from "drizzle-orm";
import type { z } from "zod";
import type { requestFilters, RequestPage, RequestSummary } from "../requests";
import { openDatabase } from "./index";
import { providers, requests } from "./schema";

let database: ReturnType<typeof openDatabase> | undefined;

export function listRequests(filters: z.infer<typeof requestFilters>): RequestPage {
  const db = (database ??= openDatabase());
  const { q, status, sort, direction, page, pageSize } = filters;
  const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const where = and(
    status ? eq(requests.status, status) : undefined,
    q ? or(
      sql`${requests.id} LIKE ${pattern} ESCAPE '\\'`,
      sql`${requests.customerName} LIKE ${pattern} ESCAPE '\\'`,
      sql`${providers.name} LIKE ${pattern} ESCAPE '\\'`,
    ) : undefined,
  );
  const order = direction === "asc" ? asc : desc;
  const sortColumn = sort === "providerName" ? providers.name : requests[sort];

  return db.transaction((tx) => {
    const { total } = tx.select({ total: count() }).from(requests)
      .leftJoin(providers, eq(requests.providerId, providers.id)).where(where).get()!;
    const rows = tx.select({
      id: requests.id,
      customerName: requests.customerName,
      providerName: providers.name,
      status: requests.status,
      createdAt: requests.createdAt,
      updatedAt: requests.updatedAt,
    }).from(requests).leftJoin(providers, eq(requests.providerId, providers.id))
      .where(where).orderBy(order(sortColumn), asc(requests.id))
      .limit(pageSize).offset((page - 1) * pageSize).all();
    return {
      rows: rows.map((row) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
      total, page, pageSize,
    };
  });
}

export function summarizeRequests(): RequestSummary {
  const db = (database ??= openDatabase());
  const summary: RequestSummary = { pending: 0, accepted: 0, completed: 0, cancelled: 0 };
  const rows = db.select({ status: requests.status, total: count() })
    .from(requests).groupBy(requests.status).all();
  for (const row of rows) summary[row.status] = row.total;
  return summary;
}
