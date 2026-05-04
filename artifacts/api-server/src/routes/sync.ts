import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, syncLogsTable, tenantsTable, userTenantRolesTable } from "@workspace/db";
import { getAuth } from "@clerk/express";
import {
  TriggerSyncBody,
  TriggerSyncResponse,
  GetSyncStatusQueryParams,
  GetSyncStatusResponse,
  ListSyncLogsQueryParams,
  ListSyncLogsResponse,
  GetSyncLogParams,
  GetSyncLogResponse,
} from "@workspace/api-zod";
import { pullFromNotion } from "../services/notionSync";

const router: IRouter = Router();

const requireAuth = (req: any, res: any, next: any) => {
  const auth = getAuth(req);
  const userId = auth?.sessionClaims?.userId || auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  req.userId = userId;
  next();
};

const checkTenantAccess = async (userId: string, tenantId: number): Promise<boolean> => {
  const roles = await db
    .select()
    .from(userTenantRolesTable)
    .where(
      and(
        eq(userTenantRolesTable.clerkUserId, userId),
        eq(userTenantRolesTable.tenantId, tenantId)
      )
    );
  return roles.length > 0;
};

function computeSyncHealth(lastLog: any | null, isConfigured: boolean): string {
  if (!isConfigured) return "red";
  if (!lastLog) return "yellow";
  if (lastLog.status === "failed") return "red";
  const age = Date.now() - new Date(lastLog.completedAt || lastLog.startedAt).getTime();
  if (age > 60 * 60 * 1000) return "red"; // > 1 hour
  if (age > 20 * 60 * 1000 || lastLog.conflictCount > 0) return "yellow"; // > 20 min or conflicts
  return "green";
}

router.post("/sync/trigger", requireAuth, async (req: any, res): Promise<void> => {
  const body = TriggerSyncBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, body.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  if (body.data.direction === "pull") {
    try {
      const result = await pullFromNotion(body.data.tenantId, "manual");
      res.json(
        TriggerSyncResponse.parse({
          success: result.errorsCount === 0,
          recordsProcessed: result.recordsProcessed,
          errorsCount: result.errorsCount,
          conflictCount: result.conflictCount,
          message: result.errorsCount > 0
            ? `Sync completed with ${result.errorsCount} errors. ${result.recordsProcessed} records processed.`
            : `Sync successful. ${result.recordsProcessed} records processed.`,
        })
      );
    } catch (err: any) {
      res.status(500).json(
        TriggerSyncResponse.parse({
          success: false,
          recordsProcessed: 0,
          errorsCount: 1,
          conflictCount: 0,
          message: `Sync failed: ${err.message}`,
        })
      );
    }
  } else {
    // Push direction — not a bulk operation, requires ideaId
    res.status(400).json({ error: "Push direction requires a specific ideaId. Use PATCH /api/ideas/:id instead." });
  }
});

router.get("/sync/status", requireAuth, async (req: any, res): Promise<void> => {
  const params = GetSyncStatusQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, params.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [tenant] = await db
    .select()
    .from(tenantsTable)
    .where(eq(tenantsTable.id, params.data.tenantId));

  const isConfigured = !!(tenant?.notionBrainDbId && tenant?.notionApiKeyRef);

  const [lastLog] = await db
    .select()
    .from(syncLogsTable)
    .where(
      and(
        eq(syncLogsTable.tenantId, params.data.tenantId),
        eq(syncLogsTable.direction, "pull")
      )
    )
    .orderBy(desc(syncLogsTable.startedAt))
    .limit(1);

  const syncHealth = computeSyncHealth(lastLog, isConfigured);

  res.json(
    GetSyncStatusResponse.parse({
      tenantId: params.data.tenantId,
      isConfigured,
      lastSyncAt: lastLog?.completedAt?.toISOString() ?? null,
      lastSyncStatus: lastLog?.status ?? null,
      lastSyncDirection: lastLog?.direction ?? null,
      lastSyncErrors: lastLog?.errorsCount ?? 0,
      lastSyncConflicts: lastLog?.conflictCount ?? 0,
      syncHealth,
    })
  );
});

router.get("/sync/logs", requireAuth, async (req: any, res): Promise<void> => {
  const params = ListSyncLogsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, params.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const limit = params.data.limit ?? 50;

  const logs = await db
    .select()
    .from(syncLogsTable)
    .where(eq(syncLogsTable.tenantId, params.data.tenantId))
    .orderBy(desc(syncLogsTable.startedAt))
    .limit(limit);

  res.json(ListSyncLogsResponse.parse(logs));
});

router.get("/sync/logs/:id", requireAuth, async (req: any, res): Promise<void> => {
  const params = GetSyncLogParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [log] = await db
    .select()
    .from(syncLogsTable)
    .where(eq(syncLogsTable.id, params.data.id));

  if (!log) {
    res.status(404).json({ error: "Sync log not found" });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, log.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  res.json(GetSyncLogResponse.parse(log));
});

export default router;
