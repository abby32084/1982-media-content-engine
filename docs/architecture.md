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

## Tech Stack (Phase 0)

- **Frontend**: React + Vite (TypeScript)
- **Backend**: Express 5 + Node.js (TypeScript)
- **Database**: PostgreSQL + Drizzle ORM
- **Auth**: Clerk (email/password, Replit-managed)
- **API Contract**: OpenAPI 3.1 → Orval codegen (React Query hooks + Zod schemas)
- **Hosting**: Replit
- **Schema Version**: v2.1

---

## Data Model Summary

See `docs/data_model.md` for full schema spec.

| Table | Purpose |
|-------|---------|
| `tenants` | Tenant configuration, channels, studios list |
| `user_tenant_roles` | Maps Clerk user IDs to tenants with roles |
| `ideas` | Idea backlog — raw captures through published |
| `studio_outputs` | Output records from each Studio run |
| `performance_records` | Post-distribution performance metrics |
| `mirror_events` | IG→LinkedIn mirror operation log |
| `subscriptions` | Productization-ready billing hooks |
