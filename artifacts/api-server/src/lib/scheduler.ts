import cron from "node-cron";
import { syncAllTenants } from "../services/notionSync";
import { logger } from "./logger";

export function startScheduler(): void {
  // Run Notion pull sync every 15 minutes
  cron.schedule("0,15,30,45 * * * *", async () => {
    logger.info("Scheduled Notion sync starting");
    try {
      await syncAllTenants();
      logger.info("Scheduled Notion sync completed");
    } catch (err) {
      logger.error({ err }, "Scheduled Notion sync failed");
    }
  });

  logger.info("Scheduler started — Notion sync every 15 minutes");
}
