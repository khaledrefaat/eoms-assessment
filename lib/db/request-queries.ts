import { and, asc, count, desc, eq, gte, lte, or, sql } from "drizzle-orm";
import type { z } from "zod";
import {
  MAX_REQUEST_EXPORT_ROWS,
  type RequestDetails,
  type RequestPage,
  type RequestSummary,
  type RequestVolumeBucket,
  type SummaryRange,
  type requestExportFilters,
  type requestFilters,
} from "../requests";
import { getDatabase } from "./connection";
import type { openDatabase } from "./index";
import { providers, requests } from "./schema";

function selectRequestDetails(
  db: Pick<ReturnType<typeof openDatabase>, "select">,
  id: string,
): RequestDetails | null {
  const row = db
    .select({
      id: requests.id,
      customerName: requests.customerName,
      status: requests.status,
      providerId: providers.id,
      providerName: providers.name,
      providerStatus: providers.status,
      pickupLatitude: requests.pickupLatitude,
      pickupLongitude: requests.pickupLongitude,
      destinationLatitude: requests.destinationLatitude,
      destinationLongitude: requests.destinationLongitude,
      createdAt: requests.createdAt,
      updatedAt: requests.updatedAt,
    })
    .from(requests)
    .leftJoin(providers, eq(requests.providerId, providers.id))
    .where(eq(requests.id, id))
    .get();

  if (!row) return null;

  return {
    id: row.id,
    customerName: row.customerName,
    status: row.status,
    provider:
      row.providerId && row.providerName && row.providerStatus
        ? {
            id: row.providerId,
            name: row.providerName,
            status: row.providerStatus,
          }
        : null,
    pickup: {
      latitude: row.pickupLatitude,
      longitude: row.pickupLongitude,
    },
    destination: {
      latitude: row.destinationLatitude,
      longitude: row.destinationLongitude,
    },
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function listRequests(filters: z.infer<typeof requestFilters>): RequestPage {
  const db = getDatabase();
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

export function exportRequests(
  filters: z.infer<typeof requestExportFilters>,
): RequestPage["rows"] {
  return listRequests({
    ...filters,
    page: 1,
    pageSize: MAX_REQUEST_EXPORT_ROWS,
  }).rows;
}

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;
const dayLabelFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function buildTrendBuckets(
  range: SummaryRange,
  now: Date,
): { startMs: number; bucketMs: number; buckets: RequestVolumeBucket[] } {
  if (range === "7d") {
    const endDay = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
    );
    const startMs = endDay - 6 * DAY_MS;
    const buckets: RequestVolumeBucket[] = Array.from({ length: 7 }, (_, i) => {
      const bucketTime = startMs + i * DAY_MS;
      const date = new Date(bucketTime);
      return {
        key: date.toISOString().slice(0, 10),
        label: dayLabelFormatter.format(date),
        completed: 0,
        accepted: 0,
        pending: 0,
        cancelled: 0,
      };
    });
    return { startMs, bucketMs: DAY_MS, buckets };
  }

  const bucketCount = 12;
  const bucketMs = range === "24h" ? 2 * HOUR_MS : HOUR_MS;
  const currentHourMs = Math.floor(now.getTime() / HOUR_MS) * HOUR_MS;
  const endBucketStart = currentHourMs - (currentHourMs % bucketMs);
  const startMs = endBucketStart - (bucketCount - 1) * bucketMs;

  const buckets: RequestVolumeBucket[] = Array.from(
    { length: bucketCount },
    (_, i) => {
      const bucketTime = startMs + i * bucketMs;
      const date = new Date(bucketTime);
      const hourLabel = String(date.getUTCHours()).padStart(2, "0");
      return {
        key: `${range}-${bucketTime}`,
        label: hourLabel,
        completed: 0,
        accepted: 0,
        pending: 0,
        cancelled: 0,
      };
    },
  );

  return { startMs, bucketMs, buckets };
}

export function summarizeRequests(
  range: SummaryRange = "12h",
  now = new Date(),
): RequestSummary {
  const db = getDatabase();
  const { startMs, bucketMs, buckets } = buildTrendBuckets(range, now);
  return db.transaction((tx) => {
    const counts = { pending: 0, accepted: 0, completed: 0, cancelled: 0 };
    const groupedCounts = tx.select({ status: requests.status, total: count() })
      .from(requests).groupBy(requests.status).all();
    for (const row of groupedCounts) counts[row.status] = row.total;

    const bucketIndex = sql<number>`cast((${requests.createdAt} - ${startMs}) / ${bucketMs} as integer)`;
    const trendCounts = tx.select({ bucket: bucketIndex, status: requests.status, total: count() })
      .from(requests)
      .where(and(gte(requests.createdAt, new Date(startMs)), lte(requests.createdAt, now)))
      .groupBy(bucketIndex, requests.status).all();
    for (const row of trendCounts) {
      if (row.bucket >= 0 && row.bucket < buckets.length) {
        buckets[row.bucket][row.status] = row.total;
      }
    }

    const total = counts.pending + counts.accepted + counts.completed + counts.cancelled;
    const resolved = counts.completed + counts.cancelled;
    return {
      ...counts,
      total,
      range,
      fulfillmentRate: resolved > 0 ? Math.round((counts.completed / resolved) * 1000) / 10 : 0,
      trend: buckets,
    };
  });
}

export function getRequestById(id: string): RequestDetails | null {
  return selectRequestDetails(getDatabase(), id);
}

export type CancelRequestResult =
  | { ok: true; request: RequestDetails }
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "conflict"; request: RequestDetails };

export function cancelPendingRequest(id: string): CancelRequestResult {
  const db = getDatabase();
  const now = new Date();

  return db.transaction((tx) => {
    const result = tx
      .update(requests)
      .set({ status: "cancelled", updatedAt: now })
      .where(and(eq(requests.id, id), eq(requests.status, "pending")))
      .run();

    const current = selectRequestDetails(tx, id);
    if (!current) {
      return { ok: false, reason: "not_found" };
    }
    if (result.changes === 0) {
      return { ok: false, reason: "conflict", request: current };
    }
    return { ok: true, request: current };
  });
}
