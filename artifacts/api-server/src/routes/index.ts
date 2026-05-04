import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tenantsRouter from "./tenants";
import userTenantRolesRouter from "./userTenantRoles";
import ideasRouter from "./ideas";
import studioOutputsRouter from "./studioOutputs";
import performanceRecordsRouter from "./performanceRecords";
import mirrorEventsRouter from "./mirrorEvents";
import subscriptionsRouter from "./subscriptions";
import dashboardRouter from "./dashboard";
import syncRouter from "./sync";

const router: IRouter = Router();

router.use(healthRouter);
router.use(tenantsRouter);
router.use(userTenantRolesRouter);
router.use(ideasRouter);
router.use(studioOutputsRouter);
router.use(performanceRecordsRouter);
router.use(mirrorEventsRouter);
router.use(subscriptionsRouter);
router.use(dashboardRouter);
router.use(syncRouter);

export default router;
