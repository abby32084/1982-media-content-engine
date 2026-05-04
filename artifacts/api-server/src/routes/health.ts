import { Router, type IRouter } from "express";
import { db, tenantsTable } from "@workspace/db";
import { HealthCheckResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/healthz", async (_req, res): Promise<void> => {
  const tenants = await db.select().from(tenantsTable);
  res.json(
    HealthCheckResponse.parse({
      status: "ok",
      tenantCount: tenants.length,
      schemaVersion: "v2.1",
    })
  );
});

export default router;
