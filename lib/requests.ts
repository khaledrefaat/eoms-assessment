import { z } from "zod";

export const MAX_REQUEST_SEARCH_LENGTH = 100;
export const DEFAULT_REQUEST_PAGE_SIZE = 5;
export const MAX_REQUEST_EXPORT_ROWS = 1_000;

export const requestStatuses = ["pending", "accepted", "completed", "cancelled"] as const;
export const providerStatuses = ["available", "en_route", "offline"] as const;
export const requestSortFields = ["id", "customerName", "providerName", "status", "createdAt", "updatedAt"] as const;
export const summaryRanges = ["12h", "24h", "7d"] as const;

export const summaryRangeSchema = z.enum(summaryRanges).default("12h");

export const requestIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/);

export const requestFilters = z.object({
  q: z.string().trim().max(MAX_REQUEST_SEARCH_LENGTH).default(""),
  status: z.enum(requestStatuses).optional(),
  sort: z.enum(requestSortFields).default("createdAt"),
  direction: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(DEFAULT_REQUEST_PAGE_SIZE),
});

export const requestExportFilters = requestFilters.pick({
  q: true,
  status: true,
  sort: true,
  direction: true,
});

export type RequestStatus = (typeof requestStatuses)[number];
export type ProviderStatus = (typeof providerStatuses)[number];
export type SummaryRange = (typeof summaryRanges)[number];

export type RequestVolumeBucket = {
  key: string;
  label: string;
  completed: number;
  accepted: number;
  pending: number;
  cancelled: number;
};

export type RequestSummary = Record<RequestStatus, number> & {
  total: number;
  range: SummaryRange;
  fulfillmentRate: number;
  trend: RequestVolumeBucket[];
};
export type RequestPage = {
  rows: {
    id: string;
    customerName: string;
    providerName: string | null;
    status: RequestStatus;
    createdAt: string;
    updatedAt: string;
  }[];
  total: number;
  page: number;
  pageSize: number;
};

export type RequestDetails = {
  id: string;
  customerName: string;
  status: RequestStatus;
  provider: {
    id: string;
    name: string;
    status: ProviderStatus;
  } | null;
  pickup: {
    latitude: number;
    longitude: number;
  };
  destination: {
    latitude: number;
    longitude: number;
  };
  createdAt: string;
  updatedAt: string;
};
