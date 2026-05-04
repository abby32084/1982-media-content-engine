import { Client, isFullPageOrDataSource } from "@notionhq/client";
import { eq, and } from "drizzle-orm";
import {
  db,
  ideasTable,
  tenantsTable,
  syncLogsTable,
  type Idea,
} from "@workspace/db";
import { logger } from "../lib/logger";

// ─── Notion property helpers ───────────────────────────────────────────────

function getTitle(page: any): string {
  const prop = Object.values(page.properties as Record<string, any>).find(
    (p: any) => p.type === "title"
  ) as any;
  return prop?.title?.map((t: any) => t.plain_text).join("") ?? "";
}

function getRichText(page: any, name: string): string | null {
  const prop = (page.properties as any)[name];
  if (!prop || prop.type !== "rich_text") return null;
  const text = prop.rich_text?.map((t: any) => t.plain_text).join("") ?? "";
  return text || null;
}

function getSelect(page: any, name: string): string | null {
  const prop = (page.properties as any)[name];
  if (!prop || prop.type !== "select") return null;
  return prop.select?.name ?? null;
}

function getMultiSelect(page: any, name: string): string | null {
  const prop = (page.properties as any)[name];
  if (!prop || prop.type !== "multi_select") return null;
  const values = (prop.multi_select as any[]).map((s: any) => s.name);
  return values.length > 0 ? values.join(",") : null;
}

function getNumber(page: any, name: string): number | null {
  const prop = (page.properties as any)[name];
  if (!prop || prop.type !== "number") return null;
  return prop.number ?? null;
}

function getLastEditedTime(page: any): Date {
  return new Date(page.last_edited_time ?? page.created_time);
}

// Map a Notion page to an Idea record (partial)
function pageToIdea(
  page: any,
  tenantId: number
): Omit<Idea, "id" | "createdAt" | "updatedAt"> & {
  notionLastEdited: Date;
} {
  return {
    tenantId,
    title: getTitle(page) || "Untitled",
    rawCapture: getRichText(page, "Summary") ?? getRichText(page, "Raw Capture") ?? getRichText(page, "Description"),
    intent: getSelect(page, "Intent") ?? getSelect(page, "Content Intent"),
    intentTags: getMultiSelect(page, "Intent Tags") ?? getMultiSelect(page, "Tags"),
    formatHints: getMultiSelect(page, "Format Hints") ?? getMultiSelect(page, "Formats"),
    audienceLane: getSelect(page, "Audience Lane") ?? getSelect(page, "Audience"),
    status: notionStatusToDb(getSelect(page, "Status")),
    sourceType: getSelect(page, "Source") ?? getSelect(page, "Source Type") ?? "notion",
    notionPageId: page.id,
    priority: getNumber(page, "Priority") ?? getNumber(page, "Confidence Score"),
    notes: getRichText(page, "Notes") ?? getRichText(page, "Abby Notes"),
    notionLastEdited: getLastEditedTime(page),
  };
}

function notionStatusToDb(notionStatus: string | null): string {
  if (!notionStatus) return "raw";
  const map: Record<string, string> = {
    idea: "raw",
    raw: "raw",
    developing: "developing",
    "in progress": "developing",
    ready: "ready",
    approved: "ready",
    "in production": "in_studio",
    "in_studio": "in_studio",
    scheduled: "in_studio",
    posted: "published",
    published: "published",
    reviewed: "published",
    archived: "archived",
  };
  return map[notionStatus.toLowerCase()] ?? "raw";
}

function dbStatusToNotion(dbStatus: string): string {
  const map: Record<string, string> = {
    raw: "Idea",
    developing: "Developing",
    ready: "Ready",
    in_studio: "In Production",
    published: "Posted",
    archived: "Archived",
  };
  return map[dbStatus] ?? "Idea";
}

// ─── Notion API helpers ────────────────────────────────────────────────────

async function fetchAllPages(
  notion: Client,
  databaseId: string
): Promise<any[]> {
  const pages: any[] = [];
  let cursor: string | undefined;

  do {
    // Notion v5: databases.query moved to dataSources.query with data_source_id
    const response = await notion.dataSources.query({
      data_source_id: databaseId,
      page_size: 100,
      ...(cursor ? { start_cursor: cursor } : {}),
    });
    pages.push(...response.results.filter(isFullPageOrDataSource));
    cursor = response.has_more ? (response.next_cursor ?? undefined) : undefined;
  } while (cursor);

  return pages;
}

// ─── Pull: Notion → DB ────────────────────────────────────────────────────

export async function pullFromNotion(
  tenantId: number,
  source: "scheduler" | "manual" = "scheduler"
): Promise<{ recordsProcessed: number; errorsCount: number; conflictCount: number }> {
  const [tenant] = await db
    .select()
    .from(tenantsTable)
    .where(eq(tenantsTable.id, tenantId));

  if (!tenant?.notionBrainDbId || !tenant?.notionApiKeyRef) {
    logger.info({ tenantId }, "Skipping pull sync — Notion not configured for tenant");
    return { recordsProcessed: 0, errorsCount: 0, conflictCount: 0 };
  }

  const apiKey = process.env[tenant.notionApiKeyRef];
  if (!apiKey) {
    logger.warn({ tenantId, ref: tenant.notionApiKeyRef }, "Notion API key env var not set");
    return { recordsProcessed: 0, errorsCount: 1, conflictCount: 0 };
  }

  const notion = new Client({ auth: apiKey });
  const [logRow] = await db
    .insert(syncLogsTable)
    .values({ tenantId, direction: "pull", source, status: "running" })
    .returning();

  let recordsProcessed = 0;
  let errorsCount = 0;
  let conflictCount = 0;
  const errorDetails: string[] = [];
  const conflictDetails: string[] = [];

  try {
    const pages = await fetchAllPages(notion, tenant.notionBrainDbId);

    for (const page of pages) {
      try {
        const mapped = pageToIdea(page, tenantId);
        const { notionLastEdited, ...ideaData } = mapped;

        // Check if we already have this idea
        const [existing] = await db
          .select()
          .from(ideasTable)
          .where(
            and(
              eq(ideasTable.tenantId, tenantId),
              eq(ideasTable.notionPageId, page.id)
            )
          );

        if (existing) {
          const dbUpdated = new Date(existing.updatedAt);
          const notionUpdated = notionLastEdited;

          // Check for conflict: both changed since last sync
          // We detect conflict when DB was updated after the Notion last edit
          // but Notion also has newer content
          const notionIsNewer = notionUpdated > dbUpdated;

          if (!notionIsNewer) {
            // DB is same or newer — skip (push direction handles DB→Notion)
            continue;
          }

          // Check for conflict: Notion newer but DB also was recently changed
          // heuristic: if DB was changed in last 15 minutes and Notion is also newer
          const recentlyChanged =
            Date.now() - dbUpdated.getTime() < 15 * 60 * 1000;
          if (recentlyChanged && notionUpdated > dbUpdated) {
            // Conflict: last-write-wins = Notion (it's newer)
            conflictCount++;
            conflictDetails.push(
              `idea ${existing.id}: Notion (${notionUpdated.toISOString()}) vs DB (${dbUpdated.toISOString()}) — Notion wins`
            );
          }

          // Update from Notion (it's newer or conflict resolved)
          await db
            .update(ideasTable)
            .set({
              title: ideaData.title,
              rawCapture: ideaData.rawCapture,
              intent: ideaData.intent,
              intentTags: ideaData.intentTags,
              formatHints: ideaData.formatHints,
              audienceLane: ideaData.audienceLane,
              status: ideaData.status,
              sourceType: ideaData.sourceType,
              priority: ideaData.priority,
              notes: ideaData.notes,
              updatedAt: new Date(),
            })
            .where(eq(ideasTable.id, existing.id));
        } else {
          // New idea from Notion — insert
          await db.insert(ideasTable).values(ideaData);
        }

        recordsProcessed++;
      } catch (err: any) {
        errorsCount++;
        errorDetails.push(`page ${page.id}: ${err.message}`);
        logger.error({ err, pageId: page.id }, "Error processing Notion page");
      }
    }

    await db
      .update(syncLogsTable)
      .set({
        status: errorsCount > 0 ? "failed" : "completed",
        recordsProcessed,
        errorsCount,
        conflictCount,
        errorDetails: errorDetails.length > 0 ? JSON.stringify(errorDetails) : null,
        conflictDetails: conflictDetails.length > 0 ? JSON.stringify(conflictDetails) : null,
        completedAt: new Date(),
      })
      .where(eq(syncLogsTable.id, logRow.id));

    logger.info({ tenantId, recordsProcessed, errorsCount, conflictCount }, "Pull sync completed");
  } catch (err: any) {
    await db
      .update(syncLogsTable)
      .set({
        status: "failed",
        errorsCount: 1,
        errorDetails: JSON.stringify([err.message]),
        completedAt: new Date(),
      })
      .where(eq(syncLogsTable.id, logRow.id));
    logger.error({ err, tenantId }, "Pull sync failed");
    throw err;
  }

  return { recordsProcessed, errorsCount, conflictCount };
}

// ─── Push: DB → Notion ────────────────────────────────────────────────────

export async function pushIdeaToNotion(
  ideaId: number,
  source: "status_change" | "manual" = "status_change"
): Promise<void> {
  const [idea] = await db
    .select()
    .from(ideasTable)
    .where(eq(ideasTable.id, ideaId));

  if (!idea?.notionPageId) return; // not linked to Notion

  const [tenant] = await db
    .select()
    .from(tenantsTable)
    .where(eq(tenantsTable.id, idea.tenantId));

  if (!tenant?.notionApiKeyRef) return;

  const apiKey = process.env[tenant.notionApiKeyRef];
  if (!apiKey) {
    logger.warn({ tenantId: idea.tenantId }, "Notion API key env var not set for push");
    return;
  }

  const [logRow] = await db
    .insert(syncLogsTable)
    .values({
      tenantId: idea.tenantId,
      direction: "push",
      source,
      status: "running",
    })
    .returning();

  try {
    const notion = new Client({ auth: apiKey });

    await notion.pages.update({
      page_id: idea.notionPageId,
      properties: {
        Status: {
          select: { name: dbStatusToNotion(idea.status) },
        },
        // Update notes if they exist
        ...(idea.notes
          ? {
              Notes: {
                rich_text: [{ type: "text", text: { content: idea.notes } }],
              },
            }
          : {}),
      },
    });

    await db
      .update(syncLogsTable)
      .set({
        status: "completed",
        recordsProcessed: 1,
        completedAt: new Date(),
      })
      .where(eq(syncLogsTable.id, logRow.id));

    logger.info({ ideaId, notionPageId: idea.notionPageId }, "Pushed idea to Notion");
  } catch (err: any) {
    await db
      .update(syncLogsTable)
      .set({
        status: "failed",
        errorsCount: 1,
        errorDetails: JSON.stringify([err.message]),
        completedAt: new Date(),
      })
      .where(eq(syncLogsTable.id, logRow.id));
    logger.error({ err, ideaId }, "Push to Notion failed");
  }
}

// ─── Sync all tenants (called by cron) ────────────────────────────────────

export async function syncAllTenants(): Promise<void> {
  const tenants = await db.select().from(tenantsTable);
  for (const tenant of tenants) {
    if (tenant.notionBrainDbId && tenant.notionApiKeyRef) {
      try {
        await pullFromNotion(tenant.id, "scheduler");
      } catch (err) {
        logger.error({ err, tenantId: tenant.id }, "Scheduled sync failed for tenant");
      }
    }
  }
}
