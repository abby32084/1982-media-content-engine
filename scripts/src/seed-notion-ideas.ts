/**
 * Seed helper: insert sample ideas for testing the idea backlog
 *
 * Usage:
 *   pnpm --filter @workspace/scripts run seed-notion-ideas [tenantId]
 *
 * Creates a spread of ideas across statuses/intents to fill the backlog view.
 * Safe to run multiple times — checks for duplicates by title prefix.
 */

import { eq, like } from "drizzle-orm";
import { db, ideasTable, tenantsTable } from "@workspace/db";

const tenantId = parseInt(process.argv[2] ?? "1", 10);

const SEED_IDEAS = [
  {
    title: "The cost of not building in public",
    rawCapture: "Founders who ship quietly miss out on early adopters, feedback loops, and brand compound interest. Building in public is not optional.",
    intent: "thought_leadership",
    status: "raw",
    sourceType: "manual",
    audienceLane: "Founders",
    priority: 8,
  },
  {
    title: "How I went from 0 to 1000 newsletter subs",
    rawCapture: "Break down the exact tactics: content cadence, CTA placement, LinkedIn cross-posting, landing page copy.",
    intent: "personal_brand",
    status: "developing",
    sourceType: "claude",
    audienceLane: "Marketers",
    priority: 9,
  },
  {
    title: "Radicl winter sale announcement",
    rawCapture: "Seasonal promotional post for the Radicl collection. Focus on sustainability angle.",
    intent: "radicl_promotional",
    status: "ready",
    sourceType: "manual",
    priority: 7,
  },
  {
    title: "5 things I wish I knew before starting a brand",
    rawCapture: "Listicle format. Lessons: product-market fit signals, supplier relationships, capital timing, brand naming, patience.",
    intent: "educational",
    status: "raw",
    sourceType: "conversation",
    audienceLane: "Founders",
    priority: 6,
  },
  {
    title: "Why most sustainable brands fail at storytelling",
    rawCapture: "They lead with features (eco-friendly materials, certifications) instead of transformation (who you become when you wear this).",
    intent: "thought_leadership",
    status: "developing",
    sourceType: "claude",
    audienceLane: "Founders",
    priority: 9,
  },
  {
    title: "My weekly content creation workflow",
    rawCapture: "Monday: idea capture from Notion brain. Tue-Thu: studio run. Friday: review + schedule. Weekend: engage on posts.",
    intent: "personal_brand",
    status: "in_studio",
    sourceType: "manual",
    priority: 5,
  },
  {
    title: "Radicl x [influencer] collaboration post",
    rawCapture: "Announcement format. Reach: ~50k followers. Align with brand values of authenticity + outdoor lifestyle.",
    intent: "radicl_promotional",
    status: "published",
    sourceType: "manual",
    priority: 8,
  },
  {
    title: "The difference between content marketing and content ops",
    rawCapture: "Most founders do ad-hoc content marketing. Content ops is systemized: idea → studio → approval → publish → measure. This is what we're building.",
    intent: "educational",
    status: "raw",
    sourceType: "research",
    audienceLane: "Founders",
    priority: 7,
  },
  {
    title: "LinkedIn carousel: founder's toolkit 2025",
    rawCapture: "Notion, Linear, Cursor, Claude, Replit. 5 tools I use daily. Format: one tool per slide with use case + rating.",
    intent: "personal_brand",
    status: "developing",
    sourceType: "conversation",
    audienceLane: "Founders",
    priority: 6,
  },
  {
    title: "Radicl product drop: Spring collection preview",
    rawCapture: "Teaser content. Reveal 3 pieces across LinkedIn + newsletter. Countdown mechanic.",
    intent: "radicl_promotional",
    status: "raw",
    sourceType: "manual",
    priority: 9,
  },
];

async function run() {
  console.log(`\n=== Seed Notion Ideas — Tenant ${tenantId} ===\n`);

  const [tenant] = await db.select().from(tenantsTable).where(eq(tenantsTable.id, tenantId));
  if (!tenant) {
    console.error(`❌ Tenant ${tenantId} not found.`);
    process.exit(1);
  }
  console.log(`Tenant: ${tenant.displayName}\n`);

  let created = 0;
  let skipped = 0;

  for (const idea of SEED_IDEAS) {
    // Check if already seeded (by title exact match)
    const existing = await db
      .select({ id: ideasTable.id })
      .from(ideasTable)
      .where(eq(ideasTable.title, idea.title));

    if (existing.length > 0) {
      console.log(`  ⏭  Skip (exists): "${idea.title}"`);
      skipped++;
      continue;
    }

    const [row] = await db.insert(ideasTable).values({
      tenantId,
      ...idea,
    }).returning();

    console.log(`  ✅ Created #${row.id}: "${idea.title}" [${idea.status}]`);
    created++;
  }

  console.log(`\nDone: ${created} created, ${skipped} skipped.\n`);
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  });
