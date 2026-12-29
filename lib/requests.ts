import { z } from "zod";

export const MAX_REQUEST_SEARCH_LENGTH = 100;
export const DEFAULT_REQUEST_PAGE_SIZE = 5;

export const requestStatuses = ["pending", "accepted", "completed", "cancelled"] as const;
export const requestSortFields = ["id", "customerName", "providerName", "status", "createdAt", "updatedAt"] as const;

export const requestFilters = z.object({
  q: z.string().trim().max(MAX_REQUEST_SEARCH_LENGTH).default(""),
  status: z.enum(requestStatuses).optional(),
  sort: z.enum(requestSortFields).default("createdAt"),
  direction: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(DEFAULT_REQUEST_PAGE_SIZE),
});

export type RequestStatus = (typeof requestStatuses)[number];
export type RequestSummary = Record<RequestStatus, number>;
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
