import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, studioOutputsTable, userTenantRolesTable } from "@workspace/db";
import { getAuth } from "@clerk/express";
import {
  ListStudioOutputsQueryParams,
  ListStudioOutputsResponse,
  CreateStudioOutputBody,
  GetStudioOutputParams,
  GetStudioOutputResponse,
  UpdateStudioOutputParams,
  UpdateStudioOutputBody,
  UpdateStudioOutputResponse,
  ListPendingApprovalQueryParams,
  ListPendingApprovalResponse,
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

router.get("/studio-outputs/pending-approval", requireAuth, async (req: any, res): Promise<void> => {
  const params = ListPendingApprovalQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, params.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const outputs = await db
    .select()
    .from(studioOutputsTable)
    .where(
      and(
        eq(studioOutputsTable.tenantId, params.data.tenantId),
        eq(studioOutputsTable.status, "pending_review")
      )
    )
    .orderBy(desc(studioOutputsTable.createdAt));

  res.json(ListPendingApprovalResponse.parse(outputs));
});

router.get("/studio-outputs", requireAuth, async (req: any, res): Promise<void> => {
  const params = ListStudioOutputsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, params.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const conditions = [eq(studioOutputsTable.tenantId, params.data.tenantId)];
  if (params.data.studioType) {
    conditions.push(eq(studioOutputsTable.studioType, params.data.studioType));
  }
  if (params.data.status) {
    conditions.push(eq(studioOutputsTable.status, params.data.status));
  }

  const outputs = await db
    .select()
    .from(studioOutputsTable)
    .where(and(...conditions))
    .orderBy(desc(studioOutputsTable.createdAt));

  res.json(ListStudioOutputsResponse.parse(outputs));
});

router.post("/studio-outputs", requireAuth, async (req: any, res): Promise<void> => {
  const body = CreateStudioOutputBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, body.data.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [output] = await db.insert(studioOutputsTable).values({
    ...body.data,
    scheduledAt: body.data.scheduledAt ? new Date(body.data.scheduledAt) : undefined,
  }).returning();
  res.status(201).json(GetStudioOutputResponse.parse(output));
});

router.get("/studio-outputs/:id", requireAuth, async (req: any, res): Promise<void> => {
  const params = GetStudioOutputParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [output] = await db
    .select()
    .from(studioOutputsTable)
    .where(eq(studioOutputsTable.id, params.data.id));

  if (!output) {
    res.status(404).json({ error: "Studio output not found" });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, output.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  res.json(GetStudioOutputResponse.parse(output));
});

router.patch("/studio-outputs/:id", requireAuth, async (req: any, res): Promise<void> => {
  const params = UpdateStudioOutputParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateStudioOutputBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(studioOutputsTable)
    .where(eq(studioOutputsTable.id, params.data.id));

  if (!existing) {
    res.status(404).json({ error: "Studio output not found" });
    return;
  }

  const hasAccess = await checkTenantAccess(req.userId, existing.tenantId);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [output] = await db
    .update(studioOutputsTable)
    .set({
      ...body.data,
      scheduledAt: body.data.scheduledAt ? new Date(body.data.scheduledAt) : undefined,
      publishedAt: body.data.publishedAt ? new Date(body.data.publishedAt) : undefined,
      approvedAt: body.data.approvedAt ? new Date(body.data.approvedAt) : undefined,
      updatedAt: new Date(),
    })
    .where(eq(studioOutputsTable.id, params.data.id))
    .returning();

  res.json(UpdateStudioOutputResponse.parse(output));
});

export default router;
