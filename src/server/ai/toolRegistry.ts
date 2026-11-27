import crypto from "node:crypto";
import { z, type ZodType } from "zod";
import type {
  ApprovalGateRecord,
  AuditActor,
  CopilotMode,
  CopilotToolExecution,
  ToolGatePolicy,
  ToolSpecSummary,
} from "../../shared/types";
import { db } from "../db/client";
import { approvalGates } from "../db/schema";
import { writeAuditLog } from "../modules/auth/audit";
import {
  runBakeStrategyRuleIntoDefaults,
  runPaidCloudMediaGeneration,
  runPublishClipLive,
  runPushLiveFunnelOrLinkChange,
  runSendEmailBroadcast,
} from "./askToolHandlers";
import {
  runCreateLocalBackupSnapshot,
  runDashboardSummaryTool,
  runDraftCaptionsAndSeo,
  runDraftEmailCopy,
  runDraftHooksAndScripts,
  runInspectWorkspaceEntities,
  runLogTrainingFeedback,
  type ToolExecutionResult,
} from "./autoToolHandlers";

export interface ToolInvocationContext {
  actor: AuditActor;
  mode: CopilotMode;
  copilotThreadId?: string;
  missionId?: string;
  approvedGateId?: string;
  userId?: string;
}

interface ToolDefinition<TArgs extends Record<string, unknown>> {
  name: string;
  label: string;
  category: ToolSpecSummary["category"];
  description: string;
  gatePolicy: ToolGatePolicy;
  estCostUsd: number;
  inputSchema: ZodType<TArgs>;
  formatPreview: (args: TArgs) => string;
  execute: (args: TArgs, ctx: ToolInvocationContext) => Promise<ToolExecutionResult>;
}

const TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  inspect_workspace_entities: {
    name: "inspect_workspace_entities",
    label: "Inspect Workspace Entities",
    category: "research",
    description: "Inspect clips, affiliate offers, split-test experiments, or research signals in SQLite.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      entityType: z.enum(["clip", "offer", "experiment", "signal"]).optional().default("clip"),
      entityId: z.string().trim().min(1).optional(),
      limit: z.number().int().min(1).max(25).optional().default(8),
    }),
    formatPreview: (args) =>
      `Inspect up to ${args.limit ?? 8} ${args.entityType ?? "clip"} record(s)${args.entityId ? ` (${args.entityId})` : ""}.`,
    execute: (args) => runInspectWorkspaceEntities(args),
  },
  run_dashboard_summary: {
    name: "run_dashboard_summary",
    label: "Run Dashboard Summary",
    category: "system",
    description: "Aggregate real SQLite telemetry across all 5 dashboard lenses in live or forecast mode.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      mode: z.enum(["live", "forecast"]).optional().default("live"),
    }),
    formatPreview: (args) => `Aggregate ${args.mode ?? "live"} dashboard telemetry across all 5 lenses.`,
    execute: (args) => runDashboardSummaryTool(args),
  },
  draft_hooks_and_scripts: {
    name: "draft_hooks_and_scripts",
    label: "Draft Hooks & Script Beats",
    category: "studio",
    description: "Draft 3 distinct hook openings and a 3-beat short-form script outline from Playbook rules.",
    gatePolicy: "AUTO",
    estCostUsd: 0.002,
    inputSchema: z.object({
      topic: z.string().trim().min(1).max(240).optional(),
      clipId: z.string().trim().min(1).optional(),
      niche: z.string().trim().min(1).max(60).optional(),
    }),
    formatPreview: (args) => `Draft 3 hooks and 3-beat script for "${args.topic || args.clipId || "active clip"}".`,
    execute: (args) => runDraftHooksAndScripts(args),
  },
  draft_captions_and_seo: {
    name: "draft_captions_and_seo",
    label: "Draft Captions & Disclosure SEO",
    category: "studio",
    description: "Draft platform SEO captions, tags, and ASA/FTC affiliate disclosure strings.",
    gatePolicy: "AUTO",
    estCostUsd: 0.001,
    inputSchema: z.object({
      clipId: z.string().trim().min(1).optional(),
      title: z.string().trim().min(1).max(200).optional(),
      disclosureCountry: z.enum(["US", "UK", "EU"]).optional().default("US"),
    }),
    formatPreview: (args) => `Draft SEO caption & ${args.disclosureCountry ?? "US"} disclosure for "${args.title || args.clipId || "clip"}".`,
    execute: (args) => runDraftCaptionsAndSeo(args),
  },
  draft_email_copy: {
    name: "draft_email_copy",
    label: "Draft Email Sequence Copy",
    category: "monetization",
    description: "Draft a 3-step email drip with Subject A/B test variants without sending.",
    gatePolicy: "AUTO",
    estCostUsd: 0.002,
    inputSchema: z.object({
      offerId: z.string().trim().min(1).optional(),
      niche: z.string().trim().min(1).max(60).optional(),
      goal: z.string().trim().min(1).max(200).optional(),
    }),
    formatPreview: (args) => `Draft 3-step email sequence for ${args.niche || "creator"} offer.`,
    execute: (args) => runDraftEmailCopy(args),
  },
  log_training_feedback: {
    name: "log_training_feedback",
    label: "Log Training Feedback",
    category: "system",
    description: "Persist thumbs up/down or Swipe File training feedback into SQLite.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      entryType: z.enum(["thumbs_up", "thumbs_down", "swipe_file", "buying_intent_comment"]),
      contentText: z.string().trim().min(1).max(2000),
      domain: z.string().trim().min(1).max(60).optional(),
      niche: z.string().trim().min(1).max(60).optional(),
      userNote: z.string().trim().max(400).optional(),
      sourceRefId: z.string().trim().min(1).optional(),
    }),
    formatPreview: (args) => `Save ${args.entryType} feedback entry into training_feedback.`,
    execute: (args) => runLogTrainingFeedback(args),
  },
  create_local_backup_snapshot: {
    name: "create_local_backup_snapshot",
    label: "Create Backup Snapshot",
    category: "system",
    description: "Queue a local SQLite backup snapshot job in the async job queue.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      notes: z.string().trim().max(240).optional(),
    }),
    formatPreview: (args) => `Queue local SQLite backup snapshot (${args.notes || "manual trigger"}).`,
    execute: (args) => runCreateLocalBackupSnapshot(args),
  },
  publish_clip_live: {
    name: "publish_clip_live",
    label: "Publish Clip Live",
    category: "studio",
    description: "Promote a clip to published or scheduled live status.",
    gatePolicy: "ASK",
    estCostUsd: 0,
    inputSchema: z.object({
      clipId: z.string().trim().min(1).optional(),
      publishStatus: z.enum(["published", "scheduled"]).optional().default("published"),
      scheduledFor: z.string().trim().min(1).optional(),
    }),
    formatPreview: (args) =>
      `Publish clip ${args.clipId || "(latest draft)"} with status "${args.publishStatus ?? "published"}".`,
    execute: (args) => runPublishClipLive(args),
  },
  send_email_broadcast: {
    name: "send_email_broadcast",
    label: "Send Email Broadcast",
    category: "monetization",
    description: "Queue an outbound broadcast email campaign to active subscribers.",
    gatePolicy: "ASK",
    estCostUsd: 0.01,
    inputSchema: z.object({
      subject: z.string().trim().min(1).max(200),
      audienceTag: z.string().trim().min(1).max(80).optional().default("all_active"),
      sandboxMode: z.boolean().optional().default(true),
    }),
    formatPreview: (args) =>
      `Send broadcast email "${args.subject}" to ${args.audienceTag ?? "all_active"} (sandbox=${args.sandboxMode ?? true}).`,
    execute: (args) => runSendEmailBroadcast(args),
  },
  push_live_funnel_or_link_change: {
    name: "push_live_funnel_or_link_change",
    label: "Push Live Funnel or Link Change",
    category: "monetization",
    description: "Modify live /lp bridge page copy or /go cloaked link routing.",
    gatePolicy: "ASK",
    estCostUsd: 0,
    inputSchema: z.object({
      targetType: z.enum(["landing_page", "cloaked_link"]).optional().default("landing_page"),
      targetId: z.string().trim().min(1).optional(),
      headline: z.string().trim().min(1).max(200).optional(),
      ctaButtonText: z.string().trim().min(1).max(80).optional(),
      label: z.string().trim().min(1).max(120).optional(),
      active: z.boolean().optional(),
    }),
    formatPreview: (args) =>
      `Update live ${args.targetType ?? "landing_page"} ${args.targetId || "(active record)"}.`,
    execute: (args) => runPushLiveFunnelOrLinkChange(args),
  },
  run_paid_cloud_media_generation: {
    name: "run_paid_cloud_media_generation",
    label: "Run Paid Cloud Media Gen",
    category: "studio",
    description: "Trigger paid cloud video, pro image, or Lyria music generation.",
    gatePolicy: "ASK",
    estCostUsd: 0.35,
    inputSchema: z.object({
      mediaType: z.enum(["video", "image", "music"]).optional().default("video"),
      prompt: z.string().trim().min(3).max(600),
      clipId: z.string().trim().min(1).optional(),
    }),
    formatPreview: (args) =>
      `Run paid cloud ${args.mediaType ?? "video"} generation (~$0.35): "${args.prompt.slice(0, 72)}".`,
    execute: (args) => runPaidCloudMediaGeneration(args),
  },
  bake_strategy_rule_into_defaults: {
    name: "bake_strategy_rule_into_defaults",
    label: "Bake Strategy into Global Defaults",
    category: "experiments",
    description: "Promote a strategy rule into global proven_winner SelfMem Playbook defaults.",
    gatePolicy: "ASK",
    estCostUsd: 0,
    inputSchema: z.object({
      domain: z.string().trim().min(1).max(60).optional().default("hook"),
      niche: z.string().trim().min(1).max(60).optional(),
      ruleText: z.string().trim().min(4).max(400),
      rationale: z.string().trim().max(400).optional(),
      experimentId: z.string().trim().min(1).optional(),
    }),
    formatPreview: (args) =>
      `Promote "${args.ruleText}" into global ${args.domain ?? "hook"} Playbook defaults.`,
    execute: (args) => runBakeStrategyRuleIntoDefaults(args),
  },
};

export function listToolSpecs(): ToolSpecSummary[] {
  return Object.values(TOOL_DEFINITIONS).map((t) => ({
    name: t.name,
    label: t.label,
    category: t.category,
    description: t.description,
    gatePolicy: t.gatePolicy,
    estCostUsd: t.estCostUsd,
  }));
}

export function getToolDefinition(name: string): ToolDefinition<any> | null {
  return TOOL_DEFINITIONS[name] || null;
}

export async function invokeTool(
  toolName: string,
  rawArgs: Record<string, unknown>,
  ctx: ToolInvocationContext
): Promise<CopilotToolExecution> {
  const def = getToolDefinition(toolName);
  if (!def) {
    return {
      toolName,
      gatePolicy: "ASK",
      status: "failed",
      estCostUsd: 0,
      summary: `Unknown tool "${toolName}" in Tool Registry.`,
    };
  }

  const parsed = def.inputSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return {
      toolName: def.name,
      gatePolicy: def.gatePolicy,
      status: "failed",
      estCostUsd: def.estCostUsd,
      summary: parsed.error.issues[0]?.message || `Invalid arguments for ${def.name}.`,
    };
  }

  const args = parsed.data as Record<string, unknown>;
  const previewSummary = def.formatPreview(args);

  if (ctx.mode === "guide") {
    return {
      toolName: def.name,
      gatePolicy: def.gatePolicy,
      status: "preview_only",
      estCostUsd: def.estCostUsd,
      summary: `Guide preview: ${previewSummary}`,
      output: { proposedArgs: args },
    };
  }

  // Hard server-side ASK gate enforcement: autonomous calls can NEVER bypass ASK.
  if (def.gatePolicy === "ASK" && !ctx.approvedGateId) {
    const now = new Date().toISOString();
    const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;

    db.insert(approvalGates)
      .values({
        id: gateId,
        missionId: ctx.missionId ?? null,
        copilotThreadId: ctx.copilotThreadId ?? null,
        toolName: def.name,
        toolArgsJson: args,
        previewSummary,
        estCostUsd: def.estCostUsd,
        status: "pending",
        resolvedAt: null,
        createdAt: now,
      })
      .run();

    const gateRecord: ApprovalGateRecord = {
      id: gateId,
      missionId: ctx.missionId ?? null,
      copilotThreadId: ctx.copilotThreadId ?? null,
      toolName: def.name,
      toolArgs: args,
      previewSummary,
      estCostUsd: def.estCostUsd,
      status: "pending",
      resolvedAt: null,
      createdAt: now,
    };

    writeAuditLog({
      actor: ctx.actor,
      action: "approval_gate_created",
      entityType: "approval_gate",
      entityId: gateId,
      status: "awaiting_approval",
      details: {
        toolName: def.name,
        estCostUsd: def.estCostUsd,
        previewSummary,
        userId: ctx.userId ?? null,
      },
    });

    return {
      toolName: def.name,
      gatePolicy: "ASK",
      status: "awaiting_approval",
      estCostUsd: def.estCostUsd,
      summary: previewSummary,
      approvalGate: gateRecord,
    };
  }

  try {
    const result = await def.execute(args, ctx);
    writeAuditLog({
      actor: ctx.actor,
      action: "tool_executed",
      entityType: "tool",
      entityId: def.name,
      status: "executed",
      details: {
        gatePolicy: def.gatePolicy,
        approvedGateId: ctx.approvedGateId ?? null,
        estCostUsd: def.estCostUsd,
        summary: result.summary,
        userId: ctx.userId ?? null,
      },
    });

    return {
      toolName: def.name,
      gatePolicy: def.gatePolicy,
      status: "executed",
      estCostUsd: def.estCostUsd,
      summary: result.summary,
      output: result.output,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    writeAuditLog({
      actor: ctx.actor,
      action: "tool_execution_failed",
      entityType: "tool",
      entityId: def.name,
      status: "failed",
      details: { error: message, approvedGateId: ctx.approvedGateId ?? null },
    });
    return { toolName: def.name, gatePolicy: def.gatePolicy, status: "failed", estCostUsd: def.estCostUsd, summary: message };
  }
}
