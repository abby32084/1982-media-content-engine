import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tenantsTable } from "./tenants";

export const mirrorEventsTable = pgTable("mirror_events", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull().references(() => tenantsTable.id),
  sourcePostId: text("source_post_id"),
  sourcePlatform: text("source_platform").notNull(),
  destinationPlatform: text("destination_platform").notNull(),
  status: text("status").notNull().default("pending"),
  transformationType: text("transformation_type"),
  originalContent: text("original_content"),
  transformedContent: text("transformed_content"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertMirrorEventSchema = createInsertSchema(mirrorEventsTable).omit({ id: true, createdAt: true });
export type InsertMirrorEvent = z.infer<typeof insertMirrorEventSchema>;
export type MirrorEvent = typeof mirrorEventsTable.$inferSelect;
