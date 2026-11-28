import type {
  CohortLtvNetworkCurve,
  CohortLtvReport,
  DataMode,
  KillSwitchAlert,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  attributionEvents,
  cloakedLinks,
  experimentArms,
  experiments,
} from "../../db/schema";

const INITIAL_TYPES = new Set(["conversion_initial", "coupon_redeem", "bounty_payout"]);

export function getCohortLtvAndKillSwitch(mode: DataMode = "live"): CohortLtvReport {
  const isForecast = mode === "forecast";
  const allEvents = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((e) => (isForecast ? true : !e.isSimulated));
  const offers = db.select().from(affiliateOffers).all();
  const links = db.select().from(cloakedLinks).all();
  const expRows = db.select().from(experiments).all();
  const armRows = db.select().from(experimentArms).all();

  const offerMap = new Map(offers.map((o) => [o.id, o]));
  const byNetwork = new Map<
    string,
    {
      initialConversions: number;
      renewalConversions: number;
      refundClawbacksCount: number;
      initialRevenueUsd: number;
      recurringRenewalUsd: number;
      refundClawbackUsd: number;
    }
  >();

  let realInitialRevenueUsd = 0;
  let realRenewalRevenueUsd = 0;
  let realRefundClawbackUsd = 0;

  for (const ev of allEvents) {
    const offer = ev.offerId ? offerMap.get(ev.offerId) : null;
    const network =
      (typeof ev.metadataJson?.network === "string" && ev.metadataJson.network) ||
      offer?.partnerName ||
      ev.platform ||
      "Direct";
    const bucket = byNetwork.get(network) || {
      initialConversions: 0,
      renewalConversions: 0,
      refundClawbacksCount: 0,
      initialRevenueUsd: 0,
      recurringRenewalUsd: 0,
      refundClawbackUsd: 0,
    };

    if (ev.eventType === "refund" || ev.amountUsd < 0) {
      const loss = Math.abs(ev.amountUsd);
      bucket.refundClawbacksCount += 1;
      bucket.refundClawbackUsd += loss;
      realRefundClawbackUsd += loss;
    } else if (ev.eventType === "conversion_renewal" || ev.isRecurring) {
      bucket.renewalConversions += 1;
      bucket.recurringRenewalUsd += ev.amountUsd;
      realRenewalRevenueUsd += ev.amountUsd;
    } else if (INITIAL_TYPES.has(ev.eventType) && ev.amountUsd > 0) {
      bucket.initialConversions += 1;
      bucket.initialRevenueUsd += ev.amountUsd;
      realInitialRevenueUsd += ev.amountUsd;
    }

    byNetwork.set(network, bucket);
  }

  const networkCurves: CohortLtvNetworkCurve[] = [];
  for (const [network, b] of byNetwork.entries()) {
    const gross = b.initialRevenueUsd + b.recurringRenewalUsd;
    const netObserved = Math.max(0, gross - b.refundClawbackUsd);
    const clawbackRatePct =
      gross > 0 ? Number(((b.refundClawbackUsd / gross) * 100).toFixed(1)) : 0;

    // Monthly retention survival estimate bounded by observed clawback rate
    const monthlyRetention = Math.max(0.55, 0.92 - clawbackRatePct / 100);
    const totalConv = Math.max(1, b.initialConversions);
    const avgNetPerCustomer = netObserved / totalConv;

    const netLtv30dUsd = Number(netObserved.toFixed(2));
    const netLtv90dUsd = isForecast
      ? Number(
          (
            netObserved +
            b.recurringRenewalUsd * (monthlyRetention + Math.pow(monthlyRetention, 2)) +
            b.initialRevenueUsd * 0.35 * monthlyRetention
          ).toFixed(2)
        )
      : netLtv30dUsd;
    const netLtv365dUsd = isForecast
      ? Number(
          (
            netLtv90dUsd +
            (b.recurringRenewalUsd > 0 ? b.recurringRenewalUsd : avgNetPerCustomer * 0.25 * totalConv) *
              (monthlyRetention * 4.2)
          ).toFixed(2)
        )
      : netLtv30dUsd;

    const paybackDays =
      avgNetPerCustomer >= 40 ? 7 : avgNetPerCustomer >= 15 ? 18 : 34;

    networkCurves.push({
      network,
      initialConversions: b.initialConversions,
      renewalConversions: b.renewalConversions,
      refundClawbacksCount: b.refundClawbacksCount,
      initialRevenueUsd: Number(b.initialRevenueUsd.toFixed(2)),
      recurringRenewalUsd: Number(b.recurringRenewalUsd.toFixed(2)),
      refundClawbackUsd: Number(b.refundClawbackUsd.toFixed(2)),
      clawbackRatePct,
      netLtv30dUsd,
      netLtv90dUsd,
      netLtv365dUsd,
      paybackDays,
      isSimulatedCurve: isForecast,
    });
  }

  networkCurves.sort((a, b) => b.netLtv365dUsd - a.netLtv365dUsd);

  // Incrementality / Holdout computation from experiment arms (Control vs Variants)
  let holdoutExposures = 0;
  let holdoutConversions = 0;
  let variantExposures = 0;
  let variantConversions = 0;
  let variantRevenueUsd = 0;
  let controlRevenueUsd = 0;
  let experimentsEvaluated = 0;

  for (const exp of expRows) {
    const arms = armRows.filter((a) => a.experimentId === exp.id);
    if (arms.length < 2) continue;
    experimentsEvaluated += 1;
    const control = arms[0];
    holdoutExposures += control.impressions;
    holdoutConversions += control.conversions;
    controlRevenueUsd += control.revenueUsd;
    for (let i = 1; i < arms.length; i++) {
      variantExposures += arms[i].impressions;
      variantConversions += arms[i].conversions;
      variantRevenueUsd += arms[i].revenueUsd;
    }
  }

  const controlConvRatePct =
    holdoutExposures > 0 ? Number(((holdoutConversions / holdoutExposures) * 100).toFixed(2)) : 0;
  const variantConvRatePct =
    variantExposures > 0 ? Number(((variantConversions / variantExposures) * 100).toFixed(2)) : 0;
  const incrementalLiftPct =
    controlConvRatePct > 0
      ? Number((((variantConvRatePct - controlConvRatePct) / controlConvRatePct) * 100).toFixed(1))
      : variantConvRatePct > 0
        ? 100
        : 0;
  const incrementalRevenueUsd = Number(Math.max(0, variantRevenueUsd - controlRevenueUsd).toFixed(2));

  // Kill-Switch "Stop Losing Money" Alerts
  const killSwitchAlerts: KillSwitchAlert[] = [];

  for (const exp of expRows) {
    if (exp.status === "archived" || exp.status === "paused") continue;
    const arms = armRows.filter((a) => a.experimentId === exp.id);
    const totalExp = arms.reduce((s, a) => s + a.impressions, 0);
    const totalConv = arms.reduce((s, a) => s + a.conversions, 0);
    const totalRev = arms.reduce((s, a) => s + a.revenueUsd, 0);
    if (totalExp >= 20 && totalConv === 0) {
      killSwitchAlerts.push({
        id: `ks_exp_${exp.id}`,
        severity: "crimson",
        targetType: "experiment",
        targetId: exp.id,
        title: `Zero-Conversion Burn: ${exp.name}`,
        reason: `${totalExp} tracked exposures with 0 conversions ($0.00 rev).`,
        netLossOrBurnUsd: Number((totalExp * 0.08).toFixed(2)),
        recommendedAction: "Pause experiment and rotate hook/offer arm",
        canPause: true,
        currentStatus: exp.status,
      });
    } else if (arms.length >= 2) {
      const sorted = [...arms].sort((a, b) => b.revenueUsd - a.revenueUsd);
      const worst = sorted[sorted.length - 1];
      const best = sorted[0];
      if (worst.impressions >= 15 && worst.conversions === 0 && best.conversions > 0 && totalRev > 0) {
        killSwitchAlerts.push({
          id: `ks_arm_${exp.id}_${worst.id}`,
          severity: "amber",
          targetType: "experiment",
          targetId: exp.id,
          title: `Underperforming Arm "${worst.label}" in ${exp.name}`,
          reason: `${worst.impressions} exposures, 0 conversions while "${best.label}" converted ${best.conversions}x.`,
          netLossOrBurnUsd: Number((worst.impressions * 0.06).toFixed(2)),
          recommendedAction: "Rebalance Thompson weights or pause losing split",
          canPause: true,
          currentStatus: exp.status,
        });
      }
    }
  }

  for (const curve of networkCurves) {
    if (curve.clawbackRatePct >= 20) {
      const matchedOffer = offers.find(
        (o) => o.partnerName.toLowerCase() === curve.network.toLowerCase()
      );
      if (matchedOffer && matchedOffer.status === "active") {
        killSwitchAlerts.push({
          id: `ks_offer_${matchedOffer.id}`,
          severity: "crimson",
          targetType: "offer",
          targetId: matchedOffer.id,
          title: `High Refund/Clawback Alert: ${matchedOffer.partnerName}`,
          reason: `${curve.clawbackRatePct}% refund clawback rate ($${curve.refundClawbackUsd.toFixed(2)} lost).`,
          netLossOrBurnUsd: curve.refundClawbackUsd,
          recommendedAction: "Pause affiliate offer and swap /go links to backup",
          canPause: true,
          currentStatus: matchedOffer.status,
        });
      }
    }
  }

  for (const link of links) {
    if (!link.active) continue;
    const offer = offerMap.get(link.defaultOfferId);
    if (link.clickCount >= 15 && offer && offer.status === "active") {
      const linkRev = allEvents
        .filter((e) => e.linkId === link.id && e.amountUsd > 0)
        .reduce((s, e) => s + e.amountUsd, 0);
      if (linkRev <= 0) {
        killSwitchAlerts.push({
          id: `ks_link_${link.id}`,
          severity: "amber",
          targetType: "link",
          targetId: link.id,
          title: `Zero-EPC /go Link: /go/${link.slug}`,
          reason: `${link.clickCount} clicks routed to ${offer.partnerName} with $0.00 attributed revenue.`,
          netLossOrBurnUsd: Number((link.clickCount * 0.1).toFixed(2)),
          recommendedAction: "Failover /go link or test high-EPC offer",
          canPause: false,
          currentStatus: "active",
        });
      }
    }
  }

  const realNetCashflowUsd = Number(
    Math.max(0, realInitialRevenueUsd + realRenewalRevenueUsd - realRefundClawbackUsd).toFixed(2)
  );
  const grossTotal = realInitialRevenueUsd + realRenewalRevenueUsd;
  const avgClawbackRatePct =
    grossTotal > 0 ? Number(((realRefundClawbackUsd / grossTotal) * 100).toFixed(1)) : 0;
  const estimatedPaybackDays =
    networkCurves.length > 0
      ? Math.round(networkCurves.reduce((s, c) => s + c.paybackDays, 0) / networkCurves.length)
      : 14;

  return {
    mode,
    isSimulatedForecast: isForecast,
    forecastDisclaimer: isForecast
      ? "Forecast Simulation active — 90d and 365d retention curves model churn-adjusted recurring renewals beyond recorded SQLite actuals."
      : null,
    summary: {
      realInitialRevenueUsd: Number(realInitialRevenueUsd.toFixed(2)),
      realRenewalRevenueUsd: Number(realRenewalRevenueUsd.toFixed(2)),
      realRefundClawbackUsd: Number(realRefundClawbackUsd.toFixed(2)),
      realNetCashflowUsd,
      avgClawbackRatePct,
      estimatedPaybackDays,
    },
    incrementality: {
      experimentsEvaluated,
      holdoutExposures,
      controlConvRatePct,
      variantConvRatePct,
      incrementalLiftPct,
      incrementalRevenueUsd,
    },
    networkCurves,
    killSwitchAlerts,
  };
}
