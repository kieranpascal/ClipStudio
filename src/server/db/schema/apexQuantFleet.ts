import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export interface WaveCascadeWaveRowJson {
  waveIndex: number;
  label: string;
  platform: string;
  uniquenessProfile: string | null;
  recommendedSlotLabel: string;
  status: "pending" | "prepared" | "dispatched" | "halted";
  dispatchedAt: string | null;
}

export const offerLadders = sqliteTable("offer_ladders", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  primaryOfferId: text("primary_offer_id").notNull(),
  downsellOfferId: text("downsell_offer_id").notNull(),
  upsellOfferId: text("upsell_offer_id"),
  linkedSequenceId: text("linked_sequence_id"),
  noClickPivotDays: integer("no_click_pivot_days").notNull().default(4),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  pivotsTriggeredCount: integer("pivots_triggered_count").notNull().default(0),
  recoveredRevenueUsd: real("recovered_revenue_usd").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

export const contextualBanditSlices = sqliteTable("contextual_bandit_slices", {
  id: text("id").primaryKey(),
  experimentId: text("experiment_id").notNull(),
  armId: text("arm_id").notNull(),
  contextKey: text("context_key").notNull(),
  platform: text("platform").notNull(),
  geoCountry: text("geo_country").notNull(),
  deviceType: text("device_type").notNull(),
  exposures: integer("exposures").notNull().default(0),
  conversions: integer("conversions").notNull().default(0),
  revenueUsd: real("revenue_usd").notNull().default(0),
  updatedAt: text("updated_at").notNull(),
});

export const waveCascades = sqliteTable("wave_cascades", {
  id: text("id").primaryKey(),
  clipId: text("clip_id").notNull(),
  status: text("status").notNull().default("draft"),
  trialPlatform: text("trial_platform").notNull().default("Instagram Reels"),
  evaluationHours: integer("evaluation_hours").notNull().default(4),
  velocityThresholdScore: real("velocity_threshold_score").notNull().default(60),
  currentWaveIndex: integer("current_wave_index").notNull().default(0),
  wavesJson: text("waves_json", { mode: "json" }).$type<WaveCascadeWaveRowJson[]>(),
  uniquenessMutatorEnabled: integer("uniqueness_mutator_enabled", { mode: "boolean" })
    .notNull()
    .default(true),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const channelHealthSnapshots = sqliteTable("channel_health_snapshots", {
  id: text("id").primaryKey(),
  channelId: text("channel_id").notNull(),
  platform: text("platform").notNull(),
  rollingAvgViews: real("rolling_avg_views").notNull().default(0),
  latestClipViews: real("latest_clip_views").notNull().default(0),
  floorDropPct: real("floor_drop_pct").notNull().default(0),
  status: text("status").notNull().default("healthy"),
  autoThrottleFactor: real("auto_throttle_factor").notNull().default(1.0),
  recommendedAction: text("recommended_action").notNull(),
  checkedAt: text("checked_at").notNull(),
});
