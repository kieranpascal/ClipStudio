import type {
  DataMode,
  Forecast90dPoint,
  VelocityDailyPoint,
  VelocityForecastResponse,
} from "../../../shared/types";
import { db } from "../../db/client";
import { affiliateOffers, attributionEvents } from "../../db/schema";

const FORECAST_DISCLAIMER =
  "Forecast Simulation active — modeled 90-day curves and pipeline projections supplement your real SQLite baseline.";

const CONVERSION_TYPES = new Set([
  "conversion_initial",
  "conversion_renewal",
  "coupon_redeem",
  "bounty_payout",
]);

export function getGrowthVelocityAndForecast(input: {
  mode: DataMode;
  days: number;
}): VelocityForecastResponse {
  const isForecast = input.mode === "forecast";
  const totalLookupDays = input.days + 29;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const startMs = todayUtc - (totalLookupDays - 1) * 86_400_000;
  const startIso = new Date(startMs).toISOString();

  const offerRows = db.select().from(affiliateOffers).all();
  const evergreenOfferIds = new Set(
    offerRows.filter((o) => o.track === "evergreen_recurring").map((o) => o.id)
  );

  const relevantEvents = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((ev) => ev.occurredAt >= startIso && (isForecast || !ev.isSimulated));

  const dayBuckets = new Map<
    string,
    {
      dailyRevenueUsd: number;
      evergreenRevenueUsd: number;
      quickTrendRevenueUsd: number;
      clicks: number;
      optins: number;
      conversions: number;
    }
  >();

  for (let i = 0; i < totalLookupDays; i++) {
    const key = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10);
    dayBuckets.set(key, {
      dailyRevenueUsd: 0,
      evergreenRevenueUsd: 0,
      quickTrendRevenueUsd: 0,
      clicks: 0,
      optins: 0,
      conversions: 0,
    });
  }

  for (const ev of relevantEvents) {
    const dayKey = ev.occurredAt.slice(0, 10);
    const bucket = dayBuckets.get(dayKey);
    if (!bucket) continue;
    if (ev.eventType === "link_click" || ev.eventType === "email_click") bucket.clicks += 1;
    if (ev.eventType === "email_optin") bucket.optins += 1;
    if (CONVERSION_TYPES.has(ev.eventType)) bucket.conversions += 1;

    if (ev.amountUsd !== 0) {
      bucket.dailyRevenueUsd = Number((bucket.dailyRevenueUsd + ev.amountUsd).toFixed(2));
      const isEvg =
        ev.isRecurring ||
        ev.eventType === "conversion_renewal" ||
        (ev.offerId ? evergreenOfferIds.has(ev.offerId) : false);
      if (isEvg) {
        bucket.evergreenRevenueUsd = Number((bucket.evergreenRevenueUsd + ev.amountUsd).toFixed(2));
      } else {
        bucket.quickTrendRevenueUsd = Number((bucket.quickTrendRevenueUsd + ev.amountUsd).toFixed(2));
      }
    }
  }

  const orderedKeys = Array.from(dayBuckets.keys()).sort();
  const dailySeries: VelocityDailyPoint[] = [];

  for (let idx = 29; idx < orderedKeys.length; idx++) {
    const dateKey = orderedKeys[idx];
    const curr = dayBuckets.get(dateKey)!;
    const windowSlice = orderedKeys.slice(idx - 29, idx + 1).map((k) => dayBuckets.get(k)!);
    const ma30Rev = windowSlice.reduce((s, d) => s + d.dailyRevenueUsd, 0) / 30;
    const ma30Clicks = windowSlice.reduce((s, d) => s + d.clicks, 0) / 30;

    dailySeries.push({
      date: dateKey,
      label: dateKey.slice(5),
      dailyRevenueUsd: curr.dailyRevenueUsd,
      evergreenRevenueUsd: curr.evergreenRevenueUsd,
      quickTrendRevenueUsd: curr.quickTrendRevenueUsd,
      ma30RevenueUsd: Number(ma30Rev.toFixed(2)),
      clicks: curr.clicks,
      ma30Clicks: Number(ma30Clicks.toFixed(2)),
      optins: curr.optins,
      conversions: curr.conversions,
    });
  }

  const windowRevenueUsd = Number(
    dailySeries.reduce((s, d) => s + d.dailyRevenueUsd, 0).toFixed(2)
  );
  const windowEvergreen = dailySeries.reduce((s, d) => s + d.evergreenRevenueUsd, 0);
  const latest = dailySeries[dailySeries.length - 1];
  const last7 = dailySeries.slice(-7);
  const last7AvgRev = last7.length
    ? last7.reduce((s, d) => s + d.dailyRevenueUsd, 0) / last7.length
    : 0;
  const latestMa30Rev = latest?.ma30RevenueUsd ?? 0;
  const velocityDeltaPct =
    latestMa30Rev > 0
      ? Number((((last7AvgRev - latestMa30Rev) / latestMa30Rev) * 100).toFixed(1))
      : 0;

  const momentumStatus: VelocityForecastResponse["summary"]["momentumStatus"] =
    velocityDeltaPct >= 5
      ? "Accelerating"
      : velocityDeltaPct <= -5
        ? "Decelerating"
        : "On Pace";

  const evergreenSharePct =
    windowRevenueUsd > 0 ? Number(((windowEvergreen / windowRevenueUsd) * 100).toFixed(1)) : 0;

  const signalDiagnosis =
    windowRevenueUsd === 0
      ? "No real conversion revenue logged in this SQLite window yet — route /go clicks, /lp opt-ins, or S2S postbacks to build your 30d MA curve."
      : momentumStatus === "Accelerating"
        ? `7-day daily revenue ($${last7AvgRev.toFixed(2)}/d) is +${velocityDeltaPct}% above your 30d MA ($${latestMa30Rev.toFixed(2)}/d).`
        : momentumStatus === "Decelerating"
          ? `7-day daily revenue ($${last7AvgRev.toFixed(2)}/d) is ${velocityDeltaPct}% below your 30d MA ($${latestMa30Rev.toFixed(2)}/d) — test fresh hooks or bridge offers.`
          : `7-day pace ($${last7AvgRev.toFixed(2)}/d) is tracking within ±5% of your 30d MA ($${latestMa30Rev.toFixed(2)}/d).`;

  let forecast90d: Forecast90dPoint[] = [];
  let projected90dEvergreenUsd: number | null = null;
  let projected90dQuickTrendUsd: number | null = null;

  if (isForecast) {
    const evergreenBaseMonthly = Math.max(
      120,
      offerRows
        .filter((o) => o.track === "evergreen_recurring")
        .reduce((s, o) => s + Math.max(o.est12mLtvUsd * 0.15, o.estEpcUsd * 25, 40), 0)
    );
    const quickBaseMonthly = Math.max(
      80,
      offerRows
        .filter((o) => o.track !== "evergreen_recurring")
        .reduce((s, o) => s + Math.max(o.bountyMaxPayoutUsd || 0, o.estEpcUsd * 20, 35), 0)
    );

    let evgCum = windowEvergreen;
    let quickCum = Math.max(0, windowRevenueUsd - windowEvergreen);
    forecast90d = [];

    for (let step = 3; step <= 90; step += 3) {
      const monthIdx = step / 30;
      const compoundingFactor = 1 + monthIdx * 0.28;
      const decaySpike = 0.72 + Math.abs(Math.sin(step * 0.35)) * 0.55;
      evgCum += (evergreenBaseMonthly / 10) * compoundingFactor;
      quickCum += (quickBaseMonthly / 10) * decaySpike * Math.max(0.45, 1 - monthIdx * 0.14);

      const evgRounded = Number(evgCum.toFixed(2));
      const quickRounded = Number(quickCum.toFixed(2));
      forecast90d.push({
        dayOffset: step,
        dateLabel: `D+${step}`,
        evergreenCumulativeUsd: evgRounded,
        quickTrendCumulativeUsd: quickRounded,
        totalCumulativeUsd: Number((evgRounded + quickRounded).toFixed(2)),
        isSimulated: true,
      });
    }
    const lastForecast = forecast90d[forecast90d.length - 1];
    projected90dEvergreenUsd = lastForecast?.evergreenCumulativeUsd ?? 0;
    projected90dQuickTrendUsd = lastForecast?.quickTrendCumulativeUsd ?? 0;
  }

  return {
    mode: input.mode,
    days: input.days,
    isSimulatedForecast: isForecast,
    forecastDisclaimer: isForecast ? FORECAST_DISCLAIMER : null,
    dailySeries,
    forecast90d,
    summary: {
      windowRevenueUsd,
      latestMa30RevenueUsd: latestMa30Rev,
      latestMa30Clicks: latest?.ma30Clicks ?? 0,
      velocityDeltaPct,
      momentumStatus,
      evergreenSharePct,
      projected90dEvergreenUsd,
      projected90dQuickTrendUsd,
      signalDiagnosis,
    },
  };
}
