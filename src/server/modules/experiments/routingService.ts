import { eq, sql } from "drizzle-orm";
import type { ExperimentWithMetrics } from "../../../shared/types";
import { db } from "../../db/client";
import { experimentArms, experiments } from "../../db/schema";
import {
  computeBetaPriors,
  computeThompsonSampling,
  evaluateExperiment,
  hashSeed,
} from "./banditMath";
import {
  recordContextualSliceOutcome,
  selectArmWithContextualBandit,
  type BanditContextInput,
} from "./contextualBanditService";

export function rebalanceExperimentWeights(experimentId: string): ExperimentWithMetrics | null {
  const exp = db.select().from(experiments).where(eq(experiments.id, experimentId)).get();
  if (!exp) return null;

  const arms = db
    .select()
    .from(experimentArms)
    .where(eq(experimentArms.experimentId, experimentId))
    .all();
  if (arms.length === 0) return evaluateExperiment(exp, arms);

  const minSampleSize = Math.max(1, exp.minSampleSize ?? 30);
  const minExplorationFloor = Math.max(0, exp.minExplorationFloor ?? 5);
  const thompson = computeThompsonSampling(
    arms.map((a) => ({ id: a.id, exposures: a.impressions, conversions: a.conversions })),
    {
      minSampleSize,
      minExplorationFloor,
      seed: hashSeed(`${exp.id}:${arms.map((a) => `${a.impressions}/${a.conversions}`).join(",")}`),
    }
  );
  const tsMap = new Map(thompson.map((t) => [t.id, t]));
  const isRunningBandit = exp.strategy === "thompson_bandit" && exp.status === "running";

  for (const arm of arms) {
    const ts = tsMap.get(arm.id);
    if (!ts) continue;
    db.update(experimentArms)
      .set({
        alpha: ts.alpha,
        beta: ts.beta,
        ...(isRunningBandit ? { trafficWeightPct: ts.allocationWeight } : {}),
      })
      .where(eq(experimentArms.id, arm.id))
      .run();
  }

  const updatedArms = db
    .select()
    .from(experimentArms)
    .where(eq(experimentArms.experimentId, experimentId))
    .all();
  const evaluated = evaluateExperiment(exp, updatedArms);

  db.update(experiments)
    .set({
      confidencePct: evaluated.confidencePct,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(experiments.id, experimentId))
    .run();

  return evaluated;
}

function pickWeightedArm(
  arms: Array<typeof experimentArms.$inferSelect>
): typeof experimentArms.$inferSelect | null {
  if (arms.length === 0) return null;
  const totalWeight = arms.reduce((sum, a) => sum + Math.max(0.5, a.trafficWeightPct || 1), 0);
  let cursor = Math.random() * totalWeight;
  for (const arm of arms) {
    cursor -= Math.max(0.5, arm.trafficWeightPct || 1);
    if (cursor <= 0) return arm;
  }
  return arms[0];
}

export function selectArmForExperiment(
  experimentId: string,
  context?: BanditContextInput
): {
  experiment: typeof experiments.$inferSelect;
  arm: typeof experimentArms.$inferSelect;
  contextKey?: string;
  fallbackState?: "active_slice" | "blended_prior" | "global_fallback";
} | null {
  const exp = db.select().from(experiments).where(eq(experiments.id, experimentId)).get();
  if (!exp || exp.status === "paused" || exp.status === "archived") return null;

  const arms = db
    .select()
    .from(experimentArms)
    .where(eq(experimentArms.experimentId, experimentId))
    .all();
  if (arms.length === 0) return null;

  let chosen: typeof experimentArms.$inferSelect | null = null;
  let contextKey: string | undefined;
  let fallbackState: "active_slice" | "blended_prior" | "global_fallback" | undefined;
  if (exp.status === "completed" || exp.status === "winner_locked") {
    chosen =
      (exp.winnerArmId ? arms.find((a) => a.id === exp.winnerArmId) : undefined) ||
      [...arms].sort((a, b) => b.trafficWeightPct - a.trafficWeightPct)[0];
  } else if (context && exp.strategy === "thompson_bandit") {
    const pickedCtx = selectArmWithContextualBandit(exp, arms, context);
    chosen = pickedCtx.arm;
    contextKey = pickedCtx.contextKey;
    fallbackState = pickedCtx.fallbackState;
  } else {
    chosen = pickWeightedArm(arms);
  }
  if (!chosen) return null;

  const nextImpressions = chosen.impressions + 1;
  const priors = computeBetaPriors(nextImpressions, chosen.conversions);
  db.update(experimentArms)
    .set({
      impressions: sql`${experimentArms.impressions} + 1`,
      alpha: priors.alpha,
      beta: priors.beta,
    })
    .where(eq(experimentArms.id, chosen.id))
    .run();

  const updatedArm = db.select().from(experimentArms).where(eq(experimentArms.id, chosen.id)).get();
  return { experiment: exp, arm: updatedArm ?? chosen, contextKey, fallbackState };
}

export function recordConversionForArm(
  experimentId: string | null | undefined,
  armId: string | null | undefined,
  revenueUsd = 0,
  context?: BanditContextInput
): void {
  if (!armId) return;
  const arm = db.select().from(experimentArms).where(eq(experimentArms.id, armId)).get();
  if (!arm) return;

  const expId = experimentId || arm.experimentId;
  const nextConversions = arm.conversions + 1;
  const priors = computeBetaPriors(Math.max(arm.impressions, nextConversions), nextConversions);

  db.update(experimentArms)
    .set({
      conversions: sql`${experimentArms.conversions} + 1`,
      revenueUsd: sql`${experimentArms.revenueUsd} + ${Number(revenueUsd.toFixed(2))}`,
      alpha: priors.alpha,
      beta: priors.beta,
    })
    .where(eq(experimentArms.id, arm.id))
    .run();

  if (context) {
    recordContextualSliceOutcome({
      experimentId: expId,
      armId: arm.id,
      context,
      exposuresDelta: 0,
      conversionsDelta: 1,
      revenueUsdDelta: revenueUsd,
    });
  }

  const exp = db.select().from(experiments).where(eq(experiments.id, expId)).get();
  if (exp && exp.strategy === "thompson_bandit" && exp.status === "running") {
    rebalanceExperimentWeights(exp.id);
  }
}

export function selectEmailStepSubjectWithExperiment(step: {
  subjectA: string;
  subjectB: string | null;
  experimentId: string | null;
}): {
  variantKey: "A" | "B";
  subject: string;
  experimentId: string | null;
  armId: string | null;
} {
  if (step.experimentId) {
    const picked = selectArmForExperiment(step.experimentId);
    if (picked) {
      const payload = (picked.arm.payloadJson || {}) as Record<string, unknown>;
      const variantFromPayload =
        typeof payload.variantKey === "string" && payload.variantKey.toUpperCase() === "B"
          ? "B"
          : picked.arm.label.toLowerCase().includes("variant b") ||
              picked.arm.label.toLowerCase().endsWith(" b")
            ? "B"
            : "A";
      const subjectFromPayload =
        typeof payload.subjectLine === "string" && payload.subjectLine.trim()
          ? payload.subjectLine.trim()
          : variantFromPayload === "B" && step.subjectB
            ? step.subjectB
            : step.subjectA;
      return {
        variantKey: variantFromPayload,
        subject: subjectFromPayload,
        experimentId: picked.experiment.id,
        armId: picked.arm.id,
      };
    }
  }

  const variantKey: "A" | "B" = step.subjectB && Math.random() >= 0.5 ? "B" : "A";
  return {
    variantKey,
    subject: variantKey === "B" && step.subjectB ? step.subjectB : step.subjectA,
    experimentId: step.experimentId,
    armId: null,
  };
}
