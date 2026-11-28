import { eq } from "drizzle-orm";
import type {
  CapitalAllocationTag,
  MorningBriefingResponse,
  PortfolioAllocationRow,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  approvalGates,
  attributionEvents,
  clips,
} from "../../db/schema";
import { getDaemonConfig, listDaemonRuns } from "./daemonService";
import { computeEvMatrix } from "./evMatrixService";
import { getWatchdogStatus } from "./watchdogService";

function round2(n: number): number {
  return Number(n.toFixed(2));
}

const REVENUE_EVENT_TYPES = new Set([
  "conversion_initial",
  "conversion_renewal",
  "coupon_redeem",
  "bounty_payout",
]);

export function getMorningCeoBriefing(): MorningBriefingResponse {
  const pendingGates = db
    .select()
    .from(approvalGates)
    .where(eq(approvalGates.status, "pending"))
    .all();

  const watchdog = getWatchdogStatus();
  const daemonConfig = getDaemonConfig();
  const recentRuns = listDaemonRuns(5);
  const latestDaemonRun = recentRuns[0] ?? null;
  const evMatrix = computeEvMatrix({ limit: 15 });
  const topEvPlays = evMatrix.plays.slice(0, 3);

  const allClips = db.select().from(clips).all();
  const allOffers = db.select().from(affiliateOffers).all();
  const realEvents = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((e) => !e.isSimulated);

  const offerById = new Map(allOffers.map((o) => [o.id, o]));
  const clipById = new Map(allClips.map((c) => [c.id, c]));

  const niches = new Set<string>();
  for (const c of allClips) {
    if (c.niche?.trim()) niches.add(c.niche.trim());
  }
  for (const o of allOffers) {
    if (o.niche?.trim()) niches.add(o.niche.trim());
  }
  if (niches.size === 0) niches.add("tech-ai");

  const rawRows: Array<Omit<PortfolioAllocationRow, "allocationTag" | "rationale">> = [];
  for (const niche of niches) {
    const nicheClips = allClips.filter((c) => (c.niche || "tech-ai") === niche);
    const nicheOffers = allOffers.filter((o) => (o.niche || "tech-ai") === niche);

    let realRevenueUsd = 0;
    for (const ev of realEvents) {
      const evOffer = ev.offerId ? offerById.get(ev.offerId) : null;
      const evClip = ev.clipId ? clipById.get(ev.clipId) : null;
      const evNiche = evOffer?.niche || evClip?.niche || "tech-ai";
      if (evNiche !== niche) continue;
      if (REVENUE_EVENT_TYPES.has(ev.eventType)) {
        realRevenueUsd += ev.amountUsd;
      } else if (ev.eventType === "conversion_clawback") {
        realRevenueUsd -= ev.amountUsd;
      }
    }
    realRevenueUsd = round2(Math.max(0, realRevenueUsd));

    const clipsProduced = nicheClips.length;
    const estProductionHours = round2(Math.max(0.75, clipsProduced * 0.75));
    const netDollarsPerHour = round2(realRevenueUsd / estProductionHours);

    const bestNichePlay = evMatrix.plays.find((p) => p.niche === niche);
    const evPotentialPerHourUsd = round2(
      (bestNichePlay?.expectedValueUsd ?? nicheOffers[0]?.estEpcUsd ?? 12) / 0.75
    );

    rawRows.push({
      niche,
      offerCount: nicheOffers.length,
      clipsProduced,
      estProductionHours,
      realAttributedRevenueUsd: realRevenueUsd,
      netDollarsPerHour,
      evPotentialPerHourUsd,
    });
  }

  const maxEarnedPerHr = Math.max(0, ...rawRows.map((r) => r.netDollarsPerHour));
  const portfolioAllocations: PortfolioAllocationRow[] = rawRows
    .map((row) => {
      let allocationTag: CapitalAllocationTag = "hold";
      let rationale = "Balanced return per production hour; keep testing hooks.";

      if (
        row.netDollarsPerHour >= 25 ||
        (row.realAttributedRevenueUsd > 0 && row.netDollarsPerHour >= maxEarnedPerHr * 0.75) ||
        (row.realAttributedRevenueUsd === 0 &&
          row.clipsProduced <= 1 &&
          row.evPotentialPerHourUsd >= 35)
      ) {
        allocationTag = "scale_up";
        rationale =
          row.realAttributedRevenueUsd > 0
            ? `Top SQLite yield ($${row.netDollarsPerHour.toFixed(2)}/hr across ${row.clipsProduced} clips) — allocate more daily volume.`
            : `High unexploited EV potential ($${row.evPotentialPerHourUsd.toFixed(2)}/hr) with low saturation.`;
      } else if (
        row.clipsProduced >= 2 &&
        row.realAttributedRevenueUsd === 0 &&
        row.evPotentialPerHourUsd < 24
      ) {
        allocationTag = "cut_dead_weight";
        rationale = `${row.clipsProduced} clips produced with $0.00 attributed SQLite revenue and low EV/hr — pause or rotate offer.`;
      }

      return { ...row, allocationTag, rationale };
    })
    .sort(
      (a, b) =>
        b.netDollarsPerHour - a.netDollarsPerHour ||
        b.evPotentialPerHourUsd - a.evPotentialPerHourUsd
    );

  const daemonSummary = latestDaemonRun
    ? `${latestDaemonRun.status.toUpperCase()} (${latestDaemonRun.triggerSource}) · ${latestDaemonRun.summary}`
    : daemonConfig.enabled
      ? `Daemon active (${daemonConfig.cadence}, $${daemonConfig.minEvThresholdUsd} min EV) — awaiting first cycle.`
      : "Money Daemon in manual standby — trigger cycle or launch EV play.";

  const topPlay = topEvPlays[0];
  const actionBullets: string[] = [
    pendingGates.length > 0
      ? `Resolve ${pendingGates.length} pending ASK gate(s) awaiting human sign-off before live publish.`
      : "ASK approval queue is clear — zero blocked launches.",
    watchdog.alerts.length > 0
      ? `Watchdog flagged ${watchdog.alerts.length} revenue leak alert(s) (${watchdog.failoversTriggered} auto-failover(s) executed).`
      : `Watchdog verified ${watchdog.checkedLinks} /go links and ${watchdog.checkedOffers} offers clean.`,
    topPlay
      ? `Top EV play: ${topPlay.partnerName} × "${topPlay.signalTitle.slice(0, 44)}" ($${topPlay.expectedValueUsd.toFixed(2)} EV · ${topPlay.windowStatus?.replace("_", " ") || "prime window"}).`
      : "Seed or add active affiliate offers & research signals to populate EV ranking.",
  ];

  const scaleNiches = portfolioAllocations
    .filter((r) => r.allocationTag === "scale_up")
    .map((r) => r.niche)
    .slice(0, 2);

  const headline = topPlay
    ? `Focus capital on ${scaleNiches.join(", ") || topPlay.niche}: ${pendingGates.length} ASK gate(s), ${watchdog.alerts.length} watchdog alert(s), top play $${topPlay.expectedValueUsd.toFixed(2)} EV.`
    : `Studio ready: ${pendingGates.length} pending ASK gate(s) and ${watchdog.alerts.length} watchdog alert(s).`;

  return {
    headline,
    readTimeSec: 60,
    pendingAskApprovalsCount: pendingGates.length,
    watchdogAlertsCount: watchdog.alerts.length,
    watchdogFailoversCount: watchdog.failoversTriggered,
    daemonSummary,
    daemonEnabled: daemonConfig.enabled,
    topEvPlays,
    actionBullets,
    portfolioAllocations,
    generatedAt: new Date().toISOString(),
  };
}
