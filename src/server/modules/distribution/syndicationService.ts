import crypto from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import type {
  AuditActor,
  DistributionPlatformId,
  SyndicationDryRunResult,
  SyndicationRuleV2,
} from "../../../shared/types";
import { db } from "../../db/client";
import { approvalGates, clips, workspaceConfig } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { mapClipRow } from "../clips/service";
import { runCompliancePreflight } from "../studio/complianceService";

const DEFAULT_SYNDICATION_RULES: SyndicationRuleV2[] = [
  {
    id: "syn_flip_ig_trial",
    name: "Flip-Direction: IG Trial Reel Winner -> Watermark-Free Outward",
    enabled: true,
    flipDirection: true,
    sourcePlatform: "Instagram Reels",
    trialReelGraduateMinHoldPct: 62,
    triggerNiche: "all",
    minQaStatus: "approved",
    stripWatermark: true,
    targetPlatforms: [
      "YouTube Shorts",
      "TikTok",
      "Instagram Carousels",
      "X/Twitter",
      "LinkedIn",
      "Threads",
    ],
    retryOnApiFail: true,
    createdAt: "2026-11-01T00:00:00.000Z",
  },
];

function saveRules(rules: SyndicationRuleV2[]): void {
  const now = new Date().toISOString();
  db.insert(workspaceConfig)
    .values({ key: "syndication_rules", valueJson: rules, updatedAt: now })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: { valueJson: rules, updatedAt: now },
    })
    .run();
}

export function listSyndicationRules(): SyndicationRuleV2[] {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "syndication_rules"))
    .get();

  if (!row || !Array.isArray(row.valueJson) || row.valueJson.length === 0) {
    saveRules(DEFAULT_SYNDICATION_RULES);
    return DEFAULT_SYNDICATION_RULES;
  }

  return (row.valueJson as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id || `syn_${crypto.randomBytes(3).toString("hex")}`),
    name: String(r.name || "Syndication Rule"),
    enabled: r.enabled !== false,
    flipDirection: r.flipDirection !== false,
    sourcePlatform:
      r.sourcePlatform === "YouTube Shorts" || r.sourcePlatform === "TikTok"
        ? r.sourcePlatform
        : "Instagram Reels",
    trialReelGraduateMinHoldPct: Number(r.trialReelGraduateMinHoldPct || 62),
    triggerNiche: (typeof r.triggerNiche === "string" ? r.triggerNiche : "all") as SyndicationRuleV2["triggerNiche"],
    minQaStatus: r.minQaStatus === "pending" ? "pending" : "approved",
    stripWatermark: r.stripWatermark !== false,
    targetPlatforms: Array.isArray(r.targetPlatforms)
      ? (r.targetPlatforms as DistributionPlatformId[])
      : Array.isArray(r.targets)
        ? (r.targets as DistributionPlatformId[])
        : ["YouTube Shorts", "TikTok"],
    retryOnApiFail: r.retryOnApiFail !== false,
    createdAt: typeof r.createdAt === "string" ? r.createdAt : new Date().toISOString(),
  }));
}

export function upsertSyndicationRule(
  input: Omit<SyndicationRuleV2, "id" | "createdAt"> & { id?: string },
  actor: AuditActor = "user",
  userId?: string
): SyndicationRuleV2 {
  const rules = listSyndicationRules();
  const id = input.id || `syn_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`;
  const existingIdx = rules.findIndex((r) => r.id === id);
  const record: SyndicationRuleV2 = {
    ...input,
    id,
    createdAt: existingIdx >= 0 ? rules[existingIdx].createdAt : new Date().toISOString(),
  };
  const next =
    existingIdx >= 0
      ? rules.map((r, i) => (i === existingIdx ? record : r))
      : [record, ...rules];
  saveRules(next);

  writeAuditLog({
    actor,
    action: "syndication_rule_saved",
    entityType: "syndication_rule",
    entityId: id,
    status: "executed",
    details: { name: record.name, flipDirection: record.flipDirection, userId: userId ?? null },
  });

  return record;
}

export function deleteSyndicationRule(ruleId: string, actor: AuditActor = "user", userId?: string): boolean {
  const rules = listSyndicationRules();
  const next = rules.filter((r) => r.id !== ruleId);
  if (next.length === rules.length) return false;
  saveRules(next);
  writeAuditLog({
    actor,
    action: "syndication_rule_deleted",
    entityType: "syndication_rule",
    entityId: ruleId,
    status: "executed",
    details: { userId: userId ?? null },
  });
  return true;
}

export function dryRunSyndicationRule(ruleId: string): SyndicationDryRunResult {
  const rule = listSyndicationRules().find((r) => r.id === ruleId);
  if (!rule) throw new Error(`Syndication rule "${ruleId}" not found.`);

  const candidates = db
    .select()
    .from(clips)
    .all()
    .map(mapClipRow)
    .filter((c) => rule.triggerNiche === "all" || c.niche === rule.triggerNiche)
    .slice(0, 8);

  const checks = candidates.map((clip) => {
    const targetPlatform = rule.targetPlatforms[0] || "YouTube Shorts";
    const { compliance } = runCompliancePreflight(clip.id, { targetPlatform });
    const hasWatermark = Boolean((clip.layout as Record<string, unknown> | null)?.watermarkHandle);
    const wmNote = rule.stripWatermark
      ? hasWatermark
        ? "Watermark auto-stripped on outward pass"
        : "Clean watermark-free master"
      : "Watermark retained";

    if (!compliance.passed) {
      return {
        clipId: clip.id,
        title: clip.title,
        status: "fail" as const,
        detail: `Compliance ${compliance.score}/100 · ${compliance.checks.find((x) => x.status === "fail")?.detail || "Needs disclosure"} · ${wmNote}`,
      };
    }
    if (rule.minQaStatus === "approved" && clip.qaStatus !== "approved") {
      return {
        clipId: clip.id,
        title: clip.title,
        status: "warn" as const,
        detail: `QA status "${clip.qaStatus}" (rule requires approved) · ${wmNote}`,
      };
    }
    return {
      clipId: clip.id,
      title: clip.title,
      status: "pass" as const,
      detail: `Ready for ${rule.flipDirection ? "IG Trial -> Outward" : "Standard"} (${rule.targetPlatforms.length} platforms) · ${wmNote}`,
    };
  });

  return {
    ruleId: rule.id,
    ruleName: rule.name,
    flipDirection: rule.flipDirection,
    passCount: checks.filter((c) => c.status === "pass").length,
    warnCount: checks.filter((c) => c.status === "warn").length,
    failCount: checks.filter((c) => c.status === "fail").length,
    checks,
  };
}

export function graduateTrialReelOutward(
  input: {
    clipId: string;
    ruleId: string;
    dryRun: boolean;
    approvedGateId?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): {
  status: "dry_run_preview" | "awaiting_approval" | "graduated_syndicated";
  clipId: string;
  ruleId: string;
  targetPlatforms: DistributionPlatformId[];
  stripWatermark: boolean;
  approvalGate?: { id: string; toolName: string; previewSummary: string; status: string };
} {
  const rule = listSyndicationRules().find((r) => r.id === input.ruleId);
  if (!rule) throw new Error(`Syndication rule "${input.ruleId}" not found.`);
  const row = db.select().from(clips).where(eq(clips.id, input.clipId)).get();
  if (!row) throw new Error(`Clip "${input.clipId}" not found.`);

  runCompliancePreflight(input.clipId, { targetPlatform: rule.targetPlatforms[0] || "YouTube Shorts" }, actor, userId);

  if (input.dryRun) {
    return {
      status: "dry_run_preview",
      clipId: input.clipId,
      ruleId: rule.id,
      targetPlatforms: rule.targetPlatforms,
      stripWatermark: rule.stripWatermark,
    };
  }

  const gateOk = input.approvedGateId
    ? Boolean(
        db
          .select()
          .from(approvalGates)
          .where(
            and(
              eq(approvalGates.id, input.approvedGateId),
              inArray(approvalGates.status, ["approved", "edited_approved"])
            )
          )
          .get()
      )
    : false;

  if (!gateOk) {
    const now = new Date().toISOString();
    const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    const previewSummary = `Graduate Trial Reel "${row.title}" & syndicate watermark-free outward to ${rule.targetPlatforms.length} platforms`;

    db.insert(approvalGates)
      .values({
        id: gateId,
        missionId: null,
        copilotThreadId: null,
        toolName: "publish_clip_live",
        toolArgsJson: { clipId: input.clipId, publishStatus: "published", ruleId: rule.id },
        previewSummary,
        estCostUsd: 0,
        status: "pending",
        resolvedAt: null,
        createdAt: now,
      })
      .run();

    writeAuditLog({
      actor,
      action: "approval_gate_created",
      entityType: "approval_gate",
      entityId: gateId,
      status: "awaiting_approval",
      details: { clipId: input.clipId, ruleId: rule.id, userId: userId ?? null },
    });

    return {
      status: "awaiting_approval",
      clipId: input.clipId,
      ruleId: rule.id,
      targetPlatforms: rule.targetPlatforms,
      stripWatermark: rule.stripWatermark,
      approvalGate: { id: gateId, toolName: "publish_clip_live", previewSummary, status: "pending" },
    };
  }

  const now = new Date().toISOString();
  db.update(clips)
    .set({
      publishStatus: "published",
      publishedAt: now,
      seoJson: {
        ...(row.seoJson || {}),
        graduatedFromTrialReel: true,
        syndicatedPlatforms: rule.targetPlatforms,
        watermarkStripped: rule.stripWatermark,
      },
      updatedAt: now,
    })
    .where(eq(clips.id, input.clipId))
    .run();

  writeAuditLog({
    actor,
    action: "trial_reel_graduated_outward",
    entityType: "clip",
    entityId: input.clipId,
    status: "executed",
    details: { ruleId: rule.id, targetPlatforms: rule.targetPlatforms, userId: userId ?? null },
  });

  return {
    status: "graduated_syndicated",
    clipId: input.clipId,
    ruleId: rule.id,
    targetPlatforms: rule.targetPlatforms,
    stripWatermark: rule.stripWatermark,
  };
}
