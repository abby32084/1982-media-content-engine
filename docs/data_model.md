# Data Model — 1982 Media Content Engine v2.1

---

## Table: `tenants`

Core tenant record. One row per brand/operator context.

| Column | Type | Notes |
|--------|------|-------|
| `id` | serial PK | |
| `slug` | text unique | e.g. "abby_personal", "radicl" |
| `display_name` | text | Human-readable name |
| `channels` | text | Comma-separated: "linkedin,newsletter,podcast" |
| `posting_cadence` | text | JSON or YAML string describing cadence rules |
| `active_studios` | text | Comma-separated active studio IDs |
| `audience_lanes` | text | Comma-separated audience lane IDs |
| `notion_api_key_ref` | text | Env var name that holds the Notion key |
| `slack_bot_token_ref` | text | Env var name that holds the Slack token |
| `ig_mirror_config` | text | JSON config for IG mirror (Radicl only) |
| `claude_project_link` | text | URL to Claude Project |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | Auto-updated on change |

---

## Table: `user_tenant_roles`

Maps authenticated users (via Clerk) to tenants with roles. Enables multi-user, multi-tenant access control.

| Column | Type | Notes |
|--------|------|-------|
| `id` | serial PK | |
| `clerk_user_id` | text | Clerk's user ID (e.g. "user_abc123") |
| `tenant_id` | integer FK → tenants | |
| `role` | text | "owner" \| "member" \| "viewer" |
| `created_at` | timestamptz | |

---

## Table: `ideas` (v2.1 Section 5.3)

The core idea backlog. Every idea lives here from raw capture through published.

| Column | Type | Notes |
|--------|------|-------|
| `id` | serial PK | |
| `tenant_id` | integer FK → tenants | Tenant isolation |
| `title` | text | Short, punchy title |
| `raw_capture` | text | Full raw text from capture source |
| `intent` | text | "personal_brand" \| "radicl_promotional" \| "thought_leadership" \| "educational" |
| `intent_tags` | text | Comma-separated fine-grained tags |
| `format_hints` | text | Comma-separated suggested formats |
| `audience_lane` | text | Primary audience for this idea |
| `status` | text | "raw" \| "developing" \| "ready" \| "in_studio" \| "published" \| "archived" |
| `source_type` | text | "notion" \| "slack" \| "claude" \| "manual" \| "conversation" \| "observation" |
| `notion_page_id` | text | Notion page ID if captured from Notion |
| `priority` | integer | 1=high, 2=medium, 3=low |
| `notes` | text | Internal notes on the idea |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | Auto-updated |

---

## Table: `studio_outputs` (v2.1 Section 5.4)

One record per Studio run / output attempt. Multiple outputs can link to one idea.

| Column | Type | Notes |
|--------|------|-------|
| `id` | serial PK | |
| `tenant_id` | integer FK → tenants | |
| `idea_id` | integer FK → ideas (nullable) | Parent idea |
| `studio_type` | text | "linkedin_post" \| "newsletter" \| "podcast_outline" \| "short_form_video" \| "long_form_article" \| "ig_caption" \| "twitter_thread" |
| `status` | text | "draft" \| "pending_review" \| "approved" \| "scheduled" \| "published" \| "rejected" |
| `draft_content` | text | Studio-generated draft |
| `final_content` | text | Final content after review edits |
| `channel` | text | Target channel for this output |
| `scheduled_at` | timestamptz | When content is scheduled to publish |
| `published_at` | timestamptz | When content was published |
| `review_notes` | text | Reviewer comments |
| `approved_at` | timestamptz | When approved |
| `approved_by` | text | Clerk user ID of approver |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | Auto-updated |

---

## Table: `performance_records` (v2.1 Section 5.5)

Post-distribution performance metrics. One record per measurement event.

| Column | Type | Notes |
|--------|------|-------|
| `id` | serial PK | |
| `tenant_id` | integer FK → tenants | |
| `studio_output_id` | integer FK → studio_outputs (nullable) | Source content |
| `channel` | text | "linkedin" \| "instagram" \| "newsletter" \| etc. |
| `post_url` | text | URL to the published post |
| `published_at` | timestamptz | When the post went live |
| `impressions` | integer | |
| `engagements` | integer | Total engagements |
| `clicks` | integer | Link clicks |
| `saves` | integer | Saves/bookmarks |
| `shares` | integer | Reposts/shares |
| `comments` | integer | |
| `notes` | text | Manual notes on performance |
| `created_at` | timestamptz | |

---

## Table: `mirror_events` (v2.1 Section 5.6)

Log of IG→LinkedIn mirror operations (Radicl only in Phase 0).

| Column | Type | Notes |
|--------|------|-------|
| `id` | serial PK | |
| `tenant_id` | integer FK → tenants | |
| `source_post_id` | text | IG post ID |
| `source_platform` | text | "instagram" |
| `destination_platform` | text | "linkedin" |
| `status` | text | "pending" \| "transformed" \| "published" \| "failed" \| "skipped" |
| `transformation_type` | text | "mirror_default" \| "ceo_voice" \| "custom" |
| `original_content` | text | Original IG caption |
| `transformed_content` | text | LinkedIn-ready version |
| `error_message` | text | If status=failed, the error |
| `created_at` | timestamptz | |

---

## Table: `subscriptions` (v2.1 Section 5.7)

Productization-ready billing hooks. Exists from day one even though Stripe isn't connected yet.

| Column | Type | Notes |
|--------|------|-------|
| `id` | serial PK | |
| `tenant_id` | integer FK → tenants | |
| `status` | text | "active" \| "trialing" \| "past_due" \| "cancelled" |
| `plan` | text | "founder" \| "growth" \| "enterprise" |
| `stripe_customer_id` | text | Null until Stripe connected |
| `stripe_subscription_id` | text | Null until Stripe connected |
| `current_period_start` | timestamptz | |
| `current_period_end` | timestamptz | |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | Auto-updated |
