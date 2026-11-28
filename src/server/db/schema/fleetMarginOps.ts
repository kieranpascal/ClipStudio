import { real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const geoFleetDeployments = sqliteTable("geo_fleet_deployments", {
  id: text("id").primaryKey(),
  sourceClipId: text("source_clip_id").notNull(),
  localizedClipId: text("localized_clip_id").notNull(),
  targetLocale: text("target_locale").notNull(),
  fleetChannelId: text("fleet_channel_id").notNull(),
  localizedGoSlug: text("localized_go_slug"),
  waveCascadeId: text("wave_cascade_id"),
  status: text("status").notNull().default("queued"),
  estLocalCpmUsd: real("est_local_cpm_usd").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

export const pocketCeoApprovalTokens = sqliteTable("pocket_ceo_approval_tokens", {
  id: text("id").primaryKey(),
  tokenCode: text("token_code").notNull().unique(),
  approvalGateId: text("approval_gate_id").notNull(),
  commandText: text("command_text").notNull(),
  status: text("status").notNull().default("pending"),
  expiresAt: text("expires_at").notNull(),
  resolvedAt: text("resolved_at"),
  createdAt: text("created_at").notNull(),
});
