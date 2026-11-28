import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export interface UgcSlotJson {
  id: string;
  label: string;
  text: string;
  angle?: string;
}

export const ugcCreativePacks = sqliteTable("ugc_creative_packs", {
  id: text("id").primaryKey(),
  clipId: text("clip_id"),
  brandName: text("brand_name").notNull(),
  targetPlatform: text("target_platform").notNull().default("TikTok"),
  reviewToken: text("review_token").notNull().unique(),
  hooksJson: text("hooks_json", { mode: "json" }).$type<UgcSlotJson[]>(),
  bodiesJson: text("bodies_json", { mode: "json" }).$type<UgcSlotJson[]>(),
  ctasJson: text("ctas_json", { mode: "json" }).$type<UgcSlotJson[]>(),
  usageRightsDays: integer("usage_rights_days").notNull().default(90),
  whitelistingFeeUsd: real("whitelisting_fee_usd").notNull().default(350),
  buyoutTotalUsd: real("buyout_total_usd").notNull().default(1500),
  expiresAt: text("expires_at").notNull(),
  clientStatus: text("client_status").notNull().default("pending_review"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const academyGuideProgress = sqliteTable("academy_guide_progress", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  featureId: text("feature_id").notNull(),
  completedStepsJson: text("completed_steps_json", { mode: "json" }).$type<number[]>(),
  status: text("status").notNull().default("not_started"),
  lastVisitedAt: text("last_visited_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const pitchDeckCustomSlides = sqliteTable("pitch_deck_custom_slides", {
  id: text("id").primaryKey(),
  slideKey: text("slide_key").notNull().unique(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull(),
  category: text("category").notNull(),
  bodyMarkdown: text("body_markdown").notNull(),
  visualKey: text("visual_key").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  updatedAt: text("updated_at").notNull(),
});
