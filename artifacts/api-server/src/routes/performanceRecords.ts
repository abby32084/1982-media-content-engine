import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, performanceRecordsTable, userTenantRolesTable } from "@workspace/db";
import { getAuth } from "@clerk/express";
import {
  ListPerformanceRecordsQueryParams,
  ListPerformanceRecordsResponse,
  ListPerformanceRecordsResponseItem,
  CreatePerformanceRecordBody,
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

router.get("/performance-records", requireAuth, async (req: any, res): Promise<void> => {
  const params = ListPerformanceRecordsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, params.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const conditions = [eq(performanceRecordsTable.tenantId, params.data.tenantId)];
  if (params.data.channel) {
    conditions.push(eq(performanceRecordsTable.channel, params.data.channel));
  }

  const records = await db
    .select()
    .from(performanceRecordsTable)
    .where(and(...conditions))
    .orderBy(desc(performanceRecordsTable.createdAt));

  res.json(ListPerformanceRecordsResponse.parse(records));
});

router.post("/performance-records", requireAuth, async (req: any, res): Promise<void> => {
  const body = CreatePerformanceRecordBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, body.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [record] = await db.insert(performanceRecordsTable).values({
    ...body.data,
    publishedAt: body.data.publishedAt ? new Date(body.data.publishedAt) : undefined,
  }).returning();
  res.status(201).json(ListPerformanceRecordsResponseItem.parse(record));
});

export default router;
