import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  LearningCycleReport,
  PlaybookDomain,
  PlaybookRuleRecord,
} from "../../../shared/types";
import { getBrainPolicy, saveBrainPolicy } from "../../ai/promptCompiler";
import {
  addPlaybookRule,
  listPlaybookRules,
  promotePlaybookRule,
} from "../../ai/selfMem";
import { db } from "../../db/client";
import { clips, experiments, trainingFeedback } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

const VALID_DOMAINS = new Set<PlaybookDomain>([
  "hook",
  "template",
  "voiceover",
  "caption",
  "cta_placement",
  "landing_page",
  "email_subject",
  "affiliate_offer",
  "posting_slot",
  "carousel",
]);

export function coercePlaybookDomain(raw?: string | null): PlaybookDomain {
  if (raw && VALID_DOMAINS.has(raw as PlaybookDomain)) {
    return raw as PlaybookDomain;
  }
  return "hook";
}

export async function runScheduledSelfLearnCycle(
  actor: AuditActor = "scheduler",
  userId?: string
): Promise<LearningCycleReport> {
  const cycleAt = new Date().toISOString();
  const policy = getBrainPolicy();
  const existingRules = listPlaybookRules();
  const existingTexts = new Set(existingRules.map((r) => r.ruleText.toLowerCase()));

  const feedbackRows = db
    .select()
    .from(trainingFeedback)
    .orderBy(desc(trainingFeedback.createdAt))
    .limit(20)
    .all();

  const clipRows = db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(25).all();
  const expRows = db.select().from(experiments).orderBy(desc(experiments.createdAt)).limit(10).all();

  const proposedRules: PlaybookRuleRecord[] = [];
  const autoPromotedRuleIds: string[] = [];

  for (const fb of feedbackRows) {
    if (fb.processedIntoRuleId || proposedRules.length >= 2) continue;
    if (fb.entryType !== "thumbs_up" && fb.entryType !== "thumbs_down") continue;

    const isAnti = fb.entryType === "thumbs_down";
    const candidateText = `${isAnti ? "Avoid" : "Repeat"}: ${(fb.userNote || fb.contentText).trim().slice(0, 180)}`;
    if (existingTexts.has(candidateText.toLowerCase())) continue;

    const rule = addPlaybookRule(
      {
        domain: coercePlaybookDomain(fb.domain),
        niche: fb.niche,
        ruleText: candidateText,
        isAntiPattern: isAnti,
        confidenceScore: 0.64,
        sampleSize: 2,
        status: "hypothesis",
        rationale: `Proposed by Scheduled Learning Cycle from ${fb.entryType} (${fb.id})`,
      },
      actor,
      userId ?? null
    );
    db.update(trainingFeedback)
      .set({ processedIntoRuleId: rule.id })
      .where(eq(trainingFeedback.id, fb.id))
      .run();

    existingTexts.add(candidateText.toLowerCase());
    proposedRules.push(rule);
  }

  const topOutlier = clipRows.find((c) => (c.outlierMultiplier ?? 0) >= 1.25);
  if (topOutlier && proposedRules.length < 3) {
    const candidateText = `Replicate "${topOutlier.title.slice(0, 90)}" pacing (${Math.round(topOutlier.durationSec)}s on ${topOutlier.sourcePlatform}) for ${topOutlier.niche || "core"} audience`;
    if (!existingTexts.has(candidateText.toLowerCase())) {
      const rule = addPlaybookRule(
        {
          domain: "hook",
          niche: topOutlier.niche,
          platform: topOutlier.sourcePlatform,
          ruleText: candidateText,
          isAntiPattern: false,
          confidenceScore: 0.72,
          sampleSize: Math.max(3, Math.round((topOutlier.outlierMultiplier ?? 1.25) * 3)),
          liftPct: Number((((topOutlier.outlierMultiplier ?? 1.25) - 1) * 100).toFixed(1)),
          status: "hypothesis",
          rationale: `Synthesized from ${topOutlier.outlierMultiplier?.toFixed(2)}x outlier clip (${topOutlier.id})`,
        },
        actor,
        userId ?? null
      );
      proposedRules.push(rule);
    }
  }

  if (policy.autoAdoptSafeRules) {
    for (const rule of [...existingRules, ...proposedRules]) {
      if (
        rule.status === "hypothesis" &&
        !rule.isAntiPattern &&
        rule.confidenceScore >= policy.minConfidenceForAutoAdopt &&
        rule.sampleSize >= policy.minSampleSizeForAutoAdopt
      ) {
        const promoted = promotePlaybookRule(
          rule.id,
          {
            targetStatus: "testing",
            rationale: "Auto-adopted from hypothesis -> testing by Learning Policy",
          },
          actor,
          userId ?? null
        );
        if (promoted) autoPromotedRuleIds.push(promoted.id);
      }
    }
  }

  saveBrainPolicy({ lastLearningCycleAt: cycleAt }, userId ?? null);

  const summary = `Self-Learning Cycle analyzed ${feedbackRows.length} feedback items, ${clipRows.length} clips, and ${expRows.length} experiments; proposed ${proposedRules.length} hypothesis rule(s) and auto-promoted ${autoPromotedRuleIds.length}.`;

  writeAuditLog({
    actor,
    action: "self_learn_cycle_completed",
    entityType: "playbook_rule",
    entityId: proposedRules[0]?.id ?? null,
    status: "executed",
    details: {
      proposedCount: proposedRules.length,
      autoPromotedCount: autoPromotedRuleIds.length,
      userId: userId ?? null,
    },
  });

  return {
    cycleAt,
    analyzedFeedbackCount: feedbackRows.length,
    analyzedClipsCount: clipRows.length,
    proposedRules,
    autoPromotedRuleIds,
    summary,
  };
}
