import type {
  AttributionSankeyResponse,
  DataMode,
  SankeyLink,
  SankeyNode,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  attributionEvents,
  clips,
  cloakedLinks,
  landingPages,
} from "../../db/schema";

export { getGrowthVelocityAndForecast } from "./analyticsVelocity";

const FORECAST_DISCLAIMER =
  "Forecast Simulation active — modeled 90-day curves and pipeline projections supplement your real SQLite baseline.";

const CONVERSION_TYPES = new Set([
  "conversion_initial",
  "conversion_renewal",
  "coupon_redeem",
  "bounty_payout",
]);

function addFlow(
  map: Map<string, { events: number; revenueUsd: number; isSimulated: boolean }>,
  sourceId: string,
  targetId: string,
  events: number,
  revenueUsd: number,
  isSimulated: boolean
): void {
  const key = `${sourceId}__${targetId}`;
  const prev = map.get(key) || { events: 0, revenueUsd: 0, isSimulated };
  prev.events += events;
  prev.revenueUsd = Number((prev.revenueUsd + revenueUsd).toFixed(2));
  prev.isSimulated = prev.isSimulated && isSimulated;
  map.set(key, prev);
}

export function getAttributionSankey(input: {
  mode: DataMode;
  days: number;
}): AttributionSankeyResponse {
  const isForecast = input.mode === "forecast";
  const cutoffIso = new Date(Date.now() - input.days * 86_400_000).toISOString();

  const clipRows = db.select().from(clips).all();
  const linkRows = db.select().from(cloakedLinks).all();
  const lpRows = db.select().from(landingPages).all();
  const offerRows = db.select().from(affiliateOffers).all();

  const clipMap = new Map(clipRows.map((c) => [c.id, c]));
  const linkMap = new Map(linkRows.map((l) => [l.id, l]));
  const lpMap = new Map(lpRows.map((p) => [p.id, p]));
  const evergreenOfferIds = new Set(
    offerRows.filter((o) => o.track === "evergreen_recurring").map((o) => o.id)
  );

  const rawEvents = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((ev) => ev.occurredAt >= cutoffIso && (isForecast || !ev.isSimulated));

  const nodeMeta = new Map<
    string,
    { column: 0 | 1 | 2 | 3; label: string; events: number; revenueUsd: number; isSimulated: boolean }
  >();
  const flowMap = new Map<string, { events: number; revenueUsd: number; isSimulated: boolean }>();

  const touchNode = (
    id: string,
    column: 0 | 1 | 2 | 3,
    label: string,
    events: number,
    revenueUsd: number,
    isSimulated: boolean
  ) => {
    const prev = nodeMeta.get(id) || {
      column,
      label,
      events: 0,
      revenueUsd: 0,
      isSimulated,
    };
    prev.events += events;
    prev.revenueUsd = Number((prev.revenueUsd + revenueUsd).toFixed(2));
    prev.isSimulated = prev.isSimulated && isSimulated;
    nodeMeta.set(id, prev);
  };

  for (const ev of rawEvents) {
    const isSim = Boolean(ev.isSimulated);
    const clip = ev.clipId ? clipMap.get(ev.clipId) : null;
    const srcId = clip ? `src_clip_${clip.id}` : `src_plat_${(ev.platform || "direct").toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
    const srcLabel = clip ? clip.title.slice(0, 28) : ev.platform || "Direct / Organic";

    const link = ev.linkId ? linkMap.get(ev.linkId) : null;
    const lp = ev.lpId ? lpMap.get(ev.lpId) : null;
    const bridgeId = lp ? `br_lp_${lp.id}` : link ? `br_go_${link.id}` : "br_direct";
    const bridgeLabel = lp ? `/lp/${lp.slug}` : link ? `/go/${link.slug}` : "Direct / Coupon";

    let capId = "cap_direct_click";
    let capLabel = "Direct Affiliate Click";
    if (ev.eventType === "email_optin" || ev.eventType === "lp_view") {
      capId = "cap_email_optin";
      capLabel = "Email Opt-In / Bridge";
    } else if (ev.eventType === "email_click") {
      capId = "cap_email_click";
      capLabel = "Email Sequence Click";
    } else if (ev.eventType === "coupon_redeem" || ev.eventType === "bounty_payout") {
      capId = "cap_direct_redeem";
      capLabel = "Coupon / Bounty Direct";
    }

    const revAmount = ev.eventType === "conversion_clawback" ? ev.amountUsd : Math.max(0, ev.amountUsd);
    touchNode(srcId, 0, srcLabel, 1, revAmount, isSim);
    touchNode(bridgeId, 1, bridgeLabel, 1, revAmount, isSim);
    touchNode(capId, 2, capLabel, 1, revAmount, isSim);

    addFlow(flowMap, srcId, bridgeId, 1, revAmount, isSim);
    addFlow(flowMap, bridgeId, capId, 1, revAmount, isSim);

    if (CONVERSION_TYPES.has(ev.eventType) || ev.eventType === "conversion_clawback") {
      let revId = "rev_initial";
      let revLabel = "Initial Sale";
      if (ev.eventType === "conversion_renewal") {
        revId = "rev_renewal";
        revLabel = "Recurring Renewal";
      } else if (ev.eventType === "coupon_redeem") {
        revId = "rev_coupon";
        revLabel = "Coupon Redeem";
      } else if (ev.eventType === "bounty_payout") {
        revId = "rev_bounty";
        revLabel = "Clipping Bounty Payout";
      } else if (ev.eventType === "conversion_clawback") {
        revId = "rev_clawback";
        revLabel = "Refund / Clawback";
      }
      touchNode(revId, 3, revLabel, 1, revAmount, isSim);
      addFlow(flowMap, capId, revId, 1, revAmount, isSim);
    }
  }

  // Forecast-only supplement when mode === "forecast" and live funnel events are sparse
  if (isForecast && rawEvents.length < 12) {
    const simClicks = Math.max(24, clipRows.length * 18);
    const simOptins = Math.max(8, Math.round(simClicks * 0.34));
    const simEvergreenRev = Number(
      offerRows
        .filter((o) => o.track === "evergreen_recurring")
        .reduce((s, o) => s + Math.max(25, o.estEpcUsd * 12), 0)
        .toFixed(2)
    );
    const simCpaRev = Number(
      offerRows
        .filter((o) => o.track !== "evergreen_recurring")
        .reduce((s, o) => s + Math.max(20, o.estEpcUsd * 8), 0)
        .toFixed(2)
    );
    const primaryClip = clipRows[0];
    const primaryLink = linkRows[0];
    const primaryLp = lpRows[0];
    const sId = primaryClip ? `src_clip_${primaryClip.id}` : "src_plat_forecast";
    const sLabel = primaryClip ? `${primaryClip.title.slice(0, 24)} (Sim)` : "Modeled Shorts Pool";
    const bId = primaryLp ? `br_lp_${primaryLp.id}` : primaryLink ? `br_go_${primaryLink.id}` : "br_sim";
    const bLabel = primaryLp ? `/lp/${primaryLp.slug}` : primaryLink ? `/go/${primaryLink.slug}` : "/go/modeled";

    touchNode(sId, 0, sLabel, simClicks, simEvergreenRev + simCpaRev, true);
    touchNode(bId, 1, bLabel, simClicks, simEvergreenRev + simCpaRev, true);
    touchNode("cap_email_optin", 2, "Email Opt-In / Bridge", simOptins, simEvergreenRev, true);
    touchNode("cap_direct_click", 2, "Direct Affiliate Click", simClicks - simOptins, simCpaRev, true);
    touchNode("rev_renewal", 3, "Recurring Renewal", Math.max(2, Math.round(simOptins * 0.25)), simEvergreenRev, true);
    touchNode("rev_initial", 3, "Initial Sale", Math.max(2, Math.round((simClicks - simOptins) * 0.14)), simCpaRev, true);

    addFlow(flowMap, sId, bId, simClicks, simEvergreenRev + simCpaRev, true);
    addFlow(flowMap, bId, "cap_email_optin", simOptins, simEvergreenRev, true);
    addFlow(flowMap, bId, "cap_direct_click", simClicks - simOptins, simCpaRev, true);
    addFlow(flowMap, "cap_email_optin", "rev_renewal", Math.max(2, Math.round(simOptins * 0.25)), simEvergreenRev, true);
    addFlow(flowMap, "cap_direct_click", "rev_initial", Math.max(2, Math.round((simClicks - simOptins) * 0.14)), simCpaRev, true);
  }

  const nodes: SankeyNode[] = Array.from(nodeMeta.entries()).map(([id, n]) => ({
    id,
    column: n.column,
    label: n.label,
    sublabel: `$${n.revenueUsd.toFixed(2)} · ${n.events} ev`,
    events: n.events,
    revenueUsd: n.revenueUsd,
    isSimulated: n.isSimulated,
  }));

  const links: SankeyLink[] = Array.from(flowMap.entries()).map(([key, f]) => {
    const [sourceId, targetId] = key.split("__");
    return {
      id: `lnk_${key}`,
      sourceId,
      targetId,
      events: f.events,
      revenueUsd: f.revenueUsd,
      isSimulated: f.isSimulated,
    };
  });

  const recurringRevenueUsd = Number(
    rawEvents
      .filter(
        (e) =>
          e.isRecurring ||
          e.eventType === "conversion_renewal" ||
          (e.eventType === "conversion_initial" && e.offerId && evergreenOfferIds.has(e.offerId))
      )
      .reduce((s, e) => s + e.amountUsd, 0)
      .toFixed(2)
  );
  const cpaAndBountyUsd = Number(
    rawEvents
      .filter(
        (e) =>
          CONVERSION_TYPES.has(e.eventType) &&
          !e.isRecurring &&
          e.eventType !== "conversion_renewal" &&
          (!e.offerId || !evergreenOfferIds.has(e.offerId))
      )
      .reduce((s, e) => s + e.amountUsd, 0)
      .toFixed(2)
  );
  const totalRevenueUsd = Number(
    rawEvents.reduce((s, e) => s + e.amountUsd, 0).toFixed(2)
  );

  return {
    mode: input.mode,
    days: input.days,
    isSimulatedForecast: isForecast,
    forecastDisclaimer: isForecast ? FORECAST_DISCLAIMER : null,
    nodes,
    links,
    summary: {
      totalEvents: rawEvents.length,
      totalClicks: rawEvents.filter((e) => e.eventType === "link_click" || e.eventType === "email_click").length,
      totalOptins: rawEvents.filter((e) => e.eventType === "email_optin").length,
      totalConversions: rawEvents.filter((e) => CONVERSION_TYPES.has(e.eventType)).length,
      totalRevenueUsd,
      recurringRevenueUsd,
      cpaAndBountyUsd,
    },
  };
}
