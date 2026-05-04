import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tenantsTable } from "./tenants";

export const userTenantRolesTable = pgTable("user_tenant_roles", {
  id: serial("id").primaryKey(),
  clerkUserId: text("clerk_user_id").notNull(),
  tenantId: integer("tenant_id").notNull().references(() => tenantsTable.id),
  role: text("role").notNull().default("member"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertUserTenantRoleSchema = createInsertSchema(userTenantRolesTable).omit({ id: true, createdAt: true });
export type InsertUserTenantRole = z.infer<typeof insertUserTenantRoleSchema>;
export type UserTenantRole = typeof userTenantRolesTable.$inferSelect;
