import crypto from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type {
  ContextualBanditReport,
  ContextualBanditSegmentSummary,
  ContextualBanditSliceRow,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  contextualBanditSlices,
  experimentArms,
  experiments,
} from "../../db/schema";
import { createPrng, hashSeed, sampleBeta } from "./banditMath";

export const CONTEXT_SLICE_THRESHOLD = 10;

export interface BanditContextInput {
  platform?: string;
  geoCountry?: string;
  deviceType?: "mobile" | "desktop" | string;
}

export function normalizeBanditContext(ctx?: BanditContextInput): {
  contextKey: string;
  platform: string;
  geoCountry: string;
  deviceType: "mobile" | "desktop";
} {
  const platform =
    (ctx?.platform || "web")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "") || "web";
  const rawGeo = (ctx?.geoCountry || "US").trim().toUpperCase();
  const geoCountry = /^[A-Z]{2}$/.test(rawGeo) ? rawGeo : "US";
  const deviceType =
    (ctx?.deviceType || "desktop").toLowerCase() === "mobile" ? "mobile" : "desktop";
  return {
    contextKey: `${platform}:${geoCountry}:${deviceType}`,
    platform,
    geoCountry,
    deviceType,
  };
}

export function selectArmWithContextualBandit(
  exp: typeof experiments.$inferSelect,
  arms: Array<typeof experimentArms.$inferSelect>,
  ctx: BanditContextInput
): {
  arm: typeof experimentArms.$inferSelect;
  contextKey: string;
  fallbackState: "active_slice" | "blended_prior" | "global_fallback";
} {
  const norm = normalizeBanditContext(ctx);
  const sliceRows = db
    .select()
    .from(contextualBanditSlices)
    .where(
      and(
        eq(contextualBanditSlices.experimentId, exp.id),
        eq(contextualBanditSlices.contextKey, norm.contextKey)
      )
    )
    .all();

  const sliceByArm = new Map(sliceRows.map((s) => [s.armId, s]));
  const totalSliceExposures = sliceRows.reduce((sum, s) => sum + s.exposures, 0);
  const fallbackState: "active_slice" | "blended_prior" | "global_fallback" =
    totalSliceExposures >= CONTEXT_SLICE_THRESHOLD
      ? "active_slice"
      : totalSliceExposures > 0
        ? "blended_prior"
        : "global_fallback";

  const rng = createPrng(
    hashSeed(`${exp.id}:${norm.contextKey}:${Date.now()}:${Math.random()}`)
  );

  let chosen = arms[0];
  let bestDraw = -1;

  for (const arm of arms) {
    const slice = sliceByArm.get(arm.id);
    const gAlpha = Math.max(1, arm.alpha || 1);
    const gBeta = Math.max(1, arm.beta || 1);

    let effAlpha = gAlpha;
    let effBeta = gBeta;

    if (slice && slice.exposures >= CONTEXT_SLICE_THRESHOLD) {
      // Slice has enough evidence: sample directly from slice Beta posterior
      effAlpha = slice.conversions + 1;
      effBeta = Math.max(0, slice.exposures - slice.conversions) + 1;
    } else if (slice && slice.exposures > 0) {
      // Smooth hierarchical empirical-Bayes blend between global prior and slice
      const blendRatio = slice.exposures / CONTEXT_SLICE_THRESHOLD;
      const gMean = gAlpha / (gAlpha + gBeta);
      const priorStrength = Math.max(2, (1 - blendRatio) * 10);
      effAlpha = gMean * priorStrength + slice.conversions;
      effBeta = (1 - gMean) * priorStrength + Math.max(0, slice.exposures - slice.conversions);
    }

    const draw = sampleBeta(effAlpha, effBeta, rng);
    if (draw > bestDraw) {
      bestDraw = draw;
      chosen = arm;
    }
  }

  const now = new Date().toISOString();
  const id = `cbs_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  db.insert(contextualBanditSlices)
    .values({
      id,
      experimentId: exp.id,
      armId: chosen.id,
      contextKey: norm.contextKey,
      platform: norm.platform,
      geoCountry: norm.geoCountry,
      deviceType: norm.deviceType,
      exposures: 1,
      conversions: 0,
      revenueUsd: 0,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [
        contextualBanditSlices.experimentId,
        contextualBanditSlices.armId,
        contextualBanditSlices.contextKey,
      ],
      set: {
        exposures: sql`${contextualBanditSlices.exposures} + 1`,
        updatedAt: now,
      },
    })
    .run();

  return { arm: chosen, contextKey: norm.contextKey, fallbackState };
}

export function recordContextualSliceOutcome(input: {
  experimentId: string;
  armId: string;
  context?: BanditContextInput;
  exposuresDelta?: number;
  conversionsDelta?: number;
  revenueUsdDelta?: number;
}): void {
  const norm = normalizeBanditContext(input.context);
  const expDelta = Math.max(0, input.exposuresDelta ?? 0);
  const convDelta = Math.max(0, input.conversionsDelta ?? 0);
  const revDelta = Number(Math.max(0, input.revenueUsdDelta ?? 0).toFixed(2));
  const now = new Date().toISOString();
  const id = `cbs_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  db.insert(contextualBanditSlices)
    .values({
      id,
      experimentId: input.experimentId,
      armId: input.armId,
      contextKey: norm.contextKey,
      platform: norm.platform,
      geoCountry: norm.geoCountry,
      deviceType: norm.deviceType,
      exposures: Math.max(expDelta, convDelta),
      conversions: convDelta,
      revenueUsd: revDelta,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [
        contextualBanditSlices.experimentId,
        contextualBanditSlices.armId,
        contextualBanditSlices.contextKey,
      ],
      set: {
        exposures: sql`${contextualBanditSlices.exposures} + ${expDelta}`,
        conversions: sql`${contextualBanditSlices.conversions} + ${convDelta}`,
        revenueUsd: sql`${contextualBanditSlices.revenueUsd} + ${revDelta}`,
        updatedAt: now,
      },
    })
    .run();
}

export function getContextualBanditSlicesReport(
  experimentId: string
): ContextualBanditReport | null {
  const exp = db.select().from(experiments).where(eq(experiments.id, experimentId)).get();
  if (!exp) return null;

  const arms = db
    .select()
    .from(experimentArms)
    .where(eq(experimentArms.experimentId, experimentId))
    .all();
  const armMap = new Map(arms.map((a) => [a.id, a]));

  const rows = db
    .select()
    .from(contextualBanditSlices)
    .where(eq(contextualBanditSlices.experimentId, experimentId))
    .all();

  const totalGlobalExp = arms.reduce((s, a) => s + a.impressions, 0);
  const totalGlobalConv = arms.reduce((s, a) => s + a.conversions, 0);
  const globalBaselineRate = totalGlobalExp > 0 ? totalGlobalConv / totalGlobalExp : 0;

  const grouped = new Map<string, Array<typeof contextualBanditSlices.$inferSelect>>();
  for (const row of rows) {
    const arr = grouped.get(row.contextKey) || [];
    arr.push(row);
    grouped.set(row.contextKey, arr);
  }

  const segments: ContextualBanditSegmentSummary[] = [];
  for (const [contextKey, segRows] of grouped.entries()) {
    const first = segRows[0];
    const totalExposures = segRows.reduce((s, r) => s + r.exposures, 0);
    const totalConversions = segRows.reduce((s, r) => s + r.conversions, 0);
    const totalRevenueUsd = Number(segRows.reduce((s, r) => s + r.revenueUsd, 0).toFixed(2));
    const fallbackState: ContextualBanditSegmentSummary["fallbackState"] =
      totalExposures >= CONTEXT_SLICE_THRESHOLD
        ? "active_slice"
        : totalExposures > 0
          ? "blended_prior"
          : "global_fallback";

    const mappedArms: ContextualBanditSliceRow[] = segRows.map((r) => {
      const arm = armMap.get(r.armId);
      const convRate = r.exposures > 0 ? r.conversions / r.exposures : 0;
      const gAlpha = arm?.alpha ?? 1;
      const gBeta = arm?.beta ?? 1;
      const gProb = gAlpha / Math.max(1, gAlpha + gBeta);
      const effProb =
        r.exposures >= CONTEXT_SLICE_THRESHOLD
          ? (r.conversions + 1) / (r.exposures + 2)
          : ((r.conversions + gProb * 5) / (r.exposures + 5));
      return {
        id: r.id,
        experimentId: r.experimentId,
        armId: r.armId,
        armLabel: arm?.label || r.armId,
        contextKey: r.contextKey,
        platform: r.platform,
        geoCountry: r.geoCountry,
        deviceType: r.deviceType,
        exposures: r.exposures,
        conversions: r.conversions,
        revenueUsd: Number(r.revenueUsd.toFixed(2)),
        conversionRatePct: Number((convRate * 100).toFixed(2)),
        winProbabilityPct: Number((effProb * 100).toFixed(1)),
        fallbackState,
        updatedAt: r.updatedAt,
      };
    });

    const winner = [...mappedArms].sort(
      (a, b) => b.conversionRatePct - a.conversionRatePct || b.winProbabilityPct - a.winProbabilityPct
    )[0];
    const winRate = winner ? winner.conversionRatePct / 100 : 0;
    const liftPctVsBaseline =
      globalBaselineRate > 0
        ? Number((((winRate - globalBaselineRate) / globalBaselineRate) * 100).toFixed(1))
        : winRate > 0
          ? 100
          : 0;

    segments.push({
      contextKey,
      platform: first.platform,
      geoCountry: first.geoCountry,
      deviceType: first.deviceType,
      totalExposures,
      totalConversions,
      totalRevenueUsd,
      winningArmId: winner?.armId ?? null,
      winningArmLabel: winner?.armLabel ?? null,
      liftPctVsBaseline,
      fallbackState,
      arms: mappedArms,
    });
  }

  segments.sort((a, b) => b.totalExposures - a.totalExposures);

  return {
    experimentId: exp.id,
    experimentName: exp.name,
    sliceThresholdExposures: CONTEXT_SLICE_THRESHOLD,
    totalSlices: rows.length,
    segments,
  };
}
