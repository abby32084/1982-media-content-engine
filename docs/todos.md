# Human TODO List — Phase 1 Status + Phase 2 Prep

*Updated after Phase 1 completion*

---

## Phase 0 Setup (should be done)

- [ ] **Sign up for the app** — Create your account at the app URL. Use your primary email.

- [ ] **Seed your UserTenantRole** — After signing up, run this in the Replit database console:
  ```sql
  INSERT INTO user_tenant_roles (clerk_user_id, tenant_id, role)
  VALUES 
    ('YOUR_CLERK_USER_ID', 1, 'owner'),
    ('YOUR_CLERK_USER_ID', 2, 'owner');
  ```

- [ ] **Populate voice files** — Fill in placeholder sections in:
  - `tenants/abby_personal/voice_file_v2.md`
  - `tenants/abby_personal/voice_file_radicl_promotional.md`
  - `tenants/radicl/voice_file.md`

---

## Phase 1 — Notion Sync Setup (do now)

- [ ] **Create Notion integrations** — Go to [notion.so/my-integrations](https://notion.so/my-integrations):
  1. Create integration for `abby_personal` workspace
  2. Create integration for `radicl` workspace
  3. Copy each integration's "Internal Integration Token"

- [ ] **Add Notion API keys to Replit Secrets**:
  - `NOTION_API_KEY_ABBY_PERSONAL` — token from abby_personal integration
  - `NOTION_API_KEY_RADICL` — token from radicl integration

- [ ] **Share your Notion Brain DB with the integration** — In Notion, open the database → `…` menu → Connections → add your integration. Must share the **database** itself, not just the parent page.

- [ ] **Get your Notion Brain Database ID** — The DB ID is in the database URL:
  ```
  notion.so/YOUR-WORKSPACE/XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX?v=...
  ```
  Copy the 32-character hex string.

- [ ] **Enter the DB ID in Settings** — Go to Dashboard → Settings (each tenant) → set:
  - **Notion API Key Env Ref**: e.g. `NOTION_API_KEY_ABBY_PERSONAL`
  - **Notion Brain Database ID**: paste the 32-char ID

- [ ] **Trigger first sync** — Dashboard home → "Sync Notion" button → watch sync status update

- [ ] **Verify ideas pulled** — Check the Idea Backlog — your Notion ideas should appear

- [ ] **Seed sample ideas (optional)** — If the backlog is empty for testing:
  ```
  pnpm --filter @workspace/scripts run seed-notion-ideas 1
  ```

---

## Phase 2 Prep (for next build session)

- [ ] **Set up Claude Projects**:
  1. "Abby Personal Brand Engine" — connect Notion (personal workspace)
  2. "Radicl Content Engine" — connect Notion (Radicl workspace)
  - Add training instructions from `claude_project_link.md` in each tenant folder

- [ ] **Create Studio output records** — Either via API or a seed script, add studio outputs with `scheduled` status so the Calendar view has data

- [ ] **Populate knowledge vault files**:
  - `knowledge_vault/operator_story_beats.md`
  - `knowledge_vault/trades_operator_ip.md`
  - `knowledge_vault/radicl_ai_transformation.md`
  - `tenants/abby_personal/product_ladder.md`
  - `tenants/abby_personal/audience_lanes.md`
  - `tenants/radicl/product_ladder.md`
  - `tenants/radicl/audience_lanes.md`

- [ ] **Add Slack tokens** (Phase 2+ feature):
  - `SLACK_BOT_TOKEN_PERSONAL`
  - `SLACK_BOT_TOKEN_RADICL`

---

## Documentation TODOs

- [ ] Add PRD.md content to repo root (placeholder currently)
- [ ] Add visual_walkthrough.md content (placeholder currently)
