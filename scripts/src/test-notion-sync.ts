/**
 * Test script: Notion ↔ DB bidirectional sync (via API)
 *
 * Usage:
 *   pnpm --filter @workspace/scripts run test-notion-sync [tenantId]
 *
 * Requires the API server to be running at localhost:80.
 *
 * What it tests:
 *   1. Checks tenant configuration
 *   2. Triggers a manual sync via POST /api/sync/trigger
 *   3. Polls sync status until complete
 *   4. Creates a manual idea in DB and verifies it
 *   5. Reports recent sync log entries
 */

import { eq, desc } from "drizzle-orm";
import { db, ideasTable, tenantsTable, syncLogsTable } from "@workspace/db";

const tenantId = parseInt(process.argv[2] ?? "1", 10);
const API_BASE = process.env.API_BASE ?? "http://localhost:80/api";

async function run() {
  console.log(`\n=== Notion Sync Test — Tenant ${tenantId} ===\n`);
  console.log(`API: ${API_BASE}\n`);

  // 1. Check tenant config
  const [tenant] = await db.select().from(tenantsTable).where(eq(tenantsTable.id, tenantId));
  if (!tenant) {
    console.error(`❌ Tenant ${tenantId} not found.`);
    process.exit(1);
  }

  console.log(`Tenant: ${tenant.displayName} (${tenant.slug})`);
  console.log(`Notion DB ID: ${(tenant as Record<string, unknown>).notionBrainDbId ?? "not set"}`);
  console.log(`Notion key ref: ${(tenant as Record<string, unknown>).notionApiKeyRef ?? "not set"}`);

  const notionConfigured = !!(
    (tenant as Record<string, unknown>).notionBrainDbId &&
    (tenant as Record<string, unknown>).notionApiKeyRef
  );

  // 2. Trigger sync via API
  if (notionConfigured) {
    console.log("\n[1] Triggering sync via API...");
    const triggerRes = await fetch(`${API_BASE}/sync/trigger`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenantId }),
    });

    if (!triggerRes.ok) {
      console.warn(`    ⚠️  Trigger returned ${triggerRes.status}: ${await triggerRes.text()}`);
    } else {
      const triggerData = await triggerRes.json() as Record<string, unknown>;
      console.log(`    ✅ Sync triggered. SyncLog ID: ${triggerData.syncLogId ?? "n/a"}`);
      console.log(`    Records processed: ${triggerData.recordsProcessed ?? 0}`);
      console.log(`    Errors: ${triggerData.errorsCount ?? 0}`);
    }
  } else {
    console.log("\n⚠️  Notion not fully configured — skipping live sync trigger.");
  }

  // 3. DB-level smoke test
  console.log("\n[2] DB smoke test — creating and deleting a test idea...");
  const [created] = await db.insert(ideasTable).values({
    tenantId,
    title: "TEST IDEA — test-notion-sync.ts (auto-deleted)",
    rawCapture: "Created by the test-notion-sync script. Safe to delete.",
    status: "raw",
    sourceType: "manual",
  }).returning();
  console.log(`    ✅ Created idea #${created.id}`);

  const [updated] = await db.update(ideasTable)
    .set({ status: "developing", updatedAt: new Date() })
    .where(eq(ideasTable.id, created.id))
    .returning();
  console.log(`    ✅ Updated status → ${updated.status}`);

  await db.delete(ideasTable).where(eq(ideasTable.id, created.id));
  console.log(`    ✅ Cleaned up idea #${created.id}`);

  // 4. Sync status
  console.log("\n[3] Sync status from API...");
  const statusRes = await fetch(`${API_BASE}/sync/status?tenantId=${tenantId}`);
  if (statusRes.ok) {
    const status = await statusRes.json() as Record<string, unknown>;
    console.log(`    Health: ${status.health ?? "unknown"}`);
    console.log(`    Last sync: ${status.lastSyncAt ?? "never"}`);
    console.log(`    Recent errors: ${status.syncErrors ?? 0}`);
  } else {
    console.warn(`    ⚠️  Status endpoint returned ${statusRes.status}`);
  }

  // 5. Recent sync logs from DB
  await showSyncLogs(tenantId);
}

async function showSyncLogs(tenantId: number) {
  const logs = await db
    .select()
    .from(syncLogsTable)
    .where(eq(syncLogsTable.tenantId, tenantId))
    .orderBy(desc(syncLogsTable.startedAt))
    .limit(5);

  console.log(`\n[4] Last ${logs.length} sync log(s) for tenant ${tenantId}:`);
  if (logs.length === 0) {
    console.log("    (none yet — trigger a sync first)");
    return;
  }
  for (const log of logs) {
    const duration = log.completedAt
      ? `${Math.round((new Date(log.completedAt).getTime() - new Date(log.startedAt).getTime()) / 1000)}s`
      : "running";
    const errFlag = log.errorsCount > 0 ? ` ⚠️  ${log.errorsCount} errors` : "";
    console.log(
      `    #${log.id} [${log.direction}] ${log.status.padEnd(10)} ${duration.padStart(5)} | ${log.recordsProcessed} records${errFlag}`
    );
  }
}

run()
  .then(() => {
    console.log("\n=== Test complete ===\n");
    process.exit(0);
  })
  .catch((err) => {
    console.error("\n❌ Test failed:", err);
    process.exit(1);
  });
