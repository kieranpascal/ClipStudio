import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const rivalMonetizationProfiles = sqliteTable("rival_monetization_profiles", {
  id: text("id").primaryKey(),
  signalId: text("signal_id"),
  competitorHandle: text("competitor_handle").notNull(),
  platform: text("platform").notNull(),
  monetizationChannelsJson: text("monetization_channels_json", { mode: "json" }).$type<string[]>(),
  detectedDmKeywordsJson: text("detected_dm_keywords_json", { mode: "json" }).$type<string[]>(),
  sponsorBrandsJson: text("sponsor_brands_json", { mode: "json" }).$type<string[]>(),
  estRevenueModel: text("est_revenue_model").notNull(),
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
});

export const studioTelemetryScans = sqliteTable("studio_telemetry_scans", {
  id: text("id").primaryKey(),
  clipId: text("clip_id").notNull(),
  assetId: text("asset_id"),
  silenceZonesJson: text("silence_zones_json", { mode: "json" }).$type<
    Array<{ startSec: number; endSec: number; durationSec: number }>
  >(),
  sceneCutTimestampsJson: text("scene_cut_timestamps_json", { mode: "json" }).$type<number[]>(),
  deadZoneCutListJson: text("dead_zone_cut_list_json", { mode: "json" }).$type<
    Array<{
      id: string;
      kind: "dead_air" | "flat_audio" | "static_visual";
      startSec: number;
      endSec: number;
      durationSec: number;
      severity: "amber" | "crimson";
      recommendation: string;
    }>
  >(),
  firstFrameContrastScore: real("first_frame_contrast_score").notNull().default(0),
  firstFrameLegibilityVerdict: text("first_frame_legibility_verdict").notNull(),
  pacingScore: integer("pacing_score").notNull().default(0),
  scannedAt: text("scanned_at").notNull(),
});
