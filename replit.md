# 1982 Media Content Engine — replit.md

## Overview
Multi-tenant content operations platform for 1982 Media LLC (Abby Buchmiller). Two tenants: `abby_personal` (personal brand, operator/AI mentor) and `radicl` (B2B SaaS for trade businesses).

## Architecture
- **Frontend**: React + Vite at `/` (artifact: `artifacts/dashboard`)
- **Backend**: Express 5 API server at `/api` (artifact: `artifacts/api-server`)
- **Database**: PostgreSQL + Drizzle ORM (`lib/db`)
- **Auth**: Clerk (Replit-managed, env: `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `VITE_CLERK_PUBLISHABLE_KEY`)
- **API contract**: OpenAPI 3.1 spec → Orval codegen (React Query hooks + Zod schemas)
- **Notion sync**: `@notionhq/client` v5, bidirectional pull/push, cron every 15 min
- **Schema version**: v2.2

## Key Libraries
- `@workspace/db` — Drizzle schema + db client (exports: `db`, all table objects)
- `@workspace/api-spec` — OpenAPI YAML + Orval codegen config
- `@workspace/api-zod` — Generated Zod request/response schemas
- `@workspace/api-client-react` — Generated React Query hooks + TypeScript types
- `@workspace/scripts` — Utility scripts (DB seed, Notion sync test)

## Database Tables (v2.2)
- `tenants` — Tenant config (slug, channels, studios, audience lanes, Notion/Slack refs, `notion_brain_db_id`)
- `user_tenant_roles` — Maps Clerk user IDs to tenants (roles: owner/member/viewer)
- `ideas` — Idea backlog (status: raw→developing→ready→in_studio→published→archived), `notion_page_id` for sync
- `studio_outputs` — Studio output records (status: draft→pending_review→approved→scheduled→published)
- `performance_records` — Post-distribution performance metrics
- `mirror_events` — IG→LinkedIn mirror operation log
- `subscriptions` — Billing hooks (Stripe-ready, not yet connected)
- `sync_logs` — Notion sync run history (direction, status, records, errors, conflicts, timing)

## Seeded Data
- Tenants: abby_personal (id=1), radicl (id=2) — subscriptions: founder plan
- Ideas: 6 sample ideas (3 abby_personal, 3 radicl)
- **UserTenantRoles**: EMPTY — must be populated after first Clerk signup. See `docs/todos.md`.

## API Regeneration
After any change to `lib/api-spec/openapi.yaml`:
```
pnpm --filter @workspace/api-spec run codegen
```
Then fix `lib/api-zod/src/index.ts` to be exactly: `export * from "./generated/api";` (one line only — codegen generates duplicate exports).

## Critical: Zod index.ts
`lib/api-zod/src/index.ts` MUST contain exactly:
```ts
export * from "./generated/api";
```
Orval regenerates it with stale double-exports. Fix manually after any codegen run.

## Notion Sync (Phase 1)
- Service: `artifacts/api-server/src/services/notionSync.ts`
- Uses `@notionhq/client` v5 (`dataSources.query` + `data_source_id`, NOT `databases.query`)
- Pull: fetches Notion Brain DB pages, upserts ideas on `notion_page_id`, last-write-wins
- Push: `pushIdeaToNotion(ideaId)` called on PATCH /api/ideas/:id when status/notes change
- Cron: `lib/scheduler.ts` — fires every 15 min via node-cron
- Credential routing: `notionApiKeyRef` = env var name, `notionBrainDbId` = Notion DB ID (set in Settings)

## Sync Routes
- `POST /api/sync/trigger` — manual sync for a tenant
- `GET /api/sync/status?tenantId=` — health, last run, error count
- `GET /api/sync/logs?tenantId=` — paginated log list
- `GET /api/sync/logs/:id` — log detail

## Environment Secrets
Required:
- `SESSION_SECRET` ✅ set
- `CLERK_PUBLISHABLE_KEY` ✅ set (Replit-managed)
- `CLERK_SECRET_KEY` ✅ set (Replit-managed)
- `VITE_CLERK_PUBLISHABLE_KEY` ✅ set (Replit-managed)
- `DATABASE_URL` ✅ set (Replit PostgreSQL)

To add (for Notion sync):
- `NOTION_API_KEY_ABBY_PERSONAL`
- `NOTION_API_KEY_RADICL`

To add (Phase 2+):
- `SLACK_BOT_TOKEN_PERSONAL`
- `SLACK_BOT_TOKEN_RADICL`

## Scripts
```bash
pnpm --filter @workspace/scripts run seed-notion-ideas [tenantId]   # seed sample ideas
pnpm --filter @workspace/scripts run test-notion-sync [tenantId]     # smoke-test sync
```

## Dashboard Views
- `/` (redirects to `/dashboard`) — Sync health banner, activity feed, intent bar chart, Quick Idea capture
- `/ideas` — Idea backlog: filters (status, source, audience), search, sort, detail side panel, delete
- `/calendar` — Timeline + month grid views, channel filter, week/month navigation
- `/approval` — Pending review queue, inline review notes, expand/collapse draft, approve/reject
- `/performance` — Metrics display for published content
- `/settings` — Tenant config including `notionBrainDbId` and sync health display

## Tenant Config Files
- `tenants/abby_personal/` — config.yaml, voice files, studio list, audience lanes
- `tenants/radicl/` — config.yaml, voice files, studio list, ig_mirror_config.yaml

## Phase Status
- Phase 0 ✅ — Foundation (schema, auth, API contract, dashboard scaffolds)
- Phase 1 ✅ — Notion sync layer, SyncLog observability, enhanced dashboard views
- Phase 2 🔜 — Studio runners, Brain/routing layer, Slack alerts
- Phase 3 🔜 — Distribution integrations
- Phase 4 🔜 — Billing + multi-user

## Folder Structure
```
artifacts/
  api-server/    — Express 5 backend
    routes/      — sync.ts, ideas.ts, dashboard.ts, settings.ts, etc.
    services/    — notionSync.ts
    lib/         — scheduler.ts, notion.ts
  dashboard/     — React + Vite frontend (7 views + auth)
  mockup-sandbox/ — Design component preview server
lib/
  db/            — Drizzle schema + migration (syncLogs.ts added Phase 1)
  api-spec/      — OpenAPI YAML + Orval config
  api-zod/       — Generated Zod schemas
  api-client-react/ — Generated React Query hooks
tenants/
  abby_personal/ — Abby personal brand config + voice files
  radicl/        — Radicl brand config + IG mirror config
docs/
  architecture.md
  data_model.md
  decision_log.md
  todos.md
  sync_architecture.md  (Phase 1)
  PHASE_1_COMPLETE.md   (Phase 1)
knowledge_vault/ — IP, story beats, operator knowledge (placeholders)
scripts/         — seed-notion-ideas.ts, test-notion-sync.ts
```

## Common Issues
- **queryClient missing**: `artifacts/dashboard/src/lib/queryClient.ts` — ensure it exists
- **Zod double export**: After codegen, fix `lib/api-zod/src/index.ts` to single export line
- **UserTenantRole**: Empty until Abby signs up and runs the SQL seed (see `docs/todos.md`)
- **Notion v5**: Use `dataSources.query` + `data_source_id` (NOT `databases.query` + `database_id`)
- **Sync not firing**: Check that `notionBrainDbId` and `notionApiKeyRef` are both set in tenant Settings, and the env var is present in Replit Secrets
