# Decision Log — 1982 Media Content Engine

*Phase 0 decisions and divergences from original prompt*

---

## Phase 0 Build Decisions

### D001: Framework choice — React + Vite instead of Next.js
**Decision**: Built with React + Vite in a pnpm monorepo instead of Next.js 14.
**Rationale**: The Replit monorepo template is optimized for React + Vite. Same capabilities (TypeScript, Tailwind, App Router equivalent via Wouter), better Replit integration.
**Impact**: No SSR out of the box; API calls go through the shared Express server at `/api`.

### D002: Database — Replit PostgreSQL + Drizzle instead of Supabase
**Decision**: Using Replit's built-in PostgreSQL with Drizzle ORM instead of Supabase.
**Rationale**: Replit's built-in PostgreSQL integrates directly with the deployment/publish flow (automatic schema diffing), has rollback support, and requires no external service setup. Supabase-specific features (RLS, realtime) are not needed in Phase 0.
**Impact**: Tenant isolation is enforced at the application layer (UserTenantRole checks in every route) rather than database RLS. Functionally equivalent for Phase 0.

### D003: Auth — Clerk instead of Supabase Auth
**Decision**: Using Replit-managed Clerk for authentication instead of Supabase Auth.
**Rationale**: Clerk is the recommended auth solution for this Replit environment. Email/password auth works as requested. Replit-managed means no external dashboard needed.
**Impact**: User IDs are Clerk user IDs (e.g., "user_abc123") instead of Supabase UUIDs. The UserTenantRole table stores Clerk user IDs.

### D004: Tenant isolation — application-layer instead of database RLS
**Decision**: Every API route checks UserTenantRole before executing queries, rather than using PostgreSQL Row Level Security.
**Rationale**: Drizzle ORM doesn't have built-in RLS support. Application-layer enforcement is auditable and testable.
**Impact**: All route handlers include a `checkTenantAccess()` call before any data operation.

### D005: No GitHub integration in Phase 0
**Decision**: Skipped GitHub integration setup.
**Rationale**: Replit has its own version control and checkpoint system. GitHub integration is managed at the Replit workspace level, not in code.
**Impact**: User should set up GitHub integration via Replit workspace settings if needed.

### D006: OpenAPI-first contract
**Decision**: All API endpoints defined in `lib/api-spec/openapi.yaml` with generated TypeScript hooks and Zod schemas.
**Rationale**: Contract-first architecture ensures type safety end-to-end (frontend hooks → server validation).
**Impact**: After any API change, must run `pnpm --filter @workspace/api-spec run codegen` to regenerate.

### D007: Notion client foundation (Phase 0) + full sync layer (Phase 1)
**Decision**: Phase 0 built `artifacts/api-server/src/lib/notion.ts` with `getNotionClient(tenantId)` factory. Phase 1 added `services/notionSync.ts` with full pull/push + cron scheduling.
**Rationale**: Staged build — foundation in Phase 0 confirmed credential routing pattern; sync logic added cleanly in Phase 1 on top of it.
**Impact**: Notion integration is live when `NOTION_API_KEY_*` env vars are set and `notionBrainDbId` is configured in Settings.

### D008: Seeded with 6 sample ideas, 2 tenants, 2 subscriptions
**Decision**: Seeded real-looking data for both tenants at build time.
**Rationale**: App is useless to test without data. Sample ideas reflect real content directions.
**Impact**: Data is in the development database. Will not carry to production until push.

### D009: UserTenantRole requires first login to populate
**Decision**: No UserTenantRole records seeded because Clerk user IDs aren't known at build time.
**Rationale**: Clerk user IDs are assigned when users sign up. Can't seed them without a real account.
**Impact**: After first login, Abby must run the seed step (or use the API directly) to add her Clerk user ID to both tenants. See PHASE_0_COMPLETE.md for instructions.

---

## Phase 1 Decisions

### D010: Notion client v5 — `dataSources.query` instead of `databases.query`
**Decision**: `@notionhq/client` v5 renamed `databases.query` → `dataSources.query` with `data_source_id` instead of `database_id`. Used `isFullPageOrDataSource` instead of `isFullPage`.
**Rationale**: v5 was already installed; downgrading would introduce version drift across the monorepo.
**Impact**: The sync service is v5-only. If downgrading to v4, revert to `databases.query` + `isFullPage`.

### D011: Cron inside Express process (not GitHub Actions / external)
**Decision**: node-cron fires inside the Express server process, not via GitHub Actions or an external cron service.
**Rationale**: Replit doesn't expose GitHub Actions; external cron services add complexity. The Express process is long-running and restarts automatically on Replit.
**Impact**: Sync stops if the server restarts. Acceptable for Phase 1; Phase 2+ can migrate to a dedicated worker.

### D012: Last-write-wins conflict resolution in sync pull
**Decision**: When both DB and Notion have been updated since last sync, Notion wins (its data overwrites DB).
**Rationale**: Notion is the source of truth for ideation. The dashboard is an operator view; direct DB edits are the exception.
**Impact**: Dashboard edits made offline since last sync may be overwritten on next pull. Tracked via `conflict_count` in sync_logs.

---

## Items NOT Built Yet (Phase 2+)

- Studio runners / Studio-specific logic (Phase 2–3)
- Slack alert routing (Phase 2+)
- Distribution integrations (Phase 3+)
- Performance data automation (Phase 3+)
- IG mirror automation (Phase 2+)
- Stripe integration (Phase 4+)
- Incremental Notion sync (cursor-based, Phase 2+)
