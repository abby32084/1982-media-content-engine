# Human TODO List — Phase 0

*Things Abby needs to do before or alongside Phase 1*

---

## Immediate (Before Phase 1 begins)

- [ ] **Sign up for the app** — Create your account at the app URL. Use your primary email.

- [ ] **Seed your UserTenantRole** — After signing up, run this in the Replit database console (replace YOUR_CLERK_USER_ID with the ID from your Clerk account):
  ```sql
  INSERT INTO user_tenant_roles (clerk_user_id, tenant_id, role)
  VALUES 
    ('YOUR_CLERK_USER_ID', 1, 'owner'),
    ('YOUR_CLERK_USER_ID', 2, 'owner');
  ```
  You can find your Clerk user ID in the Auth pane of the Replit workspace.

- [ ] **Set environment variables** — Add these to Replit Secrets:
  - `NOTION_API_KEY_ABBY_PERSONAL` — from your Notion integrations page
  - `NOTION_API_KEY_RADICL` — from Radicl's Notion integrations page
  - `SLACK_BOT_TOKEN_PERSONAL` — from your personal Slack app
  - `SLACK_BOT_TOKEN_RADICL` — from Radicl's Slack app

- [ ] **Populate voice files** — Fill in the placeholder sections in:
  - `tenants/abby_personal/voice_file_v2.md`
  - `tenants/abby_personal/voice_file_radicl_promotional.md`
  - `tenants/radicl/voice_file.md`

- [ ] **Set up Claude Projects** — Create two Claude Projects:
  1. "Abby Personal Brand Engine" — connect Notion (personal workspace)
  2. "Radicl Content Engine" — connect Notion (Radicl workspace)
  - Add the training instructions from `claude_project_link.md` in each tenant folder
  - Add the project URLs back to the `claude_project_link.md` files

- [ ] **Verify the tenant switcher** — Log in, confirm you can see both tenants and switch between them

- [ ] **Verify Settings page** — Open Settings for each tenant, confirm fields save correctly

---

## Before Phase 2 (Notion Sync)

- [ ] Create Notion databases for Idea Capture in both workspaces
- [ ] Share databases with the Notion integration (not just the page)
- [ ] Document database IDs in `claude_project_link.md` for each tenant
- [ ] Set up the Claude Project "add to idea database" conversation pattern

---

## Documentation TODOs

- [ ] Add PRD.md content to repo root (placeholder currently)
- [ ] Add visual_walkthrough.md content (placeholder currently)
- [ ] Populate `knowledge_vault/operator_story_beats.md`
- [ ] Populate `knowledge_vault/trades_operator_ip.md`
- [ ] Populate `knowledge_vault/radicl_ai_transformation.md`
- [ ] Populate `tenants/abby_personal/product_ladder.md`
- [ ] Populate `tenants/abby_personal/audience_lanes.md`
- [ ] Populate `tenants/radicl/product_ladder.md`
- [ ] Populate `tenants/radicl/audience_lanes.md`
