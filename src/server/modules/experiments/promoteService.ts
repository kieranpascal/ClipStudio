import { eq } from "drizzle-orm";
import type {
  AuditActor,
  ExperimentWithMetrics,
  PlaybookDomain,
  PlaybookRuleRecord,
} from "../../../shared/types";
import { addPlaybookRule } from "../../ai/selfMem";
import { db } from "../../db/client";
import { experimentArms, experiments } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { getExperimentById } from "./service";

const STAGE_TO_PLAYBOOK_DOMAIN: Record<string, PlaybookDomain> = {
  hook: "hook",
  trial_reel: "hook",
  cta_placement: "cta_placement",
  landing_page: "landing_page",
  cloaked_link: "affiliate_offer",
  email_subject: "email_subject",
};

export function promoteExperimentWinnerToSelfMem(
  id: string,
  input: {
    armId?: string;
    ruleText?: string;
    rationale?: string;
    retireLosingPatterns?: boolean;
    platform?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): {
  experiment: ExperimentWithMetrics;
  winnerArmId: string;
  ruleId: string;
  ruleText: string;
  promotedRule: PlaybookRuleRecord;
  retiredAntiPatterns: PlaybookRuleRecord[];
} | null {
  const evaluated = getExperimentById(id);
  if (!evaluated) return null;

  const winner =
    (input.armId ? evaluated.arms.find((a) => a.id === input.armId) : undefined) ||
    evaluated.arms.find((a) => a.id === evaluated.leadingArmId) ||
    [...evaluated.arms].sort((a, b) => b.winProbabilityPct - a.winProbabilityPct)[0];
  if (!winner) throw new Error("NO_ARMS_AVAILABLE");

  const domain: PlaybookDomain = STAGE_TO_PLAYBOOK_DOMAIN[evaluated.stage] || "hook";
  const ruleText =
    input.ruleText ||
    `[${evaluated.scope}] Winning variant "${winner.label}" (${winner.conversionRatePct}% conv, ${winner.winProbabilityPct}% win prob) from "${evaluated.name}"`;
  const confidenceScore = Number(
    Math.min(0.99, Math.max(0.72, (evaluated.confidencePct || winner.winProbabilityPct || 85) / 100)).toFixed(3)
  );

  const promotedRule = addPlaybookRule(
    {
      domain,
      niche: evaluated.niche,
      platform: input.platform ?? null,
      ruleText,
      isAntiPattern: false,
      confidenceScore,
      sampleSize: Math.max(1, winner.impressions),
      liftPct: winner.liftPct,
      status: "proven_winner",
      rationale:
        input.rationale ||
        `Promoted winning arm "${winner.label}" from experiment "${evaluated.name}" (${evaluated.id})`,
    },
    actor,
    userId
  );

  const retiredAntiPatterns: PlaybookRuleRecord[] = [];
  if (input.retireLosingPatterns) {
    for (const arm of evaluated.arms) {
      if (
        arm.id !== winner.id &&
        arm.impressions >= 10 &&
        arm.conversionRatePct < winner.conversionRatePct * 0.5
      ) {
        const anti = addPlaybookRule(
          {
            domain,
            niche: evaluated.niche,
            platform: input.platform ?? null,
            ruleText: `Avoid [${evaluated.scope}] "${arm.label}" (${arm.conversionRatePct}% vs ${winner.conversionRatePct}% winner)`,
            isAntiPattern: true,
            confidenceScore: 0.78,
            sampleSize: arm.impressions,
            liftPct: arm.liftPct,
            status: "retired_fatigued",
            rationale: `Underperformed winner in experiment "${evaluated.name}"`,
            supersedesId: promotedRule.id,
          },
          actor,
          userId
        );
        retiredAntiPatterns.push(anti);
      }
    }
  }

  const now = new Date().toISOString();
  db.update(experiments)
    .set({
      status: "completed",
      winnerArmId: winner.id,
      promotedRuleId: promotedRule.id,
      confidencePct: evaluated.confidencePct,
      updatedAt: now,
    })
    .where(eq(experiments.id, id))
    .run();

  for (const arm of evaluated.arms) {
    db.update(experimentArms)
      .set({ trafficWeightPct: arm.id === winner.id ? 100 : 0 })
      .where(eq(experimentArms.id, arm.id))
      .run();
  }

  writeAuditLog({
    actor,
    action: "experiment_winner_promoted",
    entityType: "experiment",
    entityId: id,
    status: "executed",
    details: {
      winnerArmId: winner.id,
      winnerLabel: winner.label,
      ruleId: promotedRule.id,
      ruleText,
      retiredAntiPatternIds: retiredAntiPatterns.map((r) => r.id),
      userId: userId ?? null,
    },
  });

  return {
    experiment: getExperimentById(id)!,
    winnerArmId: winner.id,
    ruleId: promotedRule.id,
    ruleText,
    promotedRule,
    retiredAntiPatterns,
  };
}
