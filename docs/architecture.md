# 1982 Media Content Engine — Architecture Overview

*See PRD.md for the full canonical reference.*

---

## Six-Layer Architecture

The 1982 Media Content Engine is structured around six conceptual layers that move content from raw idea to published output with feedback closing the loop.

```
Layer 1: Idea Sources
  → Notion, Slack, Claude conversations, manual capture
  → Ideas land in the Idea Backlog with metadata: intent, audience lane, format hints

Layer 2: Brain
  → The routing and enrichment layer
  → Classifies ideas, assigns studios, applies voice context
  → Not built yet (Phase 2+)

Layer 3: Studios
  → Eight specialized studios that transform ideas into content
  → Each studio has its own prompt architecture, voice references, and output format
  → Phase 0: placeholders only. Studios built in Phases 1–3.

Layer 4: Review
  → Human approval step before distribution
  → Approval Queue in dashboard — Abby reviews, edits, approves or rejects
  → Phase 0: UI scaffold built. No automation yet.

Layer 5: Distribution
  → Publishes approved content to channels (LinkedIn, newsletter, IG, etc.)
  → Phase 0: placeholder. Distribution integrations in Phase 3+.

Layer 6: Feedback
  → Performance data flows back from channels
  → Informs future idea prioritization and studio tuning
  → Phase 0: data model built. UI scaffold in place. No automation yet.
```

---

## Multi-Tenant Architecture

Every query and every UI view is tenant-scoped. Tenants in Phase 0:
- `abby_personal` — Abby Buchmiller's personal brand (operator/AI mentor)
- `radicl` — Radicl B2B SaaS (trade business AI platform)

Tenant isolation is enforced at the application layer via `UserTenantRole` records. Every API route verifies the requesting user has access to the requested tenant before executing any query.

---

## Tech Stack (Phase 1)

- **Frontend**: React + Vite (TypeScript)
- **Backend**: Express 5 + Node.js (TypeScript)
- **Database**: PostgreSQL + Drizzle ORM
- **Auth**: Clerk (email/password, Replit-managed)
- **API Contract**: OpenAPI 3.1 → Orval codegen (React Query hooks + Zod schemas)
- **Notion Sync**: `@notionhq/client` v5 — bidirectional pull/push with cron scheduler
- **Cron**: node-cron inside Express process (every 15 min)
- **Hosting**: Replit
- **Schema Version**: v2.2

---

## Data Model Summary

See `docs/data_model.md` for full schema spec.

| Table | Purpose |
|-------|---------|
| `tenants` | Tenant configuration, channels, studios list, `notion_brain_db_id` |
| `user_tenant_roles` | Maps Clerk user IDs to tenants with roles |
| `ideas` | Idea backlog — raw captures through published, `notion_page_id` |
| `studio_outputs` | Output records from each Studio run |
| `performance_records` | Post-distribution performance metrics |
| `mirror_events` | IG→LinkedIn mirror operation log |
| `subscriptions` | Productization-ready billing hooks |
| `sync_logs` | Notion sync run history — direction, status, records, errors |

---

## Notion Sync Architecture (Phase 1)

The sync layer is a bidirectional bridge between each tenant's Notion Brain DB and the local `ideas` table.

```
Notion Brain DB
   ↕ (pull every 15 min OR manual trigger)
sync service (notionSync.ts)
   ↕
PostgreSQL ideas table
   ↕ (push on PATCH /api/ideas/:id)
Notion Brain DB
```

**Pull**: Fetches all pages from `dataSources.query`, upserts on `notion_page_id`. Last-write-wins on conflict. Writes a `sync_log` row with full stats.

**Push**: On any idea status/notes update via the dashboard, `pushIdeaToNotion` updates the matching Notion page's properties.

**Credential routing**: Each tenant has a `notionApiKeyRef` (env var name like `NOTION_API_KEY_ABBY_PERSONAL`) and `notionBrainDbId`. The sync service resolves the API key at runtime from `process.env`.

**Scheduler**: node-cron fires `syncAllTenants()` every 15 minutes. Only tenants with both `notionBrainDbId` and `notionApiKeyRef` configured are synced.
