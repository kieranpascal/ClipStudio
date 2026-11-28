import { desc } from "drizzle-orm";
import type { EvMatrixPlay, EvMatrixResponse } from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  attributionEvents,
  clippingBounties,
  clips,
  researchSignals,
} from "../../db/schema";

export { executeEvPlay } from "./evExecuteService";

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function round4(n: number): number {
  return Number(n.toFixed(4));
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function computeEvMatrix(opts?: {
  limit?: number;
  niche?: string;
  track?: string;
}): EvMatrixResponse {
  const signalRows = db
    .select()
    .from(researchSignals)
    .orderBy(desc(researchSignals.score))
    .all()
    .filter((s) => s.status !== "dismissed");

  const offerRows = db
    .select()
    .from(affiliateOffers)
    .orderBy(desc(affiliateOffers.estEpcUsd))
    .all()
    .filter((o) => o.status === "active" || o.status === "testing");

  const bountyRows = db
    .select()
    .from(clippingBounties)
    .orderBy(desc(clippingBounties.cpmRateUsd))
    .all()
    .filter((b) => b.status === "active" && b.totalBudgetUsd - b.earnedUsd > 5);

  const clipRows = db.select().from(clips).all();
  const realEvents = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((e) => !e.isSimulated);

  const sortedViews = clipRows.map((c) => Math.max(0, c.views)).sort((a, b) => a - b);
  const medianClipViews =
    sortedViews.length > 0
      ? Math.max(3500, sortedViews[Math.floor(sortedViews.length / 2)])
      : 12_000;

  const totalLpViews = realEvents.filter((e) => e.eventType === "lp_view").length;
  const totalOptIns = realEvents.filter((e) => e.eventType === "email_optin").length;
  const avgOptInRate =
    totalLpViews >= 5 ? clamp(totalOptIns / totalLpViews, 0.08, 0.55) : 0.24;
  const avgDirectCtr = 0.018;

  const effectiveSignals =
    signalRows.length > 0
      ? signalRows
      : [
          {
            id: "sig_baseline_evergreen",
            signalType: "trend_pulse",
            niche: "tech-ai",
            title: "High-Intent AI Workflow Comparison",
            sourceName: "SQLite Baseline",
            sourceUrl: null,
            score: 78,
            estRpmUsd: 8.5,
            payloadJson: { gapScore: 76, velocityScore: 80 },
            pinned: false,
            status: "active",
            createdAt: new Date().toISOString(),
          },
        ];

  const plays: EvMatrixPlay[] = [];

  for (const sig of effectiveSignals) {
    if (opts?.niche && opts.niche !== "all" && sig.niche && sig.niche !== opts.niche) {
      continue;
    }

    const sigPayload = (sig.payloadJson || {}) as Record<string, unknown>;
    const gapScore = Number(sigPayload.gapScore ?? sig.score ?? 70);
    const sigScore = clamp(Number(sig.score || 70), 25, 99);

    for (const offer of offerRows) {
      if (opts?.track && opts.track !== "all" && offer.track !== opts.track) {
        continue;
      }

      const offerEvents = realEvents.filter((e) => e.offerId === offer.id);
      const offerClicks = offerEvents.filter(
        (e) => e.eventType === "link_click" || e.eventType === "commerce_tag_click"
      ).length;
      const offerRev = offerEvents
        .filter(
          (e) =>
            e.eventType === "conversion_initial" ||
            e.eventType === "conversion_renewal" ||
            e.eventType === "coupon_redeem"
        )
        .reduce((s, e) => s + e.amountUsd, 0);

      const liveEpc =
        offerClicks >= 3 ? Math.max(0.2, offerRev / offerClicks) : Math.max(0.4, offer.estEpcUsd);

      const nicheMatch =
        sig.niche && offer.niche && sig.niche.toLowerCase() === offer.niche.toLowerCase();

      const matchingBounty =
        bountyRows.find(
          (b) =>
            b.brandName.toLowerCase().includes(offer.partnerName.split(" ")[0].toLowerCase()) ||
            (offer.track === "clipping_bounty" && b.totalBudgetUsd - b.earnedUsd > 10)
        ) ||
        (offer.track === "clipping_bounty" ? bountyRows[0] : undefined) ||
        bountyRows[0];

      const pDistribution = round2(
        clamp(0.32 + (sigScore / 100) * 0.36 + (nicheMatch ? 0.14 : 0), 0.2, 0.92)
      );
      const estViews = Math.round(medianClipViews * (0.65 + (sigScore / 100) * 0.9));
      const adRpmUsd = round2(Math.max(2.0, sig.estRpmUsd || 6.5));
      const directCtr = round4(
        clamp(avgDirectCtr * (nicheMatch ? 1.35 : 0.95) * (offer.amazonAsin || offer.tiktokShopSku ? 1.25 : 1), 0.008, 0.048)
      );
      const dmOrLpOptInRate = round4(
        clamp(directCtr * avgOptInRate * 3.1, 0.005, 0.04)
      );
      const effective12mLtvUsd = round2(
        offer.track === "evergreen_recurring"
          ? Math.max(offer.est12mLtvUsd * 0.18, liveEpc * 4.5)
          : Math.max(offer.est12mLtvUsd * 0.12, liveEpc * 1.4)
      );

      let cappedBountyCpmUsd = 0;
      if (matchingBounty) {
        const remainingPool = Math.max(0, matchingBounty.totalBudgetUsd - matchingBounty.earnedUsd);
        const capDollars = Math.min(matchingBounty.maxPayoutPerClipUsd, remainingPool);
        const maxAchievableCpm = (capDollars / Math.max(estViews, 1000)) * 1000;
        cappedBountyCpmUsd = round2(Math.min(matchingBounty.cpmRateUsd, maxAchievableCpm));
      }

      const adRevenueComponentUsd = round2(pDistribution * estViews * (adRpmUsd / 1000));
      const directCtaComponentUsd = round2(pDistribution * estViews * (directCtr * liveEpc));
      const ltvOptInComponentUsd = round2(
        pDistribution * estViews * (dmOrLpOptInRate * effective12mLtvUsd)
      );
      const bountyComponentUsd = round2(
        pDistribution * estViews * (cappedBountyCpmUsd / 1000)
      );

      const rawExpectedValueUsd = round2(
        adRevenueComponentUsd +
          directCtaComponentUsd +
          ltvOptInComponentUsd +
          bountyComponentUsd
      );

      // Phase 10A Opportunity Half-Life & Decay Clock modeling
      const offerDecay = Number(offer.trendDecayHours ?? 0);
      const decayHalfLifeHours =
        offerDecay > 0
          ? offerDecay
          : offer.track === "evergreen_recurring"
            ? 720
            : offer.track === "clipping_bounty"
              ? 120
              : sig.signalType === "industry_news" || sig.signalType === "trend_pulse"
                ? 30
                : 48;
      const sigCreatedMs = Date.parse(sig.createdAt || "") || Date.now();
      const ageHours = round2(Math.max(0, (Date.now() - sigCreatedMs) / 3_600_000));
      const productionLeadHours = offer.track === "clipping_bounty" ? 5 : 3.5;
      const peakWindowRemainingHours = round2(Math.max(0, decayHalfLifeHours * 1.5 - ageHours));
      const windowStatus: EvMatrixPlay["windowStatus"] =
        peakWindowRemainingHours <= productionLeadHours
          ? "expired_skip"
          : peakWindowRemainingHours <= Math.max(18, productionLeadHours * 3)
            ? "closing_fast"
            : "prime_window";
      const decayPenaltyMultiplier =
        decayHalfLifeHours >= 336
          ? 1
          : windowStatus === "expired_skip"
            ? 0.25
            : round2(
                clamp(
                  Math.exp((-Math.LN2 * (ageHours + productionLeadHours)) / decayHalfLifeHours),
                  0.35,
                  1
                )
              );

      const expectedValueUsd = round2(rawExpectedValueUsd * decayPenaltyMultiplier);
      const evPer1kViewsUsd = round2((expectedValueUsd / Math.max(1, estViews)) * 1000);
      const playCategory =
        offer.track === "evergreen_recurring"
          ? "evergreen_recurring_ltv"
          : "quick_trend_cpa_bounty";

      const isHiddenGem =
        evPer1kViewsUsd >= 18 &&
        windowStatus !== "expired_skip" &&
        (gapScore >= 72 || estViews <= medianClipViews * 1.15);
      const hiddenGemReason = isHiddenGem
        ? `High $${evPer1kViewsUsd.toFixed(2)} EV/1k views with low competition (gap ${gapScore}/100) — beats vanity-view chasing.`
        : null;

      const confidenceScore = Math.round(
        clamp(
          52 +
            (nicheMatch ? 18 : 0) +
            (offerClicks >= 3 ? 14 : 4) +
            (sigScore >= 75 ? 10 : 4),
          40,
          96
        )
      );

      plays.push({
        playId: `ev_${sig.id}_${offer.id}`,
        signalId: sig.id === "sig_baseline_evergreen" ? null : sig.id,
        signalTitle: sig.title,
        signalType: sig.signalType,
        niche: sig.niche || offer.niche || "tech-ai",
        offerId: offer.id,
        partnerName: offer.partnerName,
        offerTrack: offer.track as EvMatrixPlay["offerTrack"],
        playCategory,
        bountyId: matchingBounty?.id ?? null,
        bountyBrandName: matchingBounty?.brandName ?? null,
        expectedValueUsd,
        rawExpectedValueUsd,
        evPer1kViewsUsd,
        confidenceScore,
        decayHalfLifeHours,
        peakWindowRemainingHours,
        productionLeadHours,
        decayPenaltyMultiplier,
        windowStatus,
        isHiddenGem,
        hiddenGemReason,
        suggestedHookAngle: `Open with "${sig.title.slice(0, 52)}" → proof → ${offer.partnerName} (${offer.offerHook.slice(0, 48)})`,
        math: {
          pDistribution,
          estViews,
          adRpmUsd,
          directCtr,
          offerEpcUsd: round2(liveEpc),
          dmOrLpOptInRate,
          est12mLtvUsd: effective12mLtvUsd,
          cappedBountyCpmUsd,
          adRevenueComponentUsd,
          directCtaComponentUsd,
          ltvOptInComponentUsd,
          bountyComponentUsd,
          formulaSummary: `P(${pDistribution}) × ${estViews.toLocaleString()} views × ($${adRpmUsd}/1k + ${(directCtr * 100).toFixed(1)}%×$${liveEpc.toFixed(2)} + ${(dmOrLpOptInRate * 100).toFixed(2)}%×$${effective12mLtvUsd} + $${cappedBountyCpmUsd}/1k bounty) × ${decayPenaltyMultiplier}x decay`,
        },
      });
    }
  }

  plays.sort((a, b) => b.expectedValueUsd - a.expectedValueUsd);
  const limit = Math.max(1, Math.min(100, opts?.limit ?? 30));
  const sliced = plays.slice(0, limit);

  return {
    plays: sliced,
    evergreenPlays: sliced.filter((p) => p.playCategory === "evergreen_recurring_ltv"),
    quickTrendAndBountyPlays: sliced.filter(
      (p) => p.playCategory === "quick_trend_cpa_bounty"
    ),
    hiddenGems: sliced.filter((p) => p.isHiddenGem),
    matrixDimensions: {
      signals: effectiveSignals.length,
      offers: offerRows.length,
      bounties: bountyRows.length,
      totalPairings: plays.length,
    },
    baselines: {
      medianClipViews,
      avgOptInRate: round2(avgOptInRate * 100),
      avgDirectCtr: round2(avgDirectCtr * 100),
      liveOffersCount: offerRows.length,
    },
    generatedAt: new Date().toISOString(),
  };
}
