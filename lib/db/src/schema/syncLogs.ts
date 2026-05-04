import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tenantsTable } from "./tenants";

export const syncLogsTable = pgTable("sync_logs", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull().references(() => tenantsTable.id),
  direction: text("direction").notNull(), // "pull" | "push"
  source: text("source").notNull().default("scheduler"), // "scheduler" | "manual" | "status_change"
  status: text("status").notNull().default("running"), // "running" | "completed" | "failed"
  recordsProcessed: integer("records_processed").notNull().default(0),
  errorsCount: integer("errors_count").notNull().default(0),
  conflictCount: integer("conflict_count").notNull().default(0),
  errorDetails: text("error_details"), // JSON string
  conflictDetails: text("conflict_details"), // JSON string
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertSyncLogSchema = createInsertSchema(syncLogsTable).omit({ id: true, createdAt: true });
export type InsertSyncLog = z.infer<typeof insertSyncLogSchema>;
export type SyncLog = typeof syncLogsTable.$inferSelect;
