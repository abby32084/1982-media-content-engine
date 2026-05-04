import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, mirrorEventsTable, userTenantRolesTable } from "@workspace/db";
import { getAuth } from "@clerk/express";
import {
  ListMirrorEventsQueryParams,
  ListMirrorEventsResponse,
  ListMirrorEventsResponseItem,
  CreateMirrorEventBody,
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

router.get("/mirror-events", requireAuth, async (req: any, res): Promise<void> => {
  const params = ListMirrorEventsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, params.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const events = await db
    .select()
    .from(mirrorEventsTable)
    .where(eq(mirrorEventsTable.tenantId, params.data.tenantId))
    .orderBy(desc(mirrorEventsTable.createdAt));

  res.json(ListMirrorEventsResponse.parse(events));
});

router.post("/mirror-events", requireAuth, async (req: any, res): Promise<void> => {
  const body = CreateMirrorEventBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, body.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [event] = await db.insert(mirrorEventsTable).values(body.data).returning();
  res.status(201).json(ListMirrorEventsResponseItem.parse(event));
});

export default router;
