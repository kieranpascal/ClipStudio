import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const experiments = sqliteTable("experiments", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  stage: text("stage").notNull(),
  scope: text("scope"),
  strategy: text("strategy").notNull().default("thompson_bandit"),
  niche: text("niche"),
  targetEntityType: text("target_entity_type"),
  targetEntityId: text("target_entity_id"),
  minSampleSize: integer("min_sample_size").notNull().default(30),
  minExplorationFloor: real("min_exploration_floor").notNull().default(5.0),
  status: text("status").notNull().default("running"),
  winnerArmId: text("winner_arm_id"),
  confidencePct: real("confidence_pct"),
  promotedRuleId: text("promoted_rule_id"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at"),
});

export const experimentArms = sqliteTable("experiment_arms", {
  id: text("id").primaryKey(),
  experimentId: text("experiment_id")
    .notNull()
    .references(() => experiments.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  payloadJson: text("payload_json", { mode: "json" }).$type<Record<string, unknown>>(),
  alpha: real("alpha").notNull().default(1.0),
  beta: real("beta").notNull().default(1.0),
  trafficWeightPct: real("traffic_weight_pct").notNull().default(50),
  impressions: integer("impressions").notNull().default(0),
  conversions: integer("conversions").notNull().default(0),
  revenueUsd: real("revenue_usd").notNull().default(0),
  retentionPct: real("retention_pct").notNull().default(0),
});

export const attributionEvents = sqliteTable("attribution_events", {
  id: text("id").primaryKey(),
  eventType: text("event_type").notNull(),
  clipId: text("clip_id"),
  offerId: text("offer_id"),
  linkId: text("link_id"),
  lpId: text("lp_id"),
  experimentId: text("experiment_id"),
  armId: text("arm_id"),
  subscriberId: text("subscriber_id"),
  platform: text("platform"),
  subIdRaw: text("sub_id_raw"),
  amountUsd: real("amount_usd").notNull().default(0),
  isRecurring: integer("is_recurring", { mode: "boolean" }).notNull().default(false),
  isSimulated: integer("is_simulated", { mode: "boolean" }).notNull().default(false),
  metadataJson: text("metadata_json", { mode: "json" }).$type<Record<string, unknown>>(),
  occurredAt: text("occurred_at").notNull(),
});

export const playbookRules = sqliteTable("playbook_rules", {
  id: text("id").primaryKey(),
  domain: text("domain").notNull(),
  niche: text("niche"),
  platform: text("platform"),
  ruleText: text("rule_text").notNull(),
  isAntiPattern: integer("is_anti_pattern", { mode: "boolean" }).notNull().default(false),
  confidenceScore: real("confidence_score").notNull().default(0.6),
  sampleSize: integer("sample_size").notNull().default(1),
  liftPct: real("lift_pct").notNull().default(0),
  status: text("status").notNull().default("hypothesis"),
  rationale: text("rationale"),
  supersedesId: text("supersedes_id"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const trainingFeedback = sqliteTable("training_feedback", {
  id: text("id").primaryKey(),
  entryType: text("entry_type").notNull(),
  domain: text("domain"),
  niche: text("niche"),
  sourceRefId: text("source_ref_id"),
  contentText: text("content_text").notNull(),
  userNote: text("user_note"),
  draftReply: text("draft_reply"),
  processedIntoRuleId: text("processed_into_rule_id"),
  createdAt: text("created_at").notNull(),
});

export const missions = sqliteTable("missions", {
  id: text("id").primaryKey(),
  prompt: text("prompt").notNull(),
  nicheFocus: text("niche_focus"),
  autonomyMode: text("autonomy_mode").notNull().default("approval-gates"),
  scheduleCadence: text("schedule_cadence"),
  status: text("status").notNull().default("active"),
  currentStageIndex: integer("current_stage_index").notNull().default(0),
  ideasJson: text("ideas_json", { mode: "json" }).$type<unknown[]>(),
  selectedIdeaId: text("selected_idea_id"),
  activeClipId: text("active_clip_id"),
  stagesJson: text("stages_json", { mode: "json" }).$type<unknown[]>(),
  learnedUpdatesJson: text("learned_updates_json", { mode: "json" }).$type<string[]>(),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const approvalGates = sqliteTable("approval_gates", {
  id: text("id").primaryKey(),
  missionId: text("mission_id").references(() => missions.id, { onDelete: "set null" }),
  copilotThreadId: text("copilot_thread_id"),
  toolName: text("tool_name").notNull(),
  toolArgsJson: text("tool_args_json", { mode: "json" }).$type<Record<string, unknown>>(),
  previewSummary: text("preview_summary").notNull(),
  estCostUsd: real("est_cost_usd").notNull().default(0),
  status: text("status").notNull().default("pending"),
  resolvedAt: text("resolved_at"),
  createdAt: text("created_at").notNull(),
});

export const jobs = sqliteTable("jobs", {
  id: text("id").primaryKey(),
  jobType: text("job_type").notNull(),
  payloadJson: text("payload_json", { mode: "json" }).$type<Record<string, unknown>>(),
  status: text("status").notNull().default("queued"),
  attempts: integer("attempts").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(3),
  runAfter: text("run_after").notNull(),
  resultJson: text("result_json", { mode: "json" }).$type<Record<string, unknown>>(),
  errorMessage: text("error_message"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const backupsManifest = sqliteTable("backups_manifest", {
  id: text("id").primaryKey(),
  backupType: text("backup_type").notNull(),
  filePath: text("file_path").notNull(),
  sizeBytes: integer("size_bytes").notNull().default(0),
  sha256: text("sha256"),
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
});
