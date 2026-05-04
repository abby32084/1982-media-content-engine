import { Router, type IRouter } from "express";
import { eq, and, desc, gte } from "drizzle-orm";
import { db, ideasTable, studioOutputsTable, userTenantRolesTable, tenantsTable } from "@workspace/db";
import { getAuth } from "@clerk/express";
import {
  GetDashboardSummaryQueryParams,
  GetDashboardSummaryResponse,
  GetRecentActivityQueryParams,
  GetRecentActivityResponse,
} from "@workspace/api-zod";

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

router.get("/dashboard/summary", requireAuth, async (req: any, res): Promise<void> => {
  const params = GetDashboardSummaryQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, params.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const tenantId = params.data.tenantId;
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const oneMonthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [allIdeas, pendingOutputs, publishedOutputs, tenant] = await Promise.all([
    db.select().from(ideasTable).where(eq(ideasTable.tenantId, tenantId)),
    db.select().from(studioOutputsTable).where(
      and(eq(studioOutputsTable.tenantId, tenantId), eq(studioOutputsTable.status, "pending_review"))
    ),
    db.select().from(studioOutputsTable).where(
      and(
        eq(studioOutputsTable.tenantId, tenantId),
        eq(studioOutputsTable.status, "published"),
        gte(studioOutputsTable.publishedAt, oneMonthAgo)
      )
    ),
    db.select().from(tenantsTable).where(eq(tenantsTable.id, tenantId)),
  ]);

  const ideasThisWeek = allIdeas.filter(
    (i) => new Date(i.createdAt) >= oneWeekAgo
  ).length;

  const intentCounts: Record<string, number> = {};
  for (const idea of allIdeas) {
    if (idea.intent) {
      intentCounts[idea.intent] = (intentCounts[idea.intent] || 0) + 1;
    }
  }
  const topIntents = Object.entries(intentCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([intent, count]) => ({ intent, count }));

  const activeStudiosStr = tenant[0]?.activeStudios;
  const activeStudios = activeStudiosStr
    ? activeStudiosStr.split(",").filter(Boolean).length
    : 0;

  res.json(
    GetDashboardSummaryResponse.parse({
      totalIdeas: allIdeas.length,
      ideasThisWeek,
      pendingApproval: pendingOutputs.length,
      publishedThisMonth: publishedOutputs.length,
      activeStudios,
      topIntents,
    })
  );
});

router.get("/dashboard/recent-activity", requireAuth, async (req: any, res): Promise<void> => {
  const params = GetRecentActivityQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, params.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const limit = params.data.limit ?? 20;
  const tenantId = params.data.tenantId;

  const [recentIdeas, recentOutputs, tenantRow] = await Promise.all([
    db
      .select()
      .from(ideasTable)
      .where(eq(ideasTable.tenantId, tenantId))
      .orderBy(desc(ideasTable.createdAt))
      .limit(limit),
    db
      .select()
      .from(studioOutputsTable)
      .where(eq(studioOutputsTable.tenantId, tenantId))
      .orderBy(desc(studioOutputsTable.createdAt))
      .limit(limit),
    db.select().from(tenantsTable).where(eq(tenantsTable.id, tenantId)),
  ]);

  const tenantSlug = tenantRow[0]?.slug ?? "unknown";

  const ideaActivities = recentIdeas.map((idea) => ({
    id: `idea-${idea.id}`,
    type: "idea_created",
    description: `New idea captured: "${idea.title}"`,
    tenantSlug,
    createdAt: idea.createdAt.toISOString(),
  }));

  const outputActivities = recentOutputs.map((output) => ({
    id: `output-${output.id}`,
    type: `studio_output_${output.status}`,
    description: `${output.studioType} output ${output.status}${output.channel ? ` for ${output.channel}` : ""}`,
    tenantSlug,
    createdAt: output.createdAt.toISOString(),
  }));

  const combined = [...ideaActivities, ...outputActivities]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);

  res.json(GetRecentActivityResponse.parse(combined));
});

export default router;
