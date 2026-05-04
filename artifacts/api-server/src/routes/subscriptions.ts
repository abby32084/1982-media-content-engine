import { Router, type IRouter } from "express";
import { eq, inArray } from "drizzle-orm";
import { db, subscriptionsTable, userTenantRolesTable } from "@workspace/db";
import { getAuth } from "@clerk/express";
import { ListSubscriptionsResponse } from "@workspace/api-zod";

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

router.get("/subscriptions", requireAuth, async (req: any, res): Promise<void> => {
  const roles = await db
    .select()
    .from(userTenantRolesTable)
    .where(eq(userTenantRolesTable.clerkUserId, req.userId));

  const tenantIds = roles.map((r) => r.tenantId);
  if (tenantIds.length === 0) {
    res.json(ListSubscriptionsResponse.parse([]));
    return;
  }

  const subscriptions = await db
    .select()
    .from(subscriptionsTable)
    .where(inArray(subscriptionsTable.tenantId, tenantIds));

  res.json(ListSubscriptionsResponse.parse(subscriptions));
});

export default router;
