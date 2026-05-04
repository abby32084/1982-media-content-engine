# 1982 Media Content Engine — replit.md

## Overview
Multi-tenant content operations platform for 1982 Media LLC (Abby Buchmiller). Two tenants: `abby_personal` (personal brand, operator/AI mentor) and `radicl` (B2B SaaS for trade businesses).

## Architecture
- **Frontend**: React + Vite at `/` (artifact: `artifacts/dashboard`)
- **Backend**: Express 5 API server at `/api` (artifact: `artifacts/api-server`)
- **Database**: PostgreSQL + Drizzle ORM (`lib/db`)
- **Auth**: Clerk (Replit-managed, env: `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `VITE_CLERK_PUBLISHABLE_KEY`)
- **API contract**: OpenAPI 3.1 spec → Orval codegen (React Query hooks + Zod schemas)
- **Schema version**: v2.1

## Key Libraries
- `@workspace/db` — Drizzle schema + db client (exports: `db`, all table objects)
- `@workspace/api-spec` — OpenAPI YAML + Orval codegen config
- `@workspace/api-zod` — Generated Zod request/response schemas
- `@workspace/api-client-react` — Generated React Query hooks + TypeScript types
- `@workspace/scripts` — Utility scripts (DB seed, etc.)

## Database Tables (v2.1)
- `tenants` — Tenant config (slug, channels, studios, audience lanes, Notion/Slack refs)
- `user_tenant_roles` — Maps Clerk user IDs to tenants (roles: owner/member/viewer)
- `ideas` — Idea backlog (status: raw→developing→ready→in_studio→published→archived)
- `studio_outputs` — Studio output records (status: draft→pending_review→approved→scheduled→published)
- `performance_records` — Post-distribution performance metrics
- `mirror_events` — IG→LinkedIn mirror operation log
- `subscriptions` — Billing hooks (Stripe-ready, not yet connected)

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

## Notion Foundation
`artifacts/api-server/src/lib/notion.ts` — exports `getNotionClient(tenantId)`. Reads API keys from env vars `NOTION_API_KEY_ABBY_PERSONAL` and `NOTION_API_KEY_RADICL`. No sync logic yet (Phase 1).

## Environment Secrets
Required:
- `SESSION_SECRET` ✅ set
- `CLERK_PUBLISHABLE_KEY` ✅ set (Replit-managed)
- `CLERK_SECRET_KEY` ✅ set (Replit-managed)
- `VITE_CLERK_PUBLISHABLE_KEY` ✅ set (Replit-managed)
- `DATABASE_URL` ✅ set (Replit PostgreSQL)

To add:
- `NOTION_API_KEY_ABBY_PERSONAL`
- `NOTION_API_KEY_RADICL`
- `SLACK_BOT_TOKEN_PERSONAL`
- `SLACK_BOT_TOKEN_RADICL`

## Tenant Config Files
- `tenants/abby_personal/` — config.yaml, voice files, studio list, audience lanes
- `tenants/radicl/` — config.yaml, voice files, studio list, ig_mirror_config.yaml
- Both tenants have Claude Project link placeholders (need URLs after Project creation)

## Phase Status
- Phase 0 ✅ — Foundation (see `PHASE_0_COMPLETE.md` for full checklist)
- Phase 1 🔜 — Notion sync, Studio runners
- Phase 2 🔜 — Brain/routing layer, additional studios
- Phase 3 🔜 — Distribution integrations
- Phase 4 🔜 — Billing + multi-user

## Folder Structure
```
artifacts/
  api-server/    — Express 5 backend (routes, lib/notion.ts)
  dashboard/     — React + Vite frontend (7 views + auth)
  mockup-sandbox/ — Design component preview server
lib/
  db/            — Drizzle schema + migration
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
knowledge_vault/ — IP, story beats, operator knowledge (placeholders)
scripts/         — Utility scripts
```

## Common Issues
- **queryClient missing**: `artifacts/dashboard/src/lib/queryClient.ts` — ensure it exists
- **Zod double export**: After codegen, fix `lib/api-zod/src/index.ts` to single export line
- **UserTenantRole**: Empty until Abby signs up and runs the SQL seed (see `docs/todos.md`)
- **Notion errors**: Expected until env vars set and sync layer built (Phase 1)
