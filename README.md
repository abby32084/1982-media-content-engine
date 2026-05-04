# 1982 Media Content Engine

Multi-tenant content operations platform for 1982 Media LLC.

## Tenants
- **abby_personal** — Abby Buchmiller's personal brand (operator/AI mentor)
- **radicl** — Radicl B2B SaaS (trade business AI platform)

## Architecture
Six-layer content engine: Idea Sources → Brain → Studios → Review → Distribution → Feedback

See `docs/architecture.md` for the full architecture overview.
See `PRD.md` for the canonical product reference.

## Phase Status
- **Phase 0** ✅ Foundation — repo, database, auth, dashboard shell, data model
- **Phase 1** 🔜 Notion sync, idea backlog live data
- **Phase 2** 🔜 Studio runners
- **Phase 3** 🔜 Distribution integrations
- **Phase 4** 🔜 Billing and multi-user

## Quick Start

```bash
pnpm install
pnpm --filter @workspace/api-spec run codegen
pnpm --filter @workspace/db run push
```

See `docs/todos.md` for first-login setup steps.
