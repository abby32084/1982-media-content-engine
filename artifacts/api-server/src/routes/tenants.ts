import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, tenantsTable, userTenantRolesTable } from "@workspace/db";
import { getAuth } from "@clerk/express";
import {
  GetTenantParams,
  UpdateTenantParams,
  UpdateTenantBody,
  GetTenantResponse,
  ListTenantsResponse,
  UpdateTenantResponse,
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

router.get("/tenants", requireAuth, async (req: any, res): Promise<void> => {
  const roles = await db
    .select()
    .from(userTenantRolesTable)
    .where(eq(userTenantRolesTable.clerkUserId, req.userId));

  const tenantIds = roles.map((r) => r.tenantId);
  if (tenantIds.length === 0) {
    res.json(ListTenantsResponse.parse([]));
    return;
  }

  const tenants = await db
    .select()
    .from(tenantsTable)
    .where(eq(tenantsTable.id, tenantIds[0]));

  const allTenants = await db.select().from(tenantsTable);
  const accessible = allTenants.filter((t) => tenantIds.includes(t.id));
  res.json(ListTenantsResponse.parse(accessible));
});

router.get("/tenants/:id", requireAuth, async (req: any, res): Promise<void> => {
  const params = GetTenantParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const role = await db
    .select()
    .from(userTenantRolesTable)
    .where(eq(userTenantRolesTable.clerkUserId, req.userId));

  const hasAccess = role.some((r) => r.tenantId === params.data.id);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [tenant] = await db
    .select()
    .from(tenantsTable)
    .where(eq(tenantsTable.id, params.data.id));

  if (!tenant) {
    res.status(404).json({ error: "Tenant not found" });
    return;
  }

  res.json(GetTenantResponse.parse(tenant));
});

router.patch("/tenants/:id", requireAuth, async (req: any, res): Promise<void> => {
  const params = UpdateTenantParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateTenantBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const role = await db
    .select()
    .from(userTenantRolesTable)
    .where(eq(userTenantRolesTable.clerkUserId, req.userId));

  const hasAccess = role.some((r) => r.tenantId === params.data.id);
  if (!hasAccess) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const [tenant] = await db
    .update(tenantsTable)
    .set({ ...body.data, updatedAt: new Date() })
    .where(eq(tenantsTable.id, params.data.id))
    .returning();

  if (!tenant) {
    res.status(404).json({ error: "Tenant not found" });
    return;
  }

  res.json(UpdateTenantResponse.parse(tenant));
});

export default router;
