import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const distributionProviders = sqliteTable("distribution_providers", {
  id: text("id").primaryKey(),
  providerType: text("provider_type").notNull(),
  label: text("label").notNull(),
  baseUrl: text("base_url").notNull(),
  secretKeyRef: text("secret_key_ref"),
  connectedChannelsJson: text("connected_channels_json", { mode: "json" }).$type<string[]>(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  lastHealthCheckAt: text("last_health_check_at"),
  lastStatus: text("last_status").notNull().default("unverified"),
  createdAt: text("created_at").notNull(),
});

export const ingestionSources = sqliteTable("ingestion_sources", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  connectorType: text("connector_type").notNull(),
  urlOrQuery: text("url_or_query").notNull(),
  category: text("category").notNull().default("creator-economy"),
  niche: text("niche").notNull().default("tech-ai"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  signalsIngestedCount: integer("signals_ingested_count").notNull().default(0),
  clipsSpawnedCount: integer("clips_spawned_count").notNull().default(0),
  attributedRevenueUsd: real("attributed_revenue_usd").notNull().default(0),
  roiScore: real("roi_score").notNull().default(0),
  lastFetchedAt: text("last_fetched_at"),
  lastError: text("last_error"),
  createdAt: text("created_at").notNull(),
});

export const narrativeClusters = sqliteTable("narrative_clusters", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  normalizedTopicKey: text("normalized_topic_key").notNull().unique(),
  sourceCount: integer("source_count").notNull().default(1),
  platformsJson: text("platforms_json", { mode: "json" }).$type<string[]>(),
  signalIdsJson: text("signal_ids_json", { mode: "json" }).$type<string[]>(),
  velocityScore: real("velocity_score").notNull().default(0),
  convergenceBadge: text("convergence_badge").notNull().default("single_source"),
  firstSeenAt: text("first_seen_at").notNull(),
  lastSeenAt: text("last_seen_at").notNull(),
});

export const policyRadarAlerts = sqliteTable("policy_radar_alerts", {
  id: text("id").primaryKey(),
  platform: text("platform").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  severity: text("severity").notNull().default("info"),
  sourceUrl: text("source_url").notNull(),
  proposedCompliancePatchJson: text("proposed_compliance_patch_json", {
    mode: "json",
  }).$type<Record<string, unknown>>(),
  status: text("status").notNull().default("unread"),
  detectedAt: text("detected_at").notNull(),
});

export const intelligenceBriefings = sqliteTable("intelligence_briefings", {
  id: text("id").primaryKey(),
  cadence: text("cadence").notNull().default("daily"),
  title: text("title").notNull(),
  markdownContent: text("markdown_content").notNull(),
  exportPath: text("export_path").notNull(),
  audioAssetId: text("audio_asset_id"),
  highlightsJson: text("highlights_json", { mode: "json" }).$type<Record<string, unknown>>(),
  createdAt: text("created_at").notNull(),
});
