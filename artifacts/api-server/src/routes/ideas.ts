import { Router, type IRouter } from "express";
import { eq, and, desc, gte, sql } from "drizzle-orm";
import { db, ideasTable, userTenantRolesTable } from "@workspace/db";
import { getAuth } from "@clerk/express";
import {
  ListIdeasQueryParams,
  ListIdeasResponse,
  CreateIdeaBody,
  GetIdeaParams,
  GetIdeaResponse,
  UpdateIdeaParams,
  UpdateIdeaBody,
  UpdateIdeaResponse,
  DeleteIdeaParams,
  GetIdeasSummaryQueryParams,
  GetIdeasSummaryResponse,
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

router.get("/ideas/summary", requireAuth, async (req: any, res): Promise<void> => {
  const params = GetIdeasSummaryQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, params.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const allIdeas = await db
    .select()
    .from(ideasTable)
    .where(eq(ideasTable.tenantId, params.data.tenantId));

  const byStatus: Record<string, number> = {};
  const byIntent: Record<string, number> = {};
  let recentCount = 0;
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  for (const idea of allIdeas) {
    byStatus[idea.status] = (byStatus[idea.status] || 0) + 1;
    if (idea.intent) {
      byIntent[idea.intent] = (byIntent[idea.intent] || 0) + 1;
    }
    if (new Date(idea.createdAt) >= oneWeekAgo) {
      recentCount++;
    }
  }

  res.json(
    GetIdeasSummaryResponse.parse({
      total: allIdeas.length,
      byStatus,
      byIntent,
      recentCount,
    })
  );
});

router.get("/ideas", requireAuth, async (req: any, res): Promise<void> => {
  const params = ListIdeasQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, params.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const conditions = [eq(ideasTable.tenantId, params.data.tenantId)];
  if (params.data.status) {
    conditions.push(eq(ideasTable.status, params.data.status));
  }
  if (params.data.intent) {
    conditions.push(eq(ideasTable.intent, params.data.intent));
  }

  const ideas = await db
    .select()
    .from(ideasTable)
    .where(and(...conditions))
    .orderBy(desc(ideasTable.createdAt));

  res.json(ListIdeasResponse.parse(ideas));
});

router.post("/ideas", requireAuth, async (req: any, res): Promise<void> => {
  const body = CreateIdeaBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, body.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [idea] = await db.insert(ideasTable).values(body.data).returning();
  res.status(201).json(GetIdeaResponse.parse(idea));
});

router.get("/ideas/:id", requireAuth, async (req: any, res): Promise<void> => {
  const params = GetIdeaParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [idea] = await db
    .select()
    .from(ideasTable)
    .where(eq(ideasTable.id, params.data.id));

  if (!idea) {
    res.status(404).json({ error: "Idea not found" });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, idea.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  res.json(GetIdeaResponse.parse(idea));
});

router.patch("/ideas/:id", requireAuth, async (req: any, res): Promise<void> => {
  const params = UpdateIdeaParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateIdeaBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(ideasTable)
    .where(eq(ideasTable.id, params.data.id));

  if (!existing) {
    res.status(404).json({ error: "Idea not found" });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, existing.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [idea] = await db
    .update(ideasTable)
    .set({ ...body.data, updatedAt: new Date() })
    .where(eq(ideasTable.id, params.data.id))
    .returning();

  res.json(UpdateIdeaResponse.parse(idea));
});

router.delete("/ideas/:id", requireAuth, async (req: any, res): Promise<void> => {
  const params = DeleteIdeaParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(ideasTable)
    .where(eq(ideasTable.id, params.data.id));

  if (!existing) {
    res.status(404).json({ error: "Idea not found" });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, existing.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  await db.delete(ideasTable).where(eq(ideasTable.id, params.data.id));
  res.sendStatus(204);
});

export default router;
