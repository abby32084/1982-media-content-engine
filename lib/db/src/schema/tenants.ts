import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tenantsTable = pgTable("tenants", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  displayName: text("display_name").notNull(),
  channels: text("channels"),
  postingCadence: text("posting_cadence"),
  activeStudios: text("active_studios"),
  audienceLanes: text("audience_lanes"),
  notionApiKeyRef: text("notion_api_key_ref"),
  slackBotTokenRef: text("slack_bot_token_ref"),
  igMirrorConfig: text("ig_mirror_config"),
  claudeProjectLink: text("claude_project_link"),
  notionBrainDbId: text("notion_brain_db_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertTenantSchema = createInsertSchema(tenantsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTenant = z.infer<typeof insertTenantSchema>;
export type Tenant = typeof tenantsTable.$inferSelect;
