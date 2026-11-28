import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const dmTriggerVariants = sqliteTable("dm_trigger_variants", {
  id: text("id").primaryKey(),
  triggerId: text("trigger_id").notNull(),
  label: text("label").notNull(),
  dmMessageBody: text("dm_message_body").notNull(),
  ctaPath: text("cta_path"),
  exposures: integer("exposures").notNull().default(0),
  conversions: integer("conversions").notNull().default(0),
  revenueUsd: real("revenue_usd").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
});

export const watchdogProbeLogs = sqliteTable("watchdog_probe_logs", {
  id: text("id").primaryKey(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  targetUrl: text("target_url").notNull(),
  httpStatus: integer("http_status"),
  latencyMs: integer("latency_ms").notNull().default(0),
  healthVerdict: text("health_verdict").notNull(),
  autoHealed: integer("auto_healed", { mode: "boolean" }).notNull().default(false),
  checkedAt: text("checked_at").notNull(),
});

export const upsellTriggerEvents = sqliteTable("upsell_trigger_events", {
  id: text("id").primaryKey(),
  ladderId: text("ladder_id").notNull(),
  subscriberId: text("subscriber_id").notNull(),
  triggerEventType: text("trigger_event_type").notNull(),
  routedOfferId: text("routed_offer_id").notNull(),
  deliveryId: text("delivery_id"),
  status: text("status").notNull().default("queued"),
  createdAt: text("created_at").notNull(),
});
