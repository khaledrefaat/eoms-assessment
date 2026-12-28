import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export * from "./auth-schema.ts";

export const requestStatuses = ["pending", "accepted", "completed", "cancelled"] as const;

export const providers = sqliteTable("providers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  status: text("status", { enum: ["available", "en_route", "offline"] }).notNull(),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  locationUpdatedAt: integer("location_updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const requests = sqliteTable("requests", {
  id: text("id").primaryKey(),
  customerName: text("customer_name").notNull(),
  status: text("status", { enum: requestStatuses }).notNull(),
  providerId: text("provider_id").references(() => providers.id, { onDelete: "set null" }),
  pickupLatitude: real("pickup_latitude").notNull(),
  pickupLongitude: real("pickup_longitude").notNull(),
  destinationLatitude: real("destination_latitude").notNull(),
  destinationLongitude: real("destination_longitude").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
}, (table) => [index("requests_status_created_idx").on(table.status, table.createdAt)]);
