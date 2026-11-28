import type {
  ConversionFunnelActionableFix,
  ConversionFunnelDiagnosticsResponse,
  ConversionFunnelStageMetric,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  attributionEvents,
  cloakedLinks,
  dmTriggers,
  dmTriggerVariants,
  landingPages,
  leadMagnets,
  offerLadders,
  subscribers,
  upsellTriggerEvents,
  watchdogProbeLogs,
} from "../../db/schema";
import { getLeadMagnetAnalytics } from "../revenue/leadMagnetBanditService";

export function computeConversionFunnelDiagnostics(): ConversionFunnelDiagnosticsResponse {
  const triggers = db.select().from(dmTriggers).all();
  const variants = db.select().from(dmTriggerVariants).all();
  const magnets = db.select().from(leadMagnets).all();
  const pages = db.select().from(landingPages).all();
  const subs = db.select().from(subscribers).all();
  const links = db.select().from(cloakedLinks).all();
  const ladders = db.select().from(offerLadders).all();
  const upsellEvts = db.select().from(upsellTriggerEvents).all();
  const probeLogs = db.select().from(watchdogProbeLogs).all();
  const events = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((e) => !e.isSimulated);

  const lmAnalytics = getLeadMagnetAnalytics();

  const dmCount = Math.max(
    events.filter((e) => e.eventType === "dm_trigger_matched").length,
    triggers.reduce((s, t) => s + t.triggerCount, 0)
  );
  const lmCount = Math.max(
    events.filter((e) => e.eventType === "lm_view").length,
    magnets.reduce((s, m) => s + m.viewsCount, 0)
  );
  const lpCount = events.filter((e) => e.eventType === "lp_view").length;
  const optinCount = Math.max(
    events.filter((e) => e.eventType === "email_optin").length,
    subs.length
  );
  const clickCount = Math.max(
    events.filter((e) => e.eventType === "link_click").length,
    links.reduce((s, l) => s + l.clickCount, 0)
  );
  const recoveryCount =
    upsellEvts.length + ladders.reduce((s, l) => s + l.pivotsTriggeredCount, 0);
  const conversions = events.filter((e) =>
    ["conversion_initial", "conversion_renewal", "coupon_redeem", "bounty_payout"].includes(
      e.eventType
    )
  ).length;
  const netRevenueUsd = Number(events.reduce((s, e) => s + e.amountUsd, 0).toFixed(2));

  const calcTransition = (curr: number, prev: number) => {
    if (prev <= 0) return curr > 0 ? 100 : 0;
    return Number(Math.min(100, (curr / prev) * 100).toFixed(1));
  };

  const stages: ConversionFunnelStageMetric[] = [
    {
      stageKey: "dm_triggers",
      label: "1. Comment-to-DM Hits",
      count: dmCount,
      conversionRatePct: dmCount > 0 ? 100 : 0,
      dropOffPct: 0,
      healthStatus: dmCount > 0 ? "healthy" : "watch",
    },
    {
      stageKey: "lead_magnets",
      label: "2. /lm Micro Magnets",
      count: lmCount,
      conversionRatePct: calcTransition(lmCount, Math.max(1, dmCount)),
      dropOffPct: dmCount > 0 ? Number(Math.max(0, 100 - calcTransition(lmCount, dmCount)).toFixed(1)) : 0,
      healthStatus: lmCount > 0 ? "healthy" : "watch",
    },
    {
      stageKey: "bridge_pages",
      label: "3. /lp Bridge Views",
      count: lpCount,
      conversionRatePct: calcTransition(lpCount, Math.max(1, lmCount || dmCount)),
      dropOffPct: lmCount > 0 ? Number(Math.max(0, 100 - calcTransition(lpCount, lmCount)).toFixed(1)) : 0,
      healthStatus: pages.length > 0 ? (lpCount > 0 ? "healthy" : "watch") : "leak",
    },
    {
      stageKey: "email_optins",
      label: "4. Owned Email Opt-Ins",
      count: optinCount,
      conversionRatePct: calcTransition(optinCount, Math.max(1, lpCount)),
      dropOffPct: lpCount > 0 ? Number(Math.max(0, 100 - calcTransition(optinCount, lpCount)).toFixed(1)) : 0,
      healthStatus: optinCount > 0 ? "healthy" : "watch",
    },
    {
      stageKey: "primary_clicks",
      label: "5. /go Primary Clicks",
      count: clickCount,
      conversionRatePct: calcTransition(clickCount, Math.max(1, optinCount || lpCount || lmCount)),
      dropOffPct:
        optinCount > 0 ? Number(Math.max(0, 100 - calcTransition(clickCount, optinCount)).toFixed(1)) : 0,
      healthStatus: clickCount > 0 ? "healthy" : "watch",
    },
    {
      stageKey: "upsell_downsell_recovery",
      label: "6. Upsell & Downsell Flows",
      count: recoveryCount,
      conversionRatePct: calcTransition(recoveryCount, Math.max(1, clickCount)),
      dropOffPct:
        clickCount > 0 ? Number(Math.max(0, 100 - calcTransition(recoveryCount, clickCount)).toFixed(1)) : 0,
      healthStatus: ladders.length > 0 ? "healthy" : "watch",
    },
    {
      stageKey: "net_revenue",
      label: "7. Attributed Net Revenue",
      count: conversions,
      conversionRatePct: calcTransition(conversions, Math.max(1, clickCount)),
      dropOffPct:
        clickCount > 0 ? Number(Math.max(0, 100 - calcTransition(conversions, clickCount)).toFixed(1)) : 0,
      healthStatus: netRevenueUsd > 0 ? "healthy" : "watch",
      revenueUsd: netRevenueUsd,
    },
  ];

  const watchdogLeaksCount = probeLogs.filter(
    (p) => p.healthVerdict === "broken_failover_ready" && !p.autoHealed
  ).length;

  const fixes: ConversionFunnelActionableFix[] = [];
  if (watchdogLeaksCount > 0) {
    fixes.push({
      id: "fix_watchdog_leaks",
      severity: "crimson",
      label: `Auto-Heal ${watchdogLeaksCount} Broken Watchdog Target(s)`,
      detail: "Broken /go links or capped bounties detected by Watchdog Probe.",
      targetWorkspace: "affiliates",
      targetSubView: "autopilot",
      actionKey: "open_watchdog_autoheal",
    });
  }
  if (variants.length < 2) {
    fixes.push({
      id: "fix_dm_variants",
      severity: "amber",
      label: "Add Multi-Variant Comment-to-DM Scripts",
      detail: "Test 2+ DM reply scripts via Contextual Bandits to lift DM -> /lm CTR.",
      targetWorkspace: "affiliates",
      targetSubView: "autopilot",
      actionKey: "open_dm_bandits",
    });
  }
  if (lmAnalytics.summary.splitTestingCount === 0 && magnets.length > 0) {
    fixes.push({
      id: "fix_lm_splittest",
      severity: "amber",
      label: "Enable /lm Headline & CTA Split-Test",
      detail: "Configure Variant B on your /lm micro lead magnets to measure /lm -> /go lift.",
      targetWorkspace: "affiliates",
      targetSubView: "autopilot",
      actionKey: "open_lm_splittest",
    });
  }
  if (!ladders.some((l) => Boolean(l.upsellOfferId))) {
    fixes.push({
      id: "fix_offer_ladder_upsell",
      severity: "amber",
      label: "Attach Post-Purchase Upsell Offer to Ladder",
      detail: "Route initial S2S/coupon conversions straight into a higher-LTV upsell email.",
      targetWorkspace: "affiliates",
      targetSubView: "email",
      actionKey: "open_offer_ladder",
    });
  }
  if (fixes.length === 0) {
    fixes.push({
      id: "fix_scale_bandits",
      severity: "emerald",
      label: "All Conversion Loops Wired — Inspect Contextual Slices",
      detail: "Review Platform × Geo × Device Thompson Sampling winners in Split-Test Lab.",
      targetWorkspace: "experiments",
      targetSubView: "tests",
      actionKey: "inspect_contextual_slices",
    });
  }

  const topVariant = [...variants].sort((a, b) => {
    const rateA = a.exposures > 0 ? a.conversions / a.exposures : 0;
    const rateB = b.exposures > 0 ? b.conversions / b.exposures : 0;
    return rateB - rateA || b.exposures - a.exposures;
  })[0];

  return {
    stages,
    fixes,
    dmVariantSummary: {
      totalTriggers: triggers.length,
      totalVariants: variants.length,
      activeVariants: variants.filter((v) => v.active).length,
      topVariantLabel: topVariant?.label ?? null,
      topVariantCtrPct:
        topVariant && topVariant.exposures > 0
          ? Number(((topVariant.conversions / topVariant.exposures) * 100).toFixed(1))
          : 0,
    },
    leadMagnetSummary: lmAnalytics.summary,
    watchdogLeaksCount,
    generatedAt: new Date().toISOString(),
  };
}
