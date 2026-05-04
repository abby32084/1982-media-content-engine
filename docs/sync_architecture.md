# Sync Architecture — 1982 Media Content Engine

*Phase 1 — Bidirectional Notion ↔ Database sync*

---

## Overview

The sync layer coordinates between two data stores:
- **Notion** — Source-of-truth "Brain" for each tenant. Ideas are captured here via Claude conversations, manual entry, or other sources.
- **PostgreSQL** — Operational database powering the dashboard. Ideas here drive approvals, studio runs, performance tracking.

The sync is bidirectional:
- **Pull (Notion → DB)**: Runs every 15 minutes. Fetches all pages from each tenant's Notion Brain database and upserts to the `ideas` table.
- **Push (DB → Notion)**: Runs on-demand after status changes. When an idea's status is updated via the dashboard, the corresponding Notion page is updated immediately.

---

## Configuration Per Tenant

Each tenant needs two things configured for sync to work:

| Config | Where | Example |
|--------|-------|---------|
| Notion API Key | Env var (name stored in `tenants.notion_api_key_ref`) | `NOTION_API_KEY_ABBY_PERSONAL` |
| Notion Brain DB ID | `tenants.notion_brain_db_id` | `abc123...` (from Notion URL) |

Finding your Notion Database ID:
1. Open your Notion database (full-page view)
2. Copy the URL: `https://notion.so/[workspace]/[DATABASE_ID]?v=...`
3. The DATABASE_ID is the 32-character hex string before the `?`
4. Enter it in Settings → Notion Brain Database ID

---

## Pull Direction: Notion → DB (every 15 min)

**Trigger**: node-cron scheduler inside the API server (`0,15,30,45 * * * *`)
**Manual trigger**: POST /api/sync/trigger with `{ tenantId, direction: "pull" }`

**Algorithm**:
1. For each tenant with `notionBrainDbId` and `notionApiKeyRef` set:
   a. Query Notion database (paginated, 100 records/page)
   b. For each page:
      - If `notion_page_id` not in our DB → INSERT as new idea
      - If `notion_page_id` found AND Notion `last_edited_time` > our `updated_at` → UPDATE
      - If `notion_page_id` found AND Notion `last_edited_time` ≤ our `updated_at` → SKIP (DB is same or newer)
   c. Log to `sync_logs` (direction: pull, records_processed, errors_count, conflict_count)

**Conflict handling**:
- Conflict = both Notion and DB changed since last sync
- Resolution: Notion wins (last-write-wins by `last_edited_time` vs `updated_at`)
- Every conflict is logged to `sync_logs.conflict_details` (JSON array)
- Conflict count visible in dashboard health indicator

---

## Push Direction: DB → Notion (on status change)

**Trigger**: After any PATCH /api/ideas/:id call that changes status or notes
**Function**: `pushIdeaToNotion(ideaId)` in `services/notionSync.ts`

**Algorithm**:
1. Load idea from DB — if no `notion_page_id`, skip (not Notion-linked)
2. Load tenant Notion credentials
3. Call Notion `pages.update` with new Status property (mapped from DB status)
4. Also update Notes property if present
5. Log to `sync_logs` (direction: push)

**Status mapping** (DB → Notion):
| DB Status | Notion Status |
|-----------|---------------|
| raw | Idea |
| developing | Developing |
| ready | Ready |
| in_studio | In Production |
| published | Posted |
| archived | Archived |

---

## Property Mapping (Notion → DB)

The sync service uses a flexible property mapper that tries multiple common property names (Notion property names can vary):

| DB Field | Notion Property Names Tried |
|----------|----------------------------|
| `title` | First `title`-type property |
| `rawCapture` | "Summary", "Raw Capture", "Description" |
| `intent` | "Intent", "Content Intent" |
| `intentTags` | "Intent Tags", "Tags" |
| `formatHints` | "Format Hints", "Formats" |
| `audienceLane` | "Audience Lane", "Audience" |
| `status` | "Status" |
| `sourceType` | "Source", "Source Type" (default: "notion") |
| `priority` | "Priority", "Confidence Score" |
| `notes` | "Notes", "Abby Notes" |

**Recommended Notion property setup** for best mapping:
- Title: first title property (Notion default)
- Summary: rich_text
- Intent: select (values: Personal Brand, Radicl Promotional, Thought Leadership, Educational)
- Intent Tags: multi_select
- Format Hints: multi_select
- Audience Lane: select
- Status: select (values: Idea, Developing, Ready, In Production, Posted, Archived)
- Source: select (values: Claude, Manual, Conversation, Research, Observation)
- Priority: number (1-10)
- Notes: rich_text

---

## SyncLog Table

Every sync run (pull or push) writes a record to `sync_logs`:

| Field | Description |
|-------|-------------|
| `tenantId` | Which tenant was synced |
| `direction` | "pull" (Notion→DB) or "push" (DB→Notion) |
| `source` | "scheduler", "manual", or "status_change" |
| `status` | "running", "completed", or "failed" |
| `recordsProcessed` | How many records were created/updated |
| `errorsCount` | How many individual record errors occurred |
| `conflictCount` | How many conflict resolutions happened |
| `errorDetails` | JSON array of error messages |
| `conflictDetails` | JSON array of conflict resolution notes |
| `startedAt` | When sync started |
| `completedAt` | When sync finished |

---

## Sync Health Indicator (Dashboard)

The dashboard home shows a sync health indicator based on the most recent sync log per tenant:
- **Green** — Last sync completed < 20 minutes ago with 0 errors
- **Yellow** — Last sync completed > 20 minutes ago OR had conflicts
- **Red** — Last sync failed OR no sync in last hour

**API endpoint**: GET /api/sync/status?tenantId=X

---

## Manual Triggers

Two manual triggers available in the dashboard:
1. **"Sync from Notion"** button → POST /api/sync/trigger `{ tenantId, direction: "pull" }`
2. **"Push to Notion"** button per idea → PATCH /api/ideas/:id triggers push automatically

---

## Rate Limit Awareness

Notion API rate limit: ~3 requests/second per integration.

Current mitigation:
- Paginated queries (100 records/page) — 1 request per 100 records
- At 200 ideas per tenant: 2 requests per sync
- At 15-minute intervals: well within limits

Future mitigation (Phase 2+):
- Cursor-based incremental sync (only fetch pages edited since last sync)
- Use `filter: { timestamp: "last_edited_time", last_edited_time: { after: lastSyncTime } }`

---

## Error Recovery

Failed syncs do NOT block the next scheduled sync. Each sync run is independent.

Manual recovery steps:
1. Check sync log in dashboard: GET /api/sync/logs?tenantId=X
2. Identify the failing record in `error_details`
3. Fix the Notion property or DB record
4. Trigger manual sync: POST /api/sync/trigger

---

## Limitations (Phase 1)

- Relations between Notion databases (linked_studio_output, linked_performance) not yet synced — Phase 2
- Notion → DB sync is one-way for new ideas; deletions in Notion do NOT delete from DB (by design — archive instead)
- No incremental sync yet — full database scan every 15 minutes (acceptable for < 500 ideas per tenant)
