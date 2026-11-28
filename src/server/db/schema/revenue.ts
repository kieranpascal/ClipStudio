import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const daemonRuns = sqliteTable("daemon_runs", {
  id: text("id").primaryKey(),
  triggerSource: text("trigger_source").notNull().default("manual"),
  status: text("status").notNull().default("completed"),
  selectedPlayJson: text("selected_play_json", { mode: "json" }).$type<Record<string, unknown>>(),
  createdEntitiesJson: text("created_entities_json", { mode: "json" }).$type<Record<string, unknown>>(),
  personaScore: real("persona_score"),
  complianceScore: real("compliance_score"),
  estCloudCostUsd: real("est_cloud_cost_usd").notNull().default(0),
  summary: text("summary").notNull(),
  createdAt: text("created_at").notNull(),
});

export const dmTriggers = sqliteTable("dm_triggers", {
  id: text("id").primaryKey(),
  keyword: text("keyword").notNull(),
  matchMode: text("match_mode").notNull().default("contains"),
  clipId: text("clip_id"),
  linkedLandingPageId: text("linked_landing_page_id"),
  linkedOfferId: text("linked_offer_id"),
  dmOpeningMessage: text("dm_opening_message").notNull(),
  dmFollowupMessage: text("dm_followup_message"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  triggerCount: integer("trigger_count").notNull().default(0),
  conversionCount: integer("conversion_count").notNull().default(0),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const leadMagnets = sqliteTable("lead_magnets", {
  id: text("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  format: text("format").notNull().default("cheat_sheet"),
  niche: text("niche"),
  linkedOfferId: text("linked_offer_id"),
  linkedClipId: text("linked_clip_id"),
  summary: text("summary").notNull(),
  sectionsJson: text("sections_json", { mode: "json" }).$type<Array<{ heading: string; bullets: string[] }>>(),
  ctaHeadline: text("cta_headline").notNull(),
  ctaUrl: text("cta_url"),
  disclosureText: text("disclosure_text").notNull(),
  viewsCount: integer("views_count").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const ugcPacks = sqliteTable("ugc_packs", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  brandName: text("brand_name").notNull(),
  niche: text("niche"),
  productName: text("product_name").notNull(),
  linkedOfferId: text("linked_offer_id"),
  hooksJson: text("hooks_json", { mode: "json" }).$type<Array<Record<string, unknown>>>(),
  bodiesJson: text("bodies_json", { mode: "json" }).$type<Array<Record<string, unknown>>>(),
  ctasJson: text("ctas_json", { mode: "json" }).$type<Array<Record<string, unknown>>>(),
  baseRateUsd: real("base_rate_usd").notNull().default(750),
  usageRightsPct: real("usage_rights_pct").notNull().default(35),
  exclusivityPct: real("exclusivity_pct").notNull().default(50),
  buyoutUsd: real("buyout_usd").notNull().default(1388),
  usageRightsExpiresAt: text("usage_rights_expires_at").notNull(),
  status: text("status").notNull().default("shared"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});
