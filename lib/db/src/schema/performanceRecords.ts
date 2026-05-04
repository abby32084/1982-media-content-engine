import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tenantsTable } from "./tenants";
import { studioOutputsTable } from "./studioOutputs";

export const performanceRecordsTable = pgTable("performance_records", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull().references(() => tenantsTable.id),
  studioOutputId: integer("studio_output_id").references(() => studioOutputsTable.id),
  channel: text("channel").notNull(),
  postUrl: text("post_url"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  impressions: integer("impressions"),
  engagements: integer("engagements"),
  clicks: integer("clicks"),
  saves: integer("saves"),
  shares: integer("shares"),
  comments: integer("comments"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertPerformanceRecordSchema = createInsertSchema(performanceRecordsTable).omit({ id: true, createdAt: true });
export type InsertPerformanceRecord = z.infer<typeof insertPerformanceRecordSchema>;
export type PerformanceRecord = typeof performanceRecordsTable.$inferSelect;
