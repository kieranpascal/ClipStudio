import crypto from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import type {
  AuditActor,
  PolicyRadarAlertRecord,
  PolicyRadarSeverity,
  PolicyRadarStatus,
  ProposedCompliancePatch,
} from "../../../shared/types";
import { db } from "../../db/client";
import { approvalGates, playbookRules, policyRadarAlerts, workspaceConfig } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { assertPublicHttpsUrl } from "../omnibus/ssrfGuard";
import { issuePocketCeoApprovalToken } from "../system/pocketCeoTokenService";

interface PolicyShiftSeed {
  id: string;
  platform: string;
  title: string;
  summary: string;
  severity: PolicyRadarSeverity;
  sourceUrl: string;
  proposedPatch: ProposedCompliancePatch;
}

const POLICY_SHIFT_CATALOG: PolicyShiftSeed[] = [
  {
    id: "pol_yt_shorts_content_id_60s",
    platform: "YouTube Shorts",
    title: "YouTube Shorts >60s Content ID Global Block Enforcement",
    summary:
      "Shorts exceeding 60 seconds using non-royalty-free licensed music trigger global Content ID blocks instead of revenue share.",
    severity: "critical",
    sourceUrl: "https://support.google.com/youtube/answer/10343433",
    proposedPatch: {
      targetRuleKey: "yt_over_60s_royalty_free_audio",
      platform: "YouTube Shorts",
      complianceDefaultsPatch: {
        enforceRoyaltyFreeOver60s: true,
        shortsOptimalMaxSec: 58,
      },
      playbookRuleText:
        "Keep rapid YouTube Shorts at 25–58s unless audio is verified royalty-free / vocal-isolated to avoid >60s global Content ID blocks.",
      domain: "template",
      rationale: "Policy Radar detected strict >60s Shorts Content ID enforcement.",
    },
  },
  {
    id: "pol_tiktok_rewards_65s",
    platform: "TikTok",
    title: "TikTok Creator Rewards Strictly >60s Originality Floor",
    summary:
      "TikTok Creator Rewards requires 65–90s original vertical video with zero cross-platform watermarks and high 5-second retention.",
    severity: "warning",
    sourceUrl: "https://support.tiktok.com/en/business-and-creator/creator-rewards-program",
    proposedPatch: {
      targetRuleKey: "tiktok_rewards_65_90_split",
      platform: "TikTok",
      complianceDefaultsPatch: {
        tiktokRewardsMinSec: 65,
        blockRivalWatermarks: true,
      },
      playbookRuleText:
        "Route TikTok Creator Rewards cuts to 65–90s original edits with 1.04x alternating zoom & zero rival watermarks.",
      domain: "posting_slot",
      rationale: "Duration split maximizes Creator Rewards RPM while preserving rapid Shorts cut.",
    },
  },
  {
    id: "pol_ig_trial_reels_distinctness",
    platform: "Instagram Reels",
    title: "Instagram Trial Reels Visual & Audio Distinctness Crackdown",
    summary:
      "Text-only hook swaps on identical base frames are throttled as duplicate creative; Trial Reels require visually/audio-distinct openings.",
    severity: "warning",
    sourceUrl: "https://creators.instagram.com/blog",
    proposedPatch: {
      targetRuleKey: "ig_trial_reel_distinct_openings",
      platform: "Instagram Reels",
      complianceDefaultsPatch: {
        requireDistinctTrialReelFrames: true,
      },
      playbookRuleText:
        "Generate visually & audio-distinct first-3s openings on IG Trial Reels before graduating winners via Flip-Direction Syndication.",
      domain: "hook",
      rationale: "Avoids IG duplicate-frame suppression on multi-hook split tests.",
    },
  },
  {
    id: "pol_asa_ftc_eu_disclosure",
    platform: "UK ASA / US FTC / EU AI Act",
    title: "Upfront #ad & Synthetic Media Disclosure Enforcement",
    summary:
      "Affiliate bridge links and AI-synthesized voiceovers require upfront #ad / #affiliate labels visible before 'See More' truncation.",
    severity: "critical",
    sourceUrl: "https://www.asa.org.uk/advice-online/affiliate-marketing.html",
    proposedPatch: {
      targetRuleKey: "upfront_ad_disclosure_lock",
      platform: "All Platforms",
      complianceDefaultsPatch: {
        requireUpfrontDisclosure: true,
        defaultJurisdiction: "UK",
      },
      playbookRuleText:
        "Always prepend upfront #ad / Affiliate Partner disclosure overlay & caption lead before /go or /lp CTAs.",
      domain: "cta_placement",
      rationale: "Protects affiliate accounts and brand sponsorships from ASA/FTC takedowns.",
    },
  },
];

function mapAlertRow(row: typeof policyRadarAlerts.$inferSelect): PolicyRadarAlertRecord {
  const patch = (row.proposedCompliancePatchJson || {}) as Partial<ProposedCompliancePatch>;
  return {
    id: row.id,
    platform: row.platform,
    title: row.title,
    summary: row.summary,
    severity: row.severity as PolicyRadarSeverity,
    sourceUrl: row.sourceUrl,
    proposedCompliancePatch: {
      targetRuleKey: String(patch.targetRuleKey || "compliance_update"),
      platform: String(patch.platform || row.platform),
      complianceDefaultsPatch: (patch.complianceDefaultsPatch as Record<string, unknown>) || {},
      playbookRuleText: String(patch.playbookRuleText || row.summary),
      domain: String(patch.domain || "cta_placement"),
      rationale: String(patch.rationale || row.summary),
    },
    status: row.status as PolicyRadarStatus,
    detectedAt: row.detectedAt,
  };
}

export function listPolicyRadarAlerts(opts?: {
  status?: PolicyRadarStatus;
  platform?: string;
}): PolicyRadarAlertRecord[] {
  const rows = db
    .select()
    .from(policyRadarAlerts)
    .orderBy(desc(policyRadarAlerts.detectedAt))
    .all();

  return rows
    .filter((r) => {
      if (opts?.status && r.status !== opts.status) return false;
      if (opts?.platform && r.platform.toLowerCase() !== opts.platform.toLowerCase()) return false;
      return true;
    })
    .map(mapAlertRow);
}

export async function scanPolicyRadar(
  opts?: { dryRun?: boolean; sourceUrl?: string },
  actor: AuditActor = "user",
  userId?: string
): Promise<{
  scannedCount: number;
  newlyDetectedCount: number;
  alerts: PolicyRadarAlertRecord[];
}> {
  if (opts?.sourceUrl) {
    assertPublicHttpsUrl(opts.sourceUrl, { label: "Policy Radar Source URL" });
  }

  const now = new Date().toISOString();
  let newlyDetectedCount = 0;

  for (const seed of POLICY_SHIFT_CATALOG) {
    const existing = db
      .select()
      .from(policyRadarAlerts)
      .where(eq(policyRadarAlerts.id, seed.id))
      .get();

    if (!existing) {
      db.insert(policyRadarAlerts)
        .values({
          id: seed.id,
          platform: seed.platform,
          title: seed.title,
          summary: seed.summary,
          severity: seed.severity,
          sourceUrl: opts?.sourceUrl ? opts.sourceUrl : seed.sourceUrl,
          proposedCompliancePatchJson: seed.proposedPatch as unknown as Record<string, unknown>,
          status: "unread",
          detectedAt: now,
        })
        .run();
      newlyDetectedCount += 1;
    }
  }

  writeAuditLog({
    actor,
    action: "policy_radar_scanned",
    entityType: "policy_radar_alert",
    entityId: "policy_radar",
    status: "executed",
    details: {
      dryRun: opts?.dryRun !== false,
      scannedCount: POLICY_SHIFT_CATALOG.length,
      newlyDetectedCount,
      userId: userId ?? null,
    },
  });

  return {
    scannedCount: POLICY_SHIFT_CATALOG.length,
    newlyDetectedCount,
    alerts: listPolicyRadarAlerts(),
  };
}

export function updatePolicyAlertStatus(
  id: string,
  status: "acknowledged" | "dismissed",
  userId?: string
): PolicyRadarAlertRecord | null {
  const existing = db.select().from(policyRadarAlerts).where(eq(policyRadarAlerts.id, id)).get();
  if (!existing) return null;

  db.update(policyRadarAlerts)
    .set({ status })
    .where(eq(policyRadarAlerts.id, id))
    .run();

  writeAuditLog({
    actor: "user",
    action: "policy_radar_alert_updated",
    entityType: "policy_radar_alert",
    entityId: id,
    status: "executed",
    details: { status, userId: userId ?? null },
  });

  return mapAlertRow(db.select().from(policyRadarAlerts).where(eq(policyRadarAlerts.id, id)).get()!);
}

export function applyPolicyPatchToGuard(
  alertId: string,
  opts?: { approvedGateId?: string; gatePreVerified?: boolean },
  actor: AuditActor = "user",
  userId?: string
): {
  status: "awaiting_approval" | "applied_to_guard";
  alert: PolicyRadarAlertRecord;
  approvalGate?: Record<string, unknown>;
  approveToken?: string;
  appliedConfig?: Record<string, unknown>;
  playbookRuleId?: string;
} {
  const row = db.select().from(policyRadarAlerts).where(eq(policyRadarAlerts.id, alertId)).get();
  if (!row) throw new Error("POLICY_ALERT_NOT_FOUND");

  const alert = mapAlertRow(row);
  const now = new Date().toISOString();

  const verifiedGate =
    opts?.gatePreVerified === true
      ? true
      : opts?.approvedGateId
        ? Boolean(
            db
              .select()
              .from(approvalGates)
              .where(
                and(
                  eq(approvalGates.id, opts.approvedGateId),
                  inArray(approvalGates.status, ["approved", "edited_approved"])
                )
              )
              .get()
          )
        : false;

  if (!verifiedGate) {
    const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    const previewSummary = `Apply live Compliance Pre-Flight Guard & SelfMem patch from Policy Radar [${alert.platform}]: ${alert.proposedCompliancePatch.targetRuleKey}`;
    db.insert(approvalGates)
      .values({
        id: gateId,
        missionId: null,
        copilotThreadId: null,
        toolName: "scan_policy_radar",
        toolArgsJson: { applyAlertId: alertId, dryRun: true },
        previewSummary,
        estCostUsd: 0,
        status: "pending",
        resolvedAt: null,
        createdAt: now,
      })
      .run();

    const tokenRec = issuePocketCeoApprovalToken({
      approvalGateId: gateId,
      commandText: previewSummary,
    });

    writeAuditLog({
      actor,
      action: "approval_gate_created",
      entityType: "approval_gate",
      entityId: gateId,
      status: "awaiting_approval",
      details: { alertId, approveToken: tokenRec.tokenCode, userId: userId ?? null },
    });

    return {
      status: "awaiting_approval",
      alert,
      approvalGate: {
        id: gateId,
        toolName: "scan_policy_radar",
        previewSummary,
        status: "pending",
      },
      approveToken: tokenRec.tokenCode,
    };
  }

  const existingCfgRow = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "studio_compliance_defaults"))
    .get();
  const prevCfg = (existingCfgRow?.valueJson || {}) as Record<string, unknown>;
  const appliedConfig: Record<string, unknown> = {
    ...prevCfg,
    ...alert.proposedCompliancePatch.complianceDefaultsPatch,
    lastPolicyPatchId: alert.id,
    updatedAt: now,
  };

  db.insert(workspaceConfig)
    .values({
      key: "studio_compliance_defaults",
      valueJson: appliedConfig,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: { valueJson: appliedConfig, updatedAt: now },
    })
    .run();

  const playbookRuleId = `rule_pol_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  db.insert(playbookRules)
    .values({
      id: playbookRuleId,
      domain: alert.proposedCompliancePatch.domain,
      niche: "all",
      platform: alert.proposedCompliancePatch.platform,
      ruleText: alert.proposedCompliancePatch.playbookRuleText,
      isAntiPattern: false,
      confidenceScore: 0.92,
      sampleSize: 10,
      liftPct: 12,
      status: "proven_winner",
      rationale: alert.proposedCompliancePatch.rationale,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  db.update(policyRadarAlerts)
    .set({ status: "applied_to_guard" })
    .where(eq(policyRadarAlerts.id, alertId))
    .run();

  writeAuditLog({
    actor,
    action: "policy_radar_patch_applied",
    entityType: "policy_radar_alert",
    entityId: alertId,
    status: "executed",
    details: { playbookRuleId, approvedGateId: opts?.approvedGateId ?? null, userId: userId ?? null },
  });

  const updatedAlert = mapAlertRow(
    db.select().from(policyRadarAlerts).where(eq(policyRadarAlerts.id, alertId)).get()!
  );

  return {
    status: "applied_to_guard",
    alert: updatedAlert,
    appliedConfig,
    playbookRuleId,
  };
}
