import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tenantsTable } from "./tenants";
import { ideasTable } from "./ideas";

export const studioOutputsTable = pgTable("studio_outputs", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").notNull().references(() => tenantsTable.id),
  ideaId: integer("idea_id").references(() => ideasTable.id),
  studioType: text("studio_type").notNull(),
  status: text("status").notNull().default("draft"),
  draftContent: text("draft_content"),
  finalContent: text("final_content"),
  channel: text("channel"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  reviewNotes: text("review_notes"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  approvedBy: text("approved_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertStudioOutputSchema = createInsertSchema(studioOutputsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertStudioOutput = z.infer<typeof insertStudioOutputSchema>;
export type StudioOutput = typeof studioOutputsTable.$inferSelect;
