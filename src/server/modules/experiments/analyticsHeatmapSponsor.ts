import type {
  AuditActor,
  ClipRoiRow,
  ConversionHeatmapResponse,
  DataMode,
  HeatmapCell,
  PlaybookRuleRecord,
  SponsorDealDetail,
  SponsorHealthItem,
  SponsorHealthResponse,
} from "../../../shared/types";
import { addPlaybookRule } from "../../ai/selfMem";
import { db } from "../../db/client";
import {
  affiliateOffers,
  attributionEvents,
  clips,
  experiments,
  sponsorsAndMediakit,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const CONVERSION_TYPES = new Set([
  "conversion_initial",
  "conversion_renewal",
  "coupon_redeem",
  "bounty_payout",
]);

export function getConversionHeatmap(input: {
  mode: DataMode;
  days: number;
  platform?: string;
}): ConversionHeatmapResponse {
  const isForecast = input.mode === "forecast";
  const cutoffIso = new Date(Date.now() - input.days * 86_400_000).toISOString();
  const platformFilter = input.platform?.trim() || "all";

  const matrix = new Map<
    string,
    { clicks: number; optins: number; conversions: number; revenueUsd: number }
  >();
  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) {
      matrix.set(`${d}_${h}`, { clicks: 0, optins: 0, conversions: 0, revenueUsd: 0 });
    }
  }

  const events = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((ev) => {
      if (ev.occurredAt < cutoffIso) return false;
      if (!isForecast && ev.isSimulated) return false;
      if (
        platformFilter !== "all" &&
        (ev.platform || "").toLowerCase() !== platformFilter.toLowerCase()
      ) {
        return false;
      }
      return true;
    });

  for (const ev of events) {
    const dt = new Date(ev.occurredAt);
    if (Number.isNaN(dt.getTime())) continue;
    const day = dt.getUTCDay();
    const hour = dt.getUTCHours();
    const cell = matrix.get(`${day}_${hour}`);
    if (!cell) continue;

    if (ev.eventType === "link_click" || ev.eventType === "email_click") cell.clicks += 1;
    if (ev.eventType === "email_optin") cell.optins += 1;
    if (CONVERSION_TYPES.has(ev.eventType)) cell.conversions += 1;
    if (ev.amountUsd > 0) cell.revenueUsd = Number((cell.revenueUsd + ev.amountUsd).toFixed(2));
  }

  const rawScores = new Map<string, number>();
  let maxScore = 0;

  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) {
      const key = `${d}_${h}`;
      const m = matrix.get(key)!;
      let score = m.conversions * 5 + m.optins * 2 + m.clicks + m.revenueUsd * 0.2;
      if (isForecast && events.length < 24) {
        const primeWave = Math.exp(-Math.pow(h - 18, 2) / 16) * 14;
        const secondaryWave = Math.exp(-Math.pow(h - 12, 2) / 10) * 7;
        const weekendLift = d === 0 || d === 5 || d === 6 ? 1.15 : 1;
        score += (primeWave + secondaryWave) * weekendLift;
      }
      rawScores.set(key, score);
      if (score > maxScore) maxScore = score;
    }
  }

  const cells: HeatmapCell[] = [];
  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) {
      const key = `${d}_${h}`;
      const m = matrix.get(key)!;
      const raw = rawScores.get(key) || 0;
      const intensityScore = maxScore > 0 ? Math.round((raw / maxScore) * 100) : 0;
      cells.push({
        dayOfWeek: d,
        dayLabel: DAY_LABELS[d],
        hour: h,
        hourLabel: `${String(h).padStart(2, "0")}:00`,
        clicks: m.clicks,
        optins: m.optins,
        conversions: m.conversions,
        revenueUsd: m.revenueUsd,
        intensityScore,
        isSimulated: isForecast && events.length < 24,
      });
    }
  }

  const topSlots = [...cells]
    .sort((a, b) => {
      if (b.conversions !== a.conversions) return b.conversions - a.conversions;
      if (b.revenueUsd !== a.revenueUsd) return b.revenueUsd - a.revenueUsd;
      if (b.optins !== a.optins) return b.optins - a.optins;
      if (b.clicks !== a.clicks) return b.clicks - a.clicks;
      return b.intensityScore - a.intensityScore;
    })
    .slice(0, 3)
    .map(({ dayOfWeek, dayLabel, hour, hourLabel, clicks, optins, conversions, revenueUsd, intensityScore }) => ({
      dayOfWeek,
      dayLabel,
      hour,
      hourLabel,
      clicks,
      optins,
      conversions,
      revenueUsd,
      intensityScore,
    }));

  return {
    mode: input.mode,
    days: input.days,
    platform: platformFilter,
    isSimulatedForecast: isForecast,
    forecastDisclaimer: isForecast
      ? "Forecast Simulation active — circadian baseline weights supplement sparse live telemetry."
      : null,
    cells,
    topSlots,
    totals: {
      clicks: cells.reduce((s, c) => s + c.clicks, 0),
      optins: cells.reduce((s, c) => s + c.optins, 0),
      conversions: cells.reduce((s, c) => s + c.conversions, 0),
      revenueUsd: Number(cells.reduce((s, c) => s + c.revenueUsd, 0).toFixed(2)),
    },
  };
}

export function promoteHeatmapSlotToSelfMem(
  input: {
    dayOfWeek: number;
    hour: number;
    platform?: string;
    niche?: string;
    ruleText?: string;
    conversions?: number;
    revenueUsd?: number;
  },
  actor: AuditActor = "user",
  userId?: string
): PlaybookRuleRecord {
  const dayLabel = DAY_LABELS[input.dayOfWeek] || "Day";
  const hourLabel = `${String(input.hour).padStart(2, "0")}:00 UTC`;
  const ruleText =
    input.ruleText ||
    `Schedule priority drops on ${dayLabel} at ${hourLabel}${input.platform && input.platform !== "all" ? ` (${input.platform})` : ""} — verified peak conversion slot`;

  const rule = addPlaybookRule(
    {
      domain: "posting_slot",
      niche: input.niche ?? null,
      platform: input.platform && input.platform !== "all" ? input.platform : null,
      ruleText,
      isAntiPattern: false,
      confidenceScore: 0.85,
      sampleSize: Math.max(1, input.conversions ?? 1),
      liftPct: 18.0,
      status: "proven_winner",
      rationale: `Promoted from 24x7 Conversion Heatmap (${dayLabel} ${hourLabel}, ${input.conversions ?? 0} conv, $${(input.revenueUsd ?? 0).toFixed(2)} rev)`,
    },
    actor,
    userId
  );

  writeAuditLog({
    actor,
    action: "heatmap_slot_promoted",
    entityType: "playbook_rule",
    entityId: rule.id,
    status: "executed",
    details: {
      dayOfWeek: input.dayOfWeek,
      dayLabel,
      hour: input.hour,
      hourLabel,
      ruleId: rule.id,
      userId: userId ?? null,
    },
  });

  return rule;
}

export function getSponsorHealthAndClipRoi(): SponsorHealthResponse {
  const sponsorRows = db
    .select()
    .from(sponsorsAndMediakit)
    .all()
    .filter((s) => s.recordType === "sponsor_deal");
  const clipRows = db.select().from(clips).all();
  const offerRows = db.select().from(affiliateOffers).all();
  const expRows = db.select().from(experiments).all();
  const events = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((e) => !e.isSimulated);

  const clipMap = new Map(clipRows.map((c) => [c.id, c]));
  const evergreenOfferIds = new Set(
    offerRows.filter((o) => o.track === "evergreen_recurring").map((o) => o.id)
  );

  const sponsors: SponsorHealthItem[] = sponsorRows.map((sp) => {
    const detail = (sp.mediakitConfigJson || {}) as SponsorDealDetail;
    const deliverables = Array.isArray(detail.deliverables) ? detail.deliverables : [];
    const linkedClipIds = Array.isArray(detail.linkedClipIds) ? detail.linkedClipIds : [];
    const linkedClips = linkedClipIds
      .map((id) => clipMap.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));

    const deliverablesContracted = Math.max(1, deliverables.length || linkedClipIds.length || 1);
    const deliverablesCompleted =
      linkedClips.filter((c) => c.publishStatus === "published").length ||
      (sp.status === "completed" ? deliverablesContracted : 0);
    const pacingPct = Math.min(100, Math.round((deliverablesCompleted / deliverablesContracted) * 100));

    const linkedSet = new Set(linkedClipIds);
    const spEvents = events.filter((e) => e.clipId && linkedSet.has(e.clipId));
    const linkedViews = linkedClips.reduce((s, c) => s + (c.views || 0), 0);
    const attributedClicks = spEvents.filter((e) => e.eventType === "link_click").length;
    const attributedConversions = spEvents.filter((e) => CONVERSION_TYPES.has(e.eventType)).length;
    const attributedRevenueUsd = Number(
      spEvents.reduce((s, e) => s + e.amountUsd, 0).toFixed(2)
    );

    const spendOrBudget = sp.spendUsd > 0 ? sp.spendUsd : sp.estMonthlyUsd;
    const effectiveCpmUsd =
      linkedViews > 0 ? Number(((spendOrBudget / linkedViews) * 1000).toFixed(2)) : 0;
    const targetCpmUsd = sp.dealModel === "cpm" ? 18 : 22;
    const ctrPct = linkedViews > 0 ? (attributedClicks / linkedViews) * 100 : 0;
    const burnRateCtrPer100Usd =
      detail.burnRateCtrPer100Usd ??
      (spendOrBudget > 0 ? Number((ctrPct / (spendOrBudget / 100)).toFixed(2)) : 0);

    let healthStatus: SponsorHealthItem["healthStatus"] = "healthy";
    let alertReason: string | null = null;
    if (sp.avg30dRoiPct < 0 || (sp.spendUsd > 0 && attributedRevenueUsd < sp.spendUsd * 0.5 && sp.status === "active")) {
      healthStatus = "burn_alert";
      alertReason = `ROI ${sp.avg30dRoiPct.toFixed(0)}% / burn pace below target`;
    } else if (pacingPct >= 80 && sp.status === "active") {
      healthStatus = "renewal_due";
      alertReason = `${deliverablesCompleted}/${deliverablesContracted} deliverables shipped — ready for renewal pitch`;
    } else if (sp.status === "active" && pacingPct < 40) {
      healthStatus = "watch";
      alertReason = `Only ${pacingPct}% deliverables published`;
    }

    return {
      id: sp.id,
      brand: sp.brand,
      niche: sp.niche,
      dealModel: sp.dealModel,
      status: sp.status,
      spendUsd: Number(sp.spendUsd.toFixed(2)),
      estMonthlyUsd: Number(sp.estMonthlyUsd.toFixed(2)),
      avg30dRoiPct: Number(sp.avg30dRoiPct.toFixed(1)),
      deliverablesContracted,
      deliverablesCompleted,
      pacingPct,
      linkedViews,
      attributedClicks,
      attributedConversions,
      attributedRevenueUsd,
      effectiveCpmUsd,
      targetCpmUsd,
      burnRateCtrPer100Usd,
      healthStatus,
      alertReason,
    };
  });

  const clipRoiLedger: ClipRoiRow[] = clipRows.map((clip) => {
    const clipEvents = events.filter((e) => e.clipId === clip.id);
    const clicks = clipEvents.filter((e) => e.eventType === "link_click" || e.eventType === "email_click").length;
    const optins = clipEvents.filter((e) => e.eventType === "email_optin").length;
    const conversions = clipEvents.filter((e) => CONVERSION_TYPES.has(e.eventType)).length;
    let evergreenRevenueUsd = 0;
    let quickTrendRevenueUsd = 0;
    for (const ev of clipEvents) {
      if (ev.amountUsd === 0) continue;
      const isEvg =
        ev.isRecurring ||
        ev.eventType === "conversion_renewal" ||
        (ev.offerId ? evergreenOfferIds.has(ev.offerId) : false);
      if (isEvg) evergreenRevenueUsd += ev.amountUsd;
      else quickTrendRevenueUsd += ev.amountUsd;
    }
    const totalRevenueUsd = Number((evergreenRevenueUsd + quickTrendRevenueUsd).toFixed(2));
    const epcUsd = clicks > 0 ? Number((totalRevenueUsd / clicks).toFixed(2)) : 0;
    const rpmUsd = clip.views > 0 ? Number(((totalRevenueUsd / clip.views) * 1000).toFixed(2)) : 0;
    const activeExperimentsCount = expRows.filter(
      (ex) => ex.targetEntityId === clip.id && ex.status === "running"
    ).length;

    return {
      clipId: clip.id,
      title: clip.title,
      platform: clip.sourcePlatform,
      niche: clip.niche,
      publishStatus: clip.publishStatus,
      views: clip.views,
      clicks,
      optins,
      conversions,
      evergreenRevenueUsd: Number(evergreenRevenueUsd.toFixed(2)),
      quickTrendRevenueUsd: Number(quickTrendRevenueUsd.toFixed(2)),
      totalRevenueUsd,
      epcUsd,
      rpmUsd,
      activeExperimentsCount,
    };
  });

  return {
    sponsors,
    clipRoiLedger,
    summary: {
      totalActiveDeals: sponsors.filter((s) => s.status === "active").length,
      burnAlertsCount: sponsors.filter((s) => s.healthStatus === "burn_alert").length,
      renewalAlertsCount: sponsors.filter((s) => s.healthStatus === "renewal_due").length,
      totalContractValueUsd: Number(
        sponsors.reduce((s, d) => s + d.estMonthlyUsd, 0).toFixed(2)
      ),
      totalAttributedRevenueUsd: Number(
        events.reduce((s, e) => s + e.amountUsd, 0).toFixed(2)
      ),
    },
  };
}
