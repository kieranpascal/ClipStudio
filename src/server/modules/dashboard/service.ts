import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  ContentFormat,
  DashboardActionAlert,
  DashboardKpiMetric,
  DashboardPipelineClipItem,
  DashboardSummaryResponse,
  DataMode,
  LongFormBlueprintRecord,
  PlaybookDomain,
  PublishStatus,
  QaStatus,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  approvalGates,
  attributionEvents,
  backupsManifest,
  clippingBounties,
  clips,
  cloakedLinks,
  emailDeliveries,
  emailSequences,
  experimentArms,
  experiments,
  landingPages,
  longFormBlueprints,
  missions,
  playbookRules,
  researchSignals,
  sponsorsAndMediakit,
  subscribers,
  trainingFeedback,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import {
  buildAiBrainSection,
  buildMoneySection,
  buildSplitTestSection,
  mapGateRow,
  readNumberField,
} from "./aggregators";

export async function getDashboardSummary(
  mode: DataMode
): Promise<DashboardSummaryResponse> {
  const isForecast = mode === "forecast";
  const nowIso = new Date().toISOString();
  const todayPrefix = nowIso.slice(0, 10);

  const clipRows = db.select().from(clips).orderBy(desc(clips.updatedAt)).all();
  const longFormRows = db.select().from(longFormBlueprints).orderBy(desc(longFormBlueprints.updatedAt)).all();
  const offerRows = db.select().from(affiliateOffers).orderBy(desc(affiliateOffers.createdAt)).all();
  const bountyRows = db.select().from(clippingBounties).orderBy(desc(clippingBounties.updatedAt)).all();
  const linkRows = db.select().from(cloakedLinks).all();
  const lpRows = db.select().from(landingPages).all();
  const subscriberRows = db.select().from(subscribers).all();
  const sequenceRows = db.select().from(emailSequences).all();
  const deliveryRows = db.select().from(emailDeliveries).all();
  const sponsorRows = db.select().from(sponsorsAndMediakit).all();
  const experimentRows = db.select().from(experiments).orderBy(desc(experiments.createdAt)).all();
  const armRows = db.select().from(experimentArms).all();
  const eventRows = db.select().from(attributionEvents).all();
  const ruleRows = db.select().from(playbookRules).orderBy(desc(playbookRules.updatedAt)).all();
  const feedbackRows = db.select().from(trainingFeedback).orderBy(desc(trainingFeedback.createdAt)).all();
  const missionRows = db.select().from(missions).orderBy(desc(missions.updatedAt)).all();
  const pendingGateRows = db
    .select()
    .from(approvalGates)
    .where(eq(approvalGates.status, "pending"))
    .orderBy(desc(approvalGates.createdAt))
    .all();
  const signalRows = db.select().from(researchSignals).orderBy(desc(researchSignals.createdAt)).all();
  const backupRows = db.select().from(backupsManifest).orderBy(desc(backupsManifest.createdAt)).all();

  const relevantEvents = isForecast ? eventRows : eventRows.filter((e) => !e.isSimulated);
  const { money, totals } = buildMoneySection({
    isForecast,
    clipsCount: clipRows.length,
    offerRows,
    bountyRows,
    linkRows,
    lpRows,
    subscriberRows,
    sequenceRows,
    deliveryRows,
    sponsorRows,
    relevantEvents,
  });

  const stageCounts = {
    draft: clipRows.filter((c) => c.publishStatus === "draft").length,
    ready: clipRows.filter((c) => c.publishStatus === "ready").length,
    scheduled: clipRows.filter((c) => c.publishStatus === "scheduled").length,
    published: clipRows.filter((c) => c.publishStatus === "published").length,
    longFormTotal: longFormRows.length,
  };

  const pipelineClips: DashboardPipelineClipItem[] = clipRows.map((row) => ({
    id: row.id,
    title: row.title,
    contentFormat: (row.contentFormat as ContentFormat) || "short_video",
    sourcePlatform: row.sourcePlatform,
    niche: row.niche,
    durationSec: row.durationSec,
    qaStatus: (row.qaStatus as QaStatus) || "pending",
    publishStatus: (row.publishStatus as PublishStatus) || "draft",
    scheduledFor: row.scheduledFor,
    views: row.views,
    outlierMultiplier: row.outlierMultiplier,
    clipHealthScore: readNumberField(row.clipHealthJson, ["overallScore", "score", "healthScore"]),
    hookScore: readNumberField(row.hookGradeJson, ["overallScore", "score"]),
    updatedAt: row.updatedAt,
  }));

  const longFormMapped: LongFormBlueprintRecord[] = longFormRows.map((row) => ({
    id: row.id,
    sourceClipId: row.sourceClipId,
    sourceShortTitle: row.sourceShortTitle,
    niche: row.niche,
    longFormTitle: row.longFormTitle,
    targetDurationMin: row.targetDurationMin,
    estLongFormRpmUsd: row.estLongFormRpmUsd,
    chapters: row.chaptersJson ?? null,
    fullScript: row.fullScript,
    shotList: row.shotListJson ?? null,
    voiceoverAssetId: row.voiceoverAssetId,
    sponsorSlotNote: row.sponsorSlotNote,
    linkedOfferId: row.linkedOfferId,
    linkedLpId: row.linkedLpId,
    status: row.status as LongFormBlueprintRecord["status"],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));

  const roiSurges: DashboardActionAlert[] = [];
  for (const clip of clipRows) {
    if ((clip.outlierMultiplier ?? 0) >= 1.15) {
      roiSurges.push({
        id: `surge_${clip.id}`,
        kind: "roi_surge",
        title: `ROI / Outlier Surge: ${clip.title}`,
        detail: `${clip.outlierMultiplier?.toFixed(2)}x baseline (${clip.views.toLocaleString()} views on ${clip.sourcePlatform})`,
        severity: "emerald",
        entityId: clip.id,
        entityType: "clip",
        createdAt: clip.updatedAt,
      });
    }
  }
  for (const sp of sponsorRows) {
    if (sp.avg30dRoiPct >= 15) {
      roiSurges.push({
        id: `sp_surge_${sp.id}`,
        kind: "roi_surge",
        title: `Sponsor +${sp.avg30dRoiPct.toFixed(0)}% ROI: ${sp.brand}`,
        detail: `${sp.dealModel || "Partnership"} · $${sp.estMonthlyUsd.toFixed(0)}/mo est.`,
        severity: "emerald",
        entityId: sp.id,
        entityType: "sponsor",
        createdAt: sp.updatedAt,
      });
    }
  }

  const rivalTriggers: DashboardActionAlert[] = signalRows
    .filter((s) => s.signalType === "competitor_alert" || s.signalType === "competitor_gap")
    .slice(0, 6)
    .map((s) => ({
      id: `rival_${s.id}`,
      kind: "rival_trigger",
      title: s.title,
      detail: `${s.sourceName || "Competitor"} · score ${s.score} · est RPM $${s.estRpmUsd.toFixed(2)}`,
      severity: "amber",
      entityId: s.id,
      entityType: "signal",
      createdAt: s.createdAt,
    }));

  const sponsorBurnAlerts: DashboardActionAlert[] = sponsorRows
    .filter((sp) => sp.recordType === "sponsor_deal" && sp.spendUsd > 0 && sp.avg30dRoiPct < 0)
    .slice(0, 5)
    .map((sp) => ({
      id: `burn_${sp.id}`,
      kind: "sponsor_burn",
      title: `Sponsor Burn Alert: ${sp.brand}`,
      detail: `30d ROI ${sp.avg30dRoiPct.toFixed(1)}% on $${sp.spendUsd.toFixed(0)} spend`,
      severity: "crimson",
      entityId: sp.id,
      entityType: "sponsor",
      createdAt: sp.updatedAt,
    }));

  const splitTest = buildSplitTestSection(experimentRows, armRows);
  const aiBrain = await buildAiBrainSection({
    ruleRows,
    missionRows,
    feedbackRows,
    backupRows,
    pendingApprovalsCount: pendingGateRows.length,
  });

  const kpis: DashboardKpiMetric[] = [
    {
      id: "revenue",
      label: isForecast ? "Projected 30d Revenue" : "Live Attributed Revenue",
      value: isForecast
        ? `$${((money.evergreen.forecastMonthlyMrrUsd || 0) + (money.quickTrendAndBounties.forecastShortTermUsd || 0)).toFixed(2)}`
        : `$${totals.totalRealRevenueUsd.toFixed(2)}`,
      subtext: isForecast
        ? `Live baseline $${totals.totalRealRevenueUsd.toFixed(2)} + modeled pipeline`
        : `${totals.recurringCount} recurring · ${totals.cpaBountyCount} CPA/bounty events`,
      tone: isForecast ? "amber" : "emerald",
      isForecast,
    },
    {
      id: "pipeline",
      label: "Production Pipeline",
      value: `${clipRows.length} clips`,
      subtext: `${stageCounts.ready} ready · ${stageCounts.scheduled} scheduled · ${stageCounts.published} live`,
      tone: "default",
      isForecast: false,
    },
    {
      id: "funnels",
      label: "Funnel & Subscriber Pulse",
      value: `${totals.linkClicks} clicks / ${subscriberRows.length} subs`,
      subtext: `${totals.lpViews} /lp views · ${totals.optinRatePct}% opt-in · ${deliveryRows.length} emails`,
      tone: "emerald",
      isForecast: false,
    },
    {
      id: "gates",
      label: "ASK Gates & SelfMem",
      value: `${pendingGateRows.length} pending`,
      subtext: `${ruleRows.length} Playbook rules · ${splitTest.totalRunning} live tests`,
      tone: pendingGateRows.length > 0 ? "crimson" : "default",
      isForecast: false,
    },
  ];

  return {
    mode,
    generatedAt: nowIso,
    isSimulatedForecast: isForecast,
    forecastDisclaimer: isForecast
      ? "Forecast Simulation active — modeled projections are shown alongside your real SQLite baseline."
      : null,
    command: {
      kpis,
      actionInbox: {
        pendingApprovals: pendingGateRows.map(mapGateRow),
        roiSurges: roiSurges.slice(0, 6),
        rivalTriggers,
        sponsorBurnAlerts,
      },
      todaysPulse: {
        clipsUpdatedToday: clipRows.filter((c) => c.updatedAt.startsWith(todayPrefix)).length,
        publishedCount: stageCounts.published,
        readyCount: stageCounts.ready,
        scheduledCount: stageCounts.scheduled,
        draftsCount: stageCounts.draft,
        linkClicks: totals.linkClicks,
        lpViews: totals.lpViews,
        optins: totals.optins,
        emailDeliveries: deliveryRows.length,
        activeSignals: signalRows.filter(
          (s) => s.status === "active" || s.status === "inbox" || s.status === "shortlisted"
        ).length,
      },
    },
    pipeline: { clips: pipelineClips, longForm: longFormMapped, stageCounts },
    money,
    splitTest,
    aiBrain,
  };
}

export function quickUpdateClipStatus(
  clipId: string,
  patch: { publishStatus?: PublishStatus; qaStatus?: QaStatus; scheduledFor?: string | null },
  userId?: string
): { id: string; publishStatus: string; qaStatus: string; updatedAt: string } | null {
  const existing = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextPublishStatus = patch.publishStatus ?? existing.publishStatus;
  const nextQaStatus = patch.qaStatus ?? existing.qaStatus;

  db.update(clips)
    .set({
      publishStatus: nextPublishStatus,
      qaStatus: nextQaStatus,
      scheduledFor: patch.scheduledFor !== undefined ? patch.scheduledFor : existing.scheduledFor,
      publishedAt: nextPublishStatus === "published" && !existing.publishedAt ? now : existing.publishedAt,
      updatedAt: now,
    })
    .where(eq(clips.id, clipId))
    .run();

  writeAuditLog({
    actor: "user",
    action: "clip_status_promoted",
    entityType: "clip",
    entityId: clipId,
    status: "executed",
    details: { publishStatus: nextPublishStatus, qaStatus: nextQaStatus, userId: userId ?? null },
  });

  return { id: clipId, publishStatus: nextPublishStatus, qaStatus: nextQaStatus, updatedAt: now };
}

export function promoteExperimentWinner(
  experimentId: string,
  input: { armId?: string; ruleText?: string },
  userId?: string
): { experimentId: string; winnerArmId: string; ruleId: string; ruleText: string } | null {
  const exp = db.select().from(experiments).where(eq(experiments.id, experimentId)).get();
  if (!exp) return null;

  const arms = db.select().from(experimentArms).where(eq(experimentArms.experimentId, experimentId)).all();
  let winningArm = input.armId ? arms.find((a) => a.id === input.armId) : undefined;
  if (!winningArm && arms.length > 0) {
    winningArm = [...arms].sort((a, b) => {
      const rateA = a.impressions > 0 ? a.conversions / a.impressions : a.trafficWeightPct / 100;
      const rateB = b.impressions > 0 ? b.conversions / b.impressions : b.trafficWeightPct / 100;
      return rateB - rateA;
    })[0];
  }

  const now = new Date().toISOString();
  const ruleId = `pbr_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const domainMap: Record<string, PlaybookDomain> = {
    hook: "hook",
    trial_reel: "hook",
    cta_placement: "cta_placement",
    landing_page: "landing_page",
    cloaked_link: "affiliate_offer",
    email_subject: "email_subject",
  };
  const domain: PlaybookDomain = domainMap[exp.stage] || "hook";
  const ruleText = input.ruleText || `[${exp.stage}] Winning arm "${winningArm?.label || exp.name}" (${exp.name})`;

  db.insert(playbookRules)
    .values({
      id: ruleId,
      domain,
      niche: exp.niche,
      platform: null,
      ruleText,
      isAntiPattern: false,
      confidenceScore: Math.min(0.99, Math.max(0.75, (exp.confidencePct || 85) / 100)),
      sampleSize: Math.max(1, winningArm?.impressions || 1),
      liftPct: 0,
      status: "proven_winner",
      rationale: `Promoted from experiment "${exp.name}" (${exp.id})`,
      supersedesId: null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  db.update(experiments)
    .set({ status: "winner_locked", winnerArmId: winningArm?.id ?? exp.winnerArmId, promotedRuleId: ruleId })
    .where(eq(experiments.id, experimentId))
    .run();

  writeAuditLog({
    actor: "user",
    action: "experiment_winner_promoted",
    entityType: "experiment",
    entityId: experimentId,
    status: "executed",
    details: { winnerArmId: winningArm?.id ?? null, ruleId, ruleText, userId: userId ?? null },
  });

  return { experimentId, winnerArmId: winningArm?.id ?? "", ruleId, ruleText };
}
