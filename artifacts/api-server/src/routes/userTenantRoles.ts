import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, userTenantRolesTable, tenantsTable } from "@workspace/db";
import { getAuth } from "@clerk/express";
import { ListUserTenantRolesResponse } from "@workspace/api-zod";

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

router.get("/user-tenant-roles", requireAuth, async (req: any, res): Promise<void> => {
  const roles = await db
    .select({
      id: userTenantRolesTable.id,
      clerkUserId: userTenantRolesTable.clerkUserId,
      tenantId: userTenantRolesTable.tenantId,
      role: userTenantRolesTable.role,
      tenantSlug: tenantsTable.slug,
      tenantDisplayName: tenantsTable.displayName,
      createdAt: userTenantRolesTable.createdAt,
    })
    .from(userTenantRolesTable)
    .innerJoin(tenantsTable, eq(userTenantRolesTable.tenantId, tenantsTable.id))
    .where(eq(userTenantRolesTable.clerkUserId, req.userId));

  res.json(ListUserTenantRolesResponse.parse(roles));
});

export default router;
