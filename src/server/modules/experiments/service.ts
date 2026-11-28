import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  ExperimentScope,
  ExperimentStage,
  ExperimentStatus,
  ExperimentStrategy,
  ExperimentTargetEntityType,
  ExperimentWithMetrics,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  attributionEvents,
  cloakedLinks,
  emailSteps,
  experimentArms,
  experiments,
  landingPages,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import {
  computeBetaPriors,
  evaluateExperiment,
  normalizeStageAndScope,
} from "./banditMath";
import { rebalanceExperimentWeights } from "./routingService";
import { recordContextualSliceOutcome } from "./contextualBanditService";

export { promoteExperimentWinnerToSelfMem } from "./promoteService";

function resolveTargetEntity(input: {
  targetEntityType?: ExperimentTargetEntityType | null;
  targetEntityId?: string | null;
  linkedLinkId?: string;
  linkedLpId?: string;
  linkedClipId?: string;
  linkedEmailStepId?: string;
}): { targetEntityType: ExperimentTargetEntityType | null; targetEntityId: string | null } {
  if (input.targetEntityType && input.targetEntityId) {
    return { targetEntityType: input.targetEntityType, targetEntityId: input.targetEntityId };
  }
  if (input.linkedLinkId) return { targetEntityType: "cloaked_link", targetEntityId: input.linkedLinkId };
  if (input.linkedLpId) return { targetEntityType: "landing_page", targetEntityId: input.linkedLpId };
  if (input.linkedClipId) return { targetEntityType: "clip", targetEntityId: input.linkedClipId };
  if (input.linkedEmailStepId) return { targetEntityType: "email_step", targetEntityId: input.linkedEmailStepId };
  return {
    targetEntityType: input.targetEntityType ?? null,
    targetEntityId: input.targetEntityId ?? null,
  };
}

function attachExperimentToTarget(
  experimentId: string,
  targetType: ExperimentTargetEntityType | null,
  targetId: string | null
): void {
  if (!targetType || !targetId) return;
  if (targetType === "cloaked_link") {
    db.update(cloakedLinks).set({ experimentId }).where(eq(cloakedLinks.id, targetId)).run();
  } else if (targetType === "landing_page") {
    db.update(landingPages).set({ experimentId }).where(eq(landingPages.id, targetId)).run();
  } else if (targetType === "email_step") {
    db.update(emailSteps).set({ experimentId }).where(eq(emailSteps.id, targetId)).run();
  }
}

function detachExperimentFromTargets(experimentId: string): void {
  db.update(cloakedLinks).set({ experimentId: null }).where(eq(cloakedLinks.experimentId, experimentId)).run();
  db.update(landingPages).set({ experimentId: null }).where(eq(landingPages.experimentId, experimentId)).run();
  db.update(emailSteps).set({ experimentId: null }).where(eq(emailSteps.experimentId, experimentId)).run();
}

export function listExperiments(filters?: {
  scope?: string;
  stage?: string;
  status?: string;
}): ExperimentWithMetrics[] {
  const expRows = db.select().from(experiments).orderBy(desc(experiments.createdAt)).all();
  const armRows = db.select().from(experimentArms).all();
  const armsByExp = new Map<string, Array<typeof experimentArms.$inferSelect>>();
  for (const arm of armRows) {
    const arr = armsByExp.get(arm.experimentId) || [];
    arr.push(arm);
    armsByExp.set(arm.experimentId, arr);
  }

  return expRows
    .map((exp) => evaluateExperiment(exp, armsByExp.get(exp.id) || []))
    .filter((exp) => {
      if (filters?.scope && exp.scope !== filters.scope) return false;
      if (filters?.stage && exp.stage !== filters.stage) return false;
      if (filters?.status && exp.status !== filters.status) return false;
      return true;
    });
}

export function getExperimentById(id: string): ExperimentWithMetrics | null {
  const exp = db.select().from(experiments).where(eq(experiments.id, id)).get();
  if (!exp) return null;
  const arms = db.select().from(experimentArms).where(eq(experimentArms.experimentId, id)).all();
  return evaluateExperiment(exp, arms);
}

export function createExperiment(
  input: {
    name: string;
    scope?: ExperimentScope;
    stage?: ExperimentStage;
    strategy?: ExperimentStrategy;
    mode?: ExperimentStrategy;
    niche?: string | null;
    targetEntityType?: ExperimentTargetEntityType | null;
    targetEntityId?: string | null;
    linkedLinkId?: string;
    linkedLpId?: string;
    linkedClipId?: string;
    linkedEmailStepId?: string;
    minSampleSize?: number;
    minExplorationFloor?: number;
    arms: Array<{
      label: string;
      payload?: Record<string, unknown>;
      initialWeightPct?: number;
      offerId?: string;
      destinationUrl?: string;
      headline?: string;
      subheadline?: string;
      ctaButtonText?: string;
      leadMagnetTitle?: string;
      subjectLine?: string;
      hookText?: string;
    }>;
  },
  actor: AuditActor = "user",
  userId?: string
): ExperimentWithMetrics {
  const { scope, stage } = normalizeStageAndScope({ scope: input.scope, stage: input.stage });
  const strategy: ExperimentStrategy = input.strategy || input.mode || "thompson_bandit";
  const target = resolveTargetEntity(input);
  const now = new Date().toISOString();
  const expId = `exp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  db.insert(experiments)
    .values({
      id: expId,
      name: input.name,
      stage,
      scope,
      strategy,
      niche: input.niche ?? null,
      targetEntityType: target.targetEntityType,
      targetEntityId: target.targetEntityId,
      minSampleSize: Math.max(1, input.minSampleSize ?? 30),
      minExplorationFloor: Math.max(0, input.minExplorationFloor ?? 5),
      status: "running",
      winnerArmId: null,
      confidencePct: 0,
      promotedRuleId: null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const equalWeight = Number((100 / input.arms.length).toFixed(1));
  const customWeights = input.arms.every((a) => typeof a.initialWeightPct === "number");
  let weightSum = 0;

  input.arms.forEach((armInput, idx) => {
    const armId = `arm_${Date.now().toString(36)}_${idx}_${crypto.randomBytes(2).toString("hex")}`;
    const isLast = idx === input.arms.length - 1;
    let weight = customWeights ? Number((armInput.initialWeightPct ?? equalWeight).toFixed(1)) : equalWeight;
    if (!customWeights && isLast) weight = Number((100 - weightSum).toFixed(1));
    weightSum += weight;

    const payload: Record<string, unknown> = { ...(armInput.payload || {}) };
    if (armInput.offerId) payload.offerId = armInput.offerId;
    if (armInput.destinationUrl) payload.destinationUrl = armInput.destinationUrl;
    if (armInput.headline) payload.headline = armInput.headline;
    if (armInput.subheadline) payload.subheadline = armInput.subheadline;
    if (armInput.ctaButtonText) payload.ctaButtonText = armInput.ctaButtonText;
    if (armInput.leadMagnetTitle) payload.leadMagnetTitle = armInput.leadMagnetTitle;
    if (armInput.subjectLine) payload.subjectLine = armInput.subjectLine;
    if (armInput.hookText) payload.hookText = armInput.hookText;

    db.insert(experimentArms)
      .values({
        id: armId,
        experimentId: expId,
        label: armInput.label,
        payloadJson: Object.keys(payload).length > 0 ? payload : null,
        alpha: 1,
        beta: 1,
        trafficWeightPct: weight,
        impressions: 0,
        conversions: 0,
        revenueUsd: 0,
        retentionPct: 0,
      })
      .run();
  });

  attachExperimentToTarget(expId, target.targetEntityType, target.targetEntityId);

  writeAuditLog({
    actor,
    action: "experiment_created",
    entityType: "experiment",
    entityId: expId,
    status: "executed",
    details: {
      name: input.name,
      scope,
      strategy,
      armsCount: input.arms.length,
      targetEntityType: target.targetEntityType,
      targetEntityId: target.targetEntityId,
      userId: userId ?? null,
    },
  });

  return getExperimentById(expId)!;
}

export function updateExperiment(
  id: string,
  patch: Partial<{
    name: string;
    status: ExperimentStatus;
    strategy: ExperimentStrategy;
    mode: ExperimentStrategy;
    minSampleSize: number;
    minExplorationFloor: number;
    niche: string | null;
    targetEntityType: ExperimentTargetEntityType | null;
    targetEntityId: string | null;
  }>,
  actor: AuditActor = "user",
  userId?: string
): ExperimentWithMetrics | null {
  const existing = db.select().from(experiments).where(eq(experiments.id, id)).get();
  if (!existing) return null;

  const nextStatus = patch.status ?? (existing.status as ExperimentStatus);
  const nextStrategy = patch.strategy ?? patch.mode ?? (existing.strategy as ExperimentStrategy);
  const nextType = patch.targetEntityType !== undefined ? patch.targetEntityType : (existing.targetEntityType as ExperimentTargetEntityType | null);
  const nextTargetId = patch.targetEntityId !== undefined ? patch.targetEntityId : existing.targetEntityId;
  const now = new Date().toISOString();

  db.update(experiments)
    .set({
      name: patch.name ?? existing.name,
      status: nextStatus,
      strategy: nextStrategy,
      minSampleSize: patch.minSampleSize ?? existing.minSampleSize,
      minExplorationFloor: patch.minExplorationFloor ?? existing.minExplorationFloor,
      niche: patch.niche !== undefined ? patch.niche : existing.niche,
      targetEntityType: nextType,
      targetEntityId: nextTargetId,
      updatedAt: now,
    })
    .where(eq(experiments.id, id))
    .run();

  if (nextStatus === "archived") {
    detachExperimentFromTargets(id);
  } else if (patch.targetEntityType !== undefined || patch.targetEntityId !== undefined) {
    attachExperimentToTarget(id, nextType, nextTargetId ?? null);
  }

  writeAuditLog({
    actor,
    action: "experiment_updated",
    entityType: "experiment",
    entityId: id,
    status: "executed",
    details: { status: nextStatus, strategy: nextStrategy, userId: userId ?? null },
  });

  return rebalanceExperimentWeights(id);
}

export function recordExperimentOutcome(
  id: string,
  input: {
    armId: string;
    exposures?: number;
    conversions?: number;
    revenueUsd?: number;
    retentionPct?: number;
    logAttributionEvent?: boolean;
    eventType?:
      | "link_click"
      | "lp_view"
      | "email_optin"
      | "email_click"
      | "conversion_initial"
      | "conversion_renewal"
      | "coupon_redeem"
      | "bounty_payout"
      | "video_stat_sync";
    platform?: string;
    geoCountry?: string;
    deviceType?: "mobile" | "desktop";
    clipId?: string;
    offerId?: string;
    linkId?: string;
    lpId?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): ExperimentWithMetrics | null {
  const exp = db.select().from(experiments).where(eq(experiments.id, id)).get();
  if (!exp) return null;

  const arm = db.select().from(experimentArms).where(eq(experimentArms.id, input.armId)).get();
  if (!arm || arm.experimentId !== id) {
    throw new Error("ARM_NOT_FOUND");
  }

  const addExposures = Math.max(0, input.exposures ?? 0);
  const addConversions = Math.max(0, input.conversions ?? 0);
  const addRevenue = Math.max(0, input.revenueUsd ?? 0);
  const nextExposures = Math.max(arm.impressions + addExposures, arm.conversions + addConversions);
  const nextConversions = arm.conversions + addConversions;
  const nextRevenue = Number((arm.revenueUsd + addRevenue).toFixed(2));
  const priors = computeBetaPriors(nextExposures, nextConversions);

  db.update(experimentArms)
    .set({
      impressions: nextExposures,
      conversions: nextConversions,
      revenueUsd: nextRevenue,
      retentionPct: input.retentionPct ?? arm.retentionPct,
      alpha: priors.alpha,
      beta: priors.beta,
    })
    .where(eq(experimentArms.id, arm.id))
    .run();

  if (input.platform || input.geoCountry || input.deviceType) {
    recordContextualSliceOutcome({
      experimentId: id,
      armId: arm.id,
      context: { platform: input.platform, geoCountry: input.geoCountry, deviceType: input.deviceType },
      exposuresDelta: addExposures,
      conversionsDelta: addConversions,
      revenueUsdDelta: addRevenue,
    });
  }

  if (input.logAttributionEvent) {
    const evtId = `evt_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    const evType = input.eventType || (addConversions > 0 ? "conversion_initial" : "link_click");
    db.insert(attributionEvents)
      .values({
        id: evtId,
        eventType: evType,
        clipId: input.clipId ?? (exp.targetEntityType === "clip" ? exp.targetEntityId : null),
        offerId: input.offerId ?? null,
        linkId: input.linkId ?? (exp.targetEntityType === "cloaked_link" ? exp.targetEntityId : null),
        lpId: input.lpId ?? (exp.targetEntityType === "landing_page" ? exp.targetEntityId : null),
        experimentId: id,
        armId: arm.id,
        subscriberId: null,
        platform: input.platform || "experiment_lab",
        subIdRaw: arm.label,
        amountUsd: Number(addRevenue.toFixed(2)),
        isRecurring: evType === "conversion_renewal",
        isSimulated: false,
        metadataJson: { source: "record_outcome", exposures: addExposures, conversions: addConversions },
        occurredAt: new Date().toISOString(),
      })
      .run();
  }

  writeAuditLog({
    actor,
    action: "experiment_outcome_recorded",
    entityType: "experiment",
    entityId: id,
    status: "executed",
    details: {
      armId: arm.id,
      addExposures,
      addConversions,
      addRevenue,
      userId: userId ?? null,
    },
  });

  return rebalanceExperimentWeights(id);
}
