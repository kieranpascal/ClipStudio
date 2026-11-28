import type {
  ExperimentArmMetrics,
  ExperimentScope,
  ExperimentStage,
  ExperimentStatus,
  ExperimentStrategy,
  ExperimentTargetEntityType,
  ExperimentWithMetrics,
} from "../../../shared/types";
import type { experimentArms, experiments } from "../../db/schema";

export function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0 || 1;
}

export function createPrng(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sampleNormal(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export function sampleGamma(shape: number, rng: () => number): number {
  const k = Math.max(1e-4, shape);
  if (k < 1) {
    const u = Math.max(1e-12, rng());
    return sampleGamma(k + 1, rng) * Math.pow(u, 1 / k);
  }
  const d = k - 1 / 3;
  const c = 1 / Math.sqrt(9 * d);
  for (let iter = 0; iter < 128; iter++) {
    let x = 0;
    let v = 0;
    do {
      x = sampleNormal(rng);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = rng();
    if (u < 1 - 0.0331 * (x * x) * (x * x)) return d * v;
    if (Math.log(Math.max(1e-12, u)) < 0.5 * x * x + d * (1 - v + Math.log(v))) {
      return d * v;
    }
  }
  return d;
}

export function sampleBeta(alpha: number, beta: number, rng: () => number): number {
  const a = Math.max(1e-3, alpha);
  const b = Math.max(1e-3, beta);
  const ga = sampleGamma(a, rng);
  const gb = sampleGamma(b, rng);
  const total = ga + gb;
  return total > 0 ? ga / total : 0.5;
}

export function computeBetaPriors(exposures: number, conversions: number): {
  alpha: number;
  beta: number;
} {
  const safeExp = Math.max(0, Math.round(exposures));
  const safeConv = Math.max(0, Math.min(safeExp, Math.round(conversions)));
  return {
    alpha: Math.max(1, safeConv + 1),
    beta: Math.max(1, Math.max(0, safeExp - safeConv) + 1),
  };
}

export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

export function computeTwoProportionZTest(
  controlExp: number,
  controlConv: number,
  variantExp: number,
  variantConv: number
): { zScore: number; pValue: number; confidencePct: number; liftPct: number } {
  if (controlExp <= 0 || variantExp <= 0) {
    return { zScore: 0, pValue: 1, confidencePct: 0, liftPct: 0 };
  }
  const p1 = controlConv / controlExp;
  const p2 = variantConv / variantExp;
  const liftPct = p1 > 0 ? Number((((p2 - p1) / p1) * 100).toFixed(1)) : p2 > 0 ? 100 : 0;
  const pooled = (controlConv + variantConv) / (controlExp + variantExp);
  const se = Math.sqrt(Math.max(1e-12, pooled * (1 - pooled) * (1 / controlExp + 1 / variantExp)));
  const zScore = (p2 - p1) / se;
  const pValue = Math.max(0.0001, Math.min(1, 1 - erf(Math.abs(zScore) / Math.SQRT2)));
  const confidencePct = Number(((1 - pValue) * 100).toFixed(1));
  return {
    zScore: Number(zScore.toFixed(3)),
    pValue: Number(pValue.toFixed(4)),
    confidencePct,
    liftPct,
  };
}

export function computeThompsonSampling(
  arms: Array<{ id: string; exposures: number; conversions: number }>,
  options: {
    minSampleSize: number;
    minExplorationFloor: number;
    iterations?: number;
    seed?: number;
  }
): Array<{ id: string; alpha: number; beta: number; winProbabilityPct: number; allocationWeight: number }> {
  const n = arms.length;
  if (n === 0) return [];
  const iterations = options.iterations ?? 2000;
  const rng = createPrng(options.seed ?? 7331);
  const priors = arms.map((arm) => ({
    id: arm.id,
    exposures: Math.max(0, arm.exposures),
    ...computeBetaPriors(arm.exposures, arm.conversions),
  }));

  const wins = new Array<number>(n).fill(0);
  for (let i = 0; i < iterations; i++) {
    let bestIdx = 0;
    let bestDraw = -1;
    for (let j = 0; j < n; j++) {
      const draw = sampleBeta(priors[j].alpha, priors[j].beta, rng);
      if (draw > bestDraw) {
        bestDraw = draw;
        bestIdx = j;
      }
    }
    wins[bestIdx] += 1;
  }

  const totalExposures = priors.reduce((s, p) => s + p.exposures, 0);
  const baseFloor = Math.max(0, Math.min(options.minExplorationFloor, Math.floor(90 / n)));
  const equalWeight = 100 / n;
  const effectiveFloor =
    totalExposures < options.minSampleSize
      ? baseFloor + (1 - totalExposures / Math.max(1, options.minSampleSize)) * (equalWeight - baseFloor) * 0.35
      : baseFloor;

  const rawWeights = priors.map((_, idx) => {
    if (totalExposures === 0) return equalWeight;
    const winShare = wins[idx] / iterations;
    return effectiveFloor + Math.max(0, 100 - effectiveFloor * n) * winShare;
  });

  const rounded = rawWeights.map((w) => Number(w.toFixed(1)));
  const sum = rounded.reduce((s, w) => s + w, 0);
  const diff = Number((100 - sum).toFixed(1));
  const maxIdx = rounded.reduce((best, val, idx) => (val > rounded[best] ? idx : best), 0);
  rounded[maxIdx] = Number((rounded[maxIdx] + diff).toFixed(1));

  return priors.map((p, idx) => ({
    id: p.id,
    alpha: p.alpha,
    beta: p.beta,
    winProbabilityPct: Number(((wins[idx] / iterations) * 100).toFixed(1)),
    allocationWeight: rounded[idx],
  }));
}

export function normalizeStageAndScope(input: {
  scope?: ExperimentScope;
  stage?: ExperimentStage;
}): { scope: ExperimentScope; stage: ExperimentStage } {
  const scopeToStage: Record<ExperimentScope, ExperimentStage> = {
    video_hook_ab: "hook",
    landing_page_bandit: "landing_page",
    cloaked_link_bandit: "cloaked_link",
    email_subject_ab: "email_subject",
    cta_placement_ab: "cta_placement",
  };
  const stageToScope: Record<ExperimentStage, ExperimentScope> = {
    hook: "video_hook_ab",
    trial_reel: "video_hook_ab",
    cta_placement: "cta_placement_ab",
    landing_page: "landing_page_bandit",
    cloaked_link: "cloaked_link_bandit",
    email_subject: "email_subject_ab",
  };
  if (input.scope && input.stage) return { scope: input.scope, stage: input.stage };
  if (input.scope) return { scope: input.scope, stage: scopeToStage[input.scope] };
  if (input.stage) return { scope: stageToScope[input.stage], stage: input.stage };
  return { scope: "cloaked_link_bandit", stage: "cloaked_link" };
}

export function evaluateExperiment(
  exp: typeof experiments.$inferSelect,
  armRows: Array<typeof experimentArms.$inferSelect>
): ExperimentWithMetrics {
  const normalized = normalizeStageAndScope({
    scope: (exp.scope as ExperimentScope | null) ?? undefined,
    stage: exp.stage as ExperimentStage,
  });
  const minSampleSize = Math.max(1, exp.minSampleSize ?? 30);
  const minExplorationFloor = Math.max(0, exp.minExplorationFloor ?? 5);
  const thompson = computeThompsonSampling(
    armRows.map((a) => ({ id: a.id, exposures: a.impressions, conversions: a.conversions })),
    {
      minSampleSize,
      minExplorationFloor,
      seed: hashSeed(`${exp.id}:${armRows.map((a) => `${a.impressions}/${a.conversions}`).join(",")}`),
    }
  );
  const tsMap = new Map(thompson.map((t) => [t.id, t]));

  const control = armRows[0];
  const controlRate = control && control.impressions > 0 ? control.conversions / control.impressions : 0;

  let bestPValue: number | null = null;
  let bestConfidencePct = exp.confidencePct ?? 0;
  let bestLiftPct = 0;

  if (control && armRows.length >= 2) {
    let highestConf = 0;
    for (let i = 1; i < armRows.length; i++) {
      const challenger = armRows[i];
      const z = computeTwoProportionZTest(
        control.impressions,
        control.conversions,
        challenger.impressions,
        challenger.conversions
      );
      if (z.confidencePct >= highestConf) {
        highestConf = z.confidencePct;
        bestPValue = z.pValue;
        bestLiftPct = z.liftPct;
      }
    }
    bestConfidencePct = exp.strategy === "classic_ab" ? highestConf : Math.max(highestConf, ...thompson.map((t) => t.winProbabilityPct));
  }

  let leadingArmId: string | null = null;
  let topScore = -1;
  for (const arm of armRows) {
    const winProb = tsMap.get(arm.id)?.winProbabilityPct ?? 0;
    const convRate = arm.impressions > 0 ? arm.conversions / arm.impressions : 0;
    const score = exp.strategy === "thompson_bandit" ? winProb : convRate * 100 + winProb * 0.01;
    if (score > topScore) {
      topScore = score;
      leadingArmId = arm.id;
    }
  }

  const arms: ExperimentArmMetrics[] = armRows.map((arm, idx) => {
    const ts = tsMap.get(arm.id);
    const rate = arm.impressions > 0 ? arm.conversions / arm.impressions : 0;
    const liftPct =
      idx === 0 ? 0 : controlRate > 0 ? Number((((rate - controlRate) / controlRate) * 100).toFixed(1)) : rate > 0 ? 100 : 0;
    return {
      id: arm.id,
      experimentId: arm.experimentId,
      label: arm.label,
      payload: arm.payloadJson ?? null,
      alpha: ts?.alpha ?? arm.alpha,
      beta: ts?.beta ?? arm.beta,
      trafficWeightPct: Number((arm.trafficWeightPct || ts?.allocationWeight || 0).toFixed(1)),
      allocationWeight: Number((arm.trafficWeightPct || ts?.allocationWeight || 0).toFixed(1)),
      impressions: arm.impressions,
      exposures: arm.impressions,
      conversions: arm.conversions,
      revenueUsd: Number(arm.revenueUsd.toFixed(2)),
      retentionPct: Number(arm.retentionPct.toFixed(1)),
      conversionRatePct: Number((rate * 100).toFixed(2)),
      winProbabilityPct: ts?.winProbabilityPct ?? Number((100 / Math.max(1, armRows.length)).toFixed(1)),
      liftPct,
      isControl: idx === 0,
      isLeading: arm.id === leadingArmId,
      isWinner: exp.winnerArmId ? exp.winnerArmId === arm.id : false,
    };
  });

  const totalExposures = arms.reduce((s, a) => s + a.exposures, 0);
  const totalConversions = arms.reduce((s, a) => s + a.conversions, 0);
  const totalRevenueUsd = Number(arms.reduce((s, a) => s + a.revenueUsd, 0).toFixed(2));

  return {
    id: exp.id,
    name: exp.name,
    stage: normalized.stage,
    scope: normalized.scope,
    strategy: exp.strategy as ExperimentStrategy,
    niche: exp.niche,
    targetEntityType: (exp.targetEntityType as ExperimentTargetEntityType | null) ?? null,
    targetEntityId: exp.targetEntityId ?? null,
    minSampleSize,
    minExplorationFloor,
    status: exp.status as ExperimentStatus,
    winnerArmId: exp.winnerArmId,
    confidencePct: Number(bestConfidencePct.toFixed(1)),
    promotedRuleId: exp.promotedRuleId,
    createdAt: exp.createdAt,
    updatedAt: exp.updatedAt || exp.createdAt,
    totalExposures,
    totalConversions,
    totalRevenueUsd,
    pValue: bestPValue,
    liftPct: bestLiftPct,
    leadingArmId,
    sampleProgressPct: Math.min(100, Math.round((totalExposures / minSampleSize) * 100)),
    arms,
  };
}
