import type {
  AffiliateOfferRecord,
  ApprovalGateRecord,
  BackupManifestRecord,
  DashboardAttributionLink,
  DashboardAttributionNode,
  DashboardExperimentWithArms,
  DashboardSummaryResponse,
  ExperimentArmRecord,
  PlaybookDomain,
  PlaybookRuleRecord,
  PlaybookRuleStatus,
  SponsorMediaKitRecord,
  TrainingFeedbackRecord,
} from "../../../shared/types";
import {
  checkLmStudioHealth,
  getComputeConfig,
  getMonthlySpendUsd,
  hasGeminiApiKey,
} from "../../ai/router";
import { isWalEnabled } from "../../db/client";
import type {
  affiliateOffers,
  approvalGates,
  attributionEvents,
  backupsManifest,
  clippingBounties,
  cloakedLinks,
  emailDeliveries,
  emailSequences,
  experimentArms,
  experiments,
  landingPages,
  missions,
  playbookRules,
  sponsorsAndMediakit,
  subscribers,
  trainingFeedback,
} from "../../db/schema";

export function readNumberField(
  obj: Record<string, unknown> | null | undefined,
  keys: string[]
): number | null {
  if (!obj) return null;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
  }
  return null;
}

export function mapGateRow(
  row: typeof approvalGates.$inferSelect
): ApprovalGateRecord {
  return {
    id: row.id,
    missionId: row.missionId,
    copilotThreadId: row.copilotThreadId,
    toolName: row.toolName,
    toolArgs: row.toolArgsJson ?? null,
    previewSummary: row.previewSummary,
    estCostUsd: row.estCostUsd,
    status: row.status as ApprovalGateRecord["status"],
    resolvedAt: row.resolvedAt,
    createdAt: row.createdAt,
  };
}

function mapOffer(row: typeof affiliateOffers.$inferSelect): AffiliateOfferRecord {
  return {
    id: row.id,
    partnerName: row.partnerName,
    niche: row.niche,
    track: row.track as AffiliateOfferRecord["track"],
    payoutModel: row.payoutModel as AffiliateOfferRecord["payoutModel"],
    offerHook: row.offerHook,
    destinationUrl: row.destinationUrl,
    commissionPct: row.commissionPct,
    cookieDays: row.cookieDays,
    estEpcUsd: row.estEpcUsd,
    est12mLtvUsd: row.est12mLtvUsd,
    estLifetimeLtvUsd: row.estLifetimeLtvUsd,
    trendDecayHours: row.trendDecayHours,
    couponCode: row.couponCode,
    amazonAsin: row.amazonAsin,
    tiktokShopSku: row.tiktokShopSku,
    bountyPoolUsd: row.bountyPoolUsd,
    bountyCpmUsd: row.bountyCpmUsd,
    bountyMaxPayoutUsd: row.bountyMaxPayoutUsd,
    bountyRequirements: row.bountyRequirementsJson ?? null,
    status: row.status as AffiliateOfferRecord["status"],
    createdAt: row.createdAt,
  };
}

export function buildMoneySection(input: {
  isForecast: boolean;
  clipsCount: number;
  offerRows: Array<typeof affiliateOffers.$inferSelect>;
  bountyRows?: Array<typeof clippingBounties.$inferSelect>;
  linkRows: Array<typeof cloakedLinks.$inferSelect>;
  lpRows: Array<typeof landingPages.$inferSelect>;
  subscriberRows: Array<typeof subscribers.$inferSelect>;
  sequenceRows: Array<typeof emailSequences.$inferSelect>;
  deliveryRows: Array<typeof emailDeliveries.$inferSelect>;
  sponsorRows: Array<typeof sponsorsAndMediakit.$inferSelect>;
  relevantEvents: Array<typeof attributionEvents.$inferSelect>;
}): {
  money: DashboardSummaryResponse["money"];
  totals: {
    totalRealRevenueUsd: number;
    recurringCount: number;
    cpaBountyCount: number;
    linkClicks: number;
    lpViews: number;
    optins: number;
    optinRatePct: number;
  };
} {
  const { isForecast, clipsCount, offerRows, bountyRows = [], linkRows, lpRows, subscriberRows, sequenceRows, deliveryRows, sponsorRows, relevantEvents } = input;
  const linkClicks = relevantEvents.filter((e) => e.eventType === "link_click").length;
  const lpViews = relevantEvents.filter((e) => e.eventType === "lp_view").length;
  const optins = relevantEvents.filter((e) => e.eventType === "email_optin").length;

  const evergreenOffers = offerRows.filter((o) => o.track === "evergreen_recurring").map(mapOffer);
  const quickAndBountyOffers = offerRows.filter((o) => o.track !== "evergreen_recurring").map(mapOffer);

  const evergreenOfferIds = new Set(evergreenOffers.map((o) => o.id));
  const recurringEvents = relevantEvents.filter(
    (e) =>
      (e.eventType === "conversion_initial" ||
        e.eventType === "conversion_renewal" ||
        e.eventType === "conversion_clawback" ||
        e.isRecurring) &&
      (!e.offerId || evergreenOfferIds.has(e.offerId) || e.isRecurring)
  );
  const cpaBountyEvents = relevantEvents.filter(
    (e) =>
      e.eventType === "bounty_payout" ||
      e.eventType === "coupon_redeem" ||
      e.eventType === "commerce_tag_click" ||
      (e.eventType === "conversion_initial" && !e.isRecurring && e.offerId && !evergreenOfferIds.has(e.offerId))
  );

  const evergreenRevenueUsd = Number(recurringEvents.reduce((sum, e) => sum + e.amountUsd, 0).toFixed(2));
  const quickRevenueUsd = Number(cpaBountyEvents.reduce((sum, e) => sum + e.amountUsd, 0).toFixed(2));
  const totalRealRevenueUsd = Number((evergreenRevenueUsd + quickRevenueUsd).toFixed(2));

  const avgEst12mLtvUsd = evergreenOffers.length
    ? Number((evergreenOffers.reduce((s, o) => s + o.est12mLtvUsd, 0) / evergreenOffers.length).toFixed(2))
    : 0;
  const avgEstLifetimeLtvUsd = evergreenOffers.length
    ? Number((evergreenOffers.reduce((s, o) => s + o.estLifetimeLtvUsd, 0) / evergreenOffers.length).toFixed(2))
    : 0;

  const totalBountyPoolUsd = Number(
    (
      quickAndBountyOffers.reduce((sum, o) => sum + (o.bountyPoolUsd || 0), 0) +
      bountyRows.reduce((sum, b) => sum + (b.totalBudgetUsd || 0), 0)
    ).toFixed(2)
  );

  const forecastMonthlyMrrUsd = isForecast
    ? Number((evergreenRevenueUsd + evergreenOffers.reduce((sum, o) => sum + Math.max(o.estEpcUsd, 1.5) * 40, 0)).toFixed(2))
    : null;
  const forecastShortTermUsd = isForecast
    ? Number((quickRevenueUsd + quickAndBountyOffers.reduce((sum, o) => sum + (o.bountyMaxPayoutUsd || o.estEpcUsd * 50 || 120), 0)).toFixed(2))
    : null;

  const optinRatePct = lpViews > 0 ? Number(((optins / lpViews) * 100).toFixed(1)) : 0;
  const emailOpensCount = deliveryRows.filter((d) => Boolean(d.openedAt)).length;
  const emailClicksCount = deliveryRows.filter((d) => Boolean(d.clickedAt)).length;

  const simTraffic = isForecast ? Math.max(clipsCount * 120, 240) : 0;
  const flowClicks = isForecast ? Math.max(linkClicks, Math.round(simTraffic * 0.14)) : linkClicks;
  const flowOptins = isForecast ? Math.max(optins, Math.round(flowClicks * 0.28)) : optins;
  const realConvCount = recurringEvents.length + cpaBountyEvents.length;
  const flowConversions = isForecast ? Math.max(realConvCount, Math.round(flowOptins * 0.18)) : realConvCount;

  const nodes: DashboardAttributionNode[] = [
    { id: "clips", label: "Clips & Carousels", stage: "content", value: clipsCount, isSimulated: false },
    { id: "go", label: "/go Link Clicks", stage: "link", value: flowClicks, isSimulated: isForecast && flowClicks > linkClicks },
    { id: "lp", label: "/lp Opt-Ins", stage: "page", value: flowOptins, isSimulated: isForecast && flowOptins > optins },
    { id: "conv", label: "Attributed Conversions", stage: "conversion", value: flowConversions, isSimulated: isForecast && flowConversions > realConvCount },
  ];

  const links: DashboardAttributionLink[] = [
    { source: "clips", target: "go", value: flowClicks, isSimulated: isForecast && flowClicks > linkClicks },
    { source: "go", target: "lp", value: flowOptins, isSimulated: isForecast && flowOptins > optins },
    { source: "lp", target: "conv", value: flowConversions, isSimulated: isForecast && flowConversions > realConvCount },
  ];

  return {
    money: {
      evergreen: {
        offersCount: evergreenOffers.length,
        offers: evergreenOffers,
        realRevenueUsd: evergreenRevenueUsd,
        recurringConversions: recurringEvents.length,
        avgEst12mLtvUsd,
        avgEstLifetimeLtvUsd,
        forecastMonthlyMrrUsd,
      },
      quickTrendAndBounties: {
        offersCount: quickAndBountyOffers.length + bountyRows.length,
        bountiesCount:
          quickAndBountyOffers.filter((o) => o.track === "clipping_bounty").length +
          bountyRows.length,
        offers: quickAndBountyOffers,
        realRevenueUsd: quickRevenueUsd,
        cpaAndBountyConversions: cpaBountyEvents.length,
        totalBountyPoolUsd,
        forecastShortTermUsd,
      },
      funnelMetrics: {
        cloakedLinksCount: linkRows.length,
        activeLandingPagesCount: lpRows.filter((lp) => lp.active).length,
        totalLinkClicks: linkClicks,
        totalLpViews: lpViews,
        totalOptins: optins,
        totalSubscribers: subscriberRows.length,
        optinRatePct,
        emailSequencesCount: sequenceRows.length,
        emailDeliveriesCount: deliveryRows.length,
        emailOpensCount,
        emailClicksCount,
      },
      sponsors: sponsorRows.map((sp) => ({
        id: sp.id,
        recordType: sp.recordType as SponsorMediaKitRecord["recordType"],
        brand: sp.brand,
        niche: sp.niche,
        dealModel: sp.dealModel,
        spendUsd: sp.spendUsd,
        estMonthlyUsd: sp.estMonthlyUsd,
        avg30dRoiPct: sp.avg30dRoiPct,
        ctaHook: sp.ctaHook,
        status: sp.status,
        mediakitConfig: sp.mediakitConfigJson ?? null,
        updatedAt: sp.updatedAt,
      })),
      attributionFlow: { nodes, links },
    },
    totals: {
      totalRealRevenueUsd,
      recurringCount: recurringEvents.length,
      cpaBountyCount: cpaBountyEvents.length,
      linkClicks,
      lpViews,
      optins,
      optinRatePct,
    },
  };
}

export function buildSplitTestSection(
  experimentRows: Array<typeof experiments.$inferSelect>,
  armRows: Array<typeof experimentArms.$inferSelect>
): DashboardSummaryResponse["splitTest"] {
  const armsByExp = new Map<string, ExperimentArmRecord[]>();
  for (const arm of armRows) {
    const list = armsByExp.get(arm.experimentId) || [];
    list.push({
      id: arm.id,
      experimentId: arm.experimentId,
      label: arm.label,
      payload: arm.payloadJson ?? null,
      alpha: arm.alpha,
      beta: arm.beta,
      trafficWeightPct: arm.trafficWeightPct,
      impressions: arm.impressions,
      conversions: arm.conversions,
      revenueUsd: arm.revenueUsd,
      retentionPct: arm.retentionPct,
    });
    armsByExp.set(arm.experimentId, list);
  }

  const mapped: DashboardExperimentWithArms[] = experimentRows.map((exp) => ({
    id: exp.id,
    name: exp.name,
    stage: exp.stage as DashboardExperimentWithArms["stage"],
    strategy: exp.strategy as DashboardExperimentWithArms["strategy"],
    niche: exp.niche,
    status: exp.status as DashboardExperimentWithArms["status"],
    winnerArmId: exp.winnerArmId,
    confidencePct: exp.confidencePct,
    promotedRuleId: exp.promotedRuleId,
    createdAt: exp.createdAt,
    arms: armsByExp.get(exp.id) || [],
  }));

  const stageBreakdown: Record<string, number> = {};
  for (const exp of experimentRows) {
    stageBreakdown[exp.stage] = (stageBreakdown[exp.stage] || 0) + 1;
  }

  return {
    experiments: mapped,
    stageBreakdown,
    totalRunning: experimentRows.filter((e) => e.status === "running").length,
    totalWinnerLocked: experimentRows.filter(
      (e) => e.status === "winner_locked" || e.status === "completed"
    ).length,
    promotedCount: experimentRows.filter((e) => Boolean(e.promotedRuleId)).length,
  };
}

export async function buildAiBrainSection(input: {
  ruleRows: Array<typeof playbookRules.$inferSelect>;
  missionRows: Array<typeof missions.$inferSelect>;
  feedbackRows: Array<typeof trainingFeedback.$inferSelect>;
  backupRows: Array<typeof backupsManifest.$inferSelect>;
  pendingApprovalsCount: number;
}): Promise<DashboardSummaryResponse["aiBrain"]> {
  const { ruleRows, missionRows, feedbackRows, backupRows, pendingApprovalsCount } = input;
  const mappedRules: PlaybookRuleRecord[] = ruleRows.map((r) => ({
    id: r.id,
    domain: r.domain as PlaybookDomain,
    niche: r.niche,
    platform: r.platform,
    ruleText: r.ruleText,
    isAntiPattern: r.isAntiPattern,
    confidenceScore: r.confidenceScore,
    sampleSize: r.sampleSize,
    liftPct: r.liftPct,
    status: r.status as PlaybookRuleStatus,
    rationale: r.rationale,
    supersedesId: r.supersedesId,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));

  const counts: Record<string, number> = {};
  const items: TrainingFeedbackRecord[] = feedbackRows.slice(0, 20).map((f) => {
    counts[f.entryType] = (counts[f.entryType] || 0) + 1;
    return {
      id: f.id,
      entryType: f.entryType as TrainingFeedbackRecord["entryType"],
      domain: f.domain,
      niche: f.niche,
      sourceRefId: f.sourceRefId,
      contentText: f.contentText,
      userNote: f.userNote,
      draftReply: f.draftReply,
      processedIntoRuleId: f.processedIntoRuleId,
      createdAt: f.createdAt,
    };
  });

  const lmHealth = await checkLmStudioHealth();
  const computeCfg = getComputeConfig();
  const latestBackupRow = backupRows[0] ?? null;
  const latestBackup: BackupManifestRecord | null = latestBackupRow
    ? {
        id: latestBackupRow.id,
        backupType: latestBackupRow.backupType as BackupManifestRecord["backupType"],
        filePath: latestBackupRow.filePath,
        sizeBytes: latestBackupRow.sizeBytes,
        sha256: latestBackupRow.sha256,
        notes: latestBackupRow.notes,
        createdAt: latestBackupRow.createdAt,
      }
    : null;

  return {
    playbookSummary: {
      total: mappedRules.length,
      provenWinners: mappedRules.filter((r) => r.status === "proven_winner").length,
      testing: mappedRules.filter((r) => r.status === "testing").length,
      hypotheses: mappedRules.filter((r) => r.status === "hypothesis").length,
      retired: mappedRules.filter((r) => r.status === "retired_fatigued").length,
      antiPatterns: mappedRules.filter((r) => r.isAntiPattern).length,
      recentChanges: mappedRules.slice(0, 8),
    },
    missions: missionRows.map((m) => ({
      id: m.id,
      prompt: m.prompt,
      nicheFocus: m.nicheFocus,
      autonomyMode: m.autonomyMode,
      status: m.status,
      currentStageIndex: m.currentStageIndex,
      totalStages: 12,
      updatedAt: m.updatedAt,
    })),
    feedbackStream: { items, counts },
    systemHealth: {
      sqliteWalMode: isWalEnabled(),
      lmStudioConfigured: lmHealth.configured,
      lmStudioEndpoint: lmHealth.endpoint,
      lmStudioReachable: lmHealth.reachable,
      geminiKeyConfigured: hasGeminiApiKey(),
      activeComputeTier: computeCfg.defaultTier,
      monthlySpendUsd: getMonthlySpendUsd(),
      monthlySpendCapUsd: computeCfg.monthlySpendCapUsd,
      latestBackup,
      backupsCount: backupRows.length,
      pendingApprovalsCount,
    },
  };
}
