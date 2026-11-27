import { eq } from "drizzle-orm";
import type {
  ClipRecord,
  CommanderStage,
  ResearchSignalRecord,
  ResearchSignalStatus,
  ResearchSignalType,
  SignalSparklinePoint,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  clips,
  cloakedLinks,
  landingPages,
  researchSignals,
} from "../../db/schema";

export function normalizeSignalStage(status: string | null | undefined): CommanderStage {
  if (status === "shortlisted") return "shortlisted";
  if (status === "in_production" || status === "promoted") return "in_production";
  if (status === "archived" || status === "dismissed") return "archived";
  return "inbox";
}

export function stageMatchesFilter(
  rowStatus: string | null | undefined,
  filterStatus: string
): boolean {
  const f = filterStatus.trim().toLowerCase();
  if (!f || f === "all") return true;
  const stage = normalizeSignalStage(rowStatus);
  if (f === "active") return stage === "inbox" || stage === "shortlisted";
  if (f === "promoted") return stage === "in_production";
  if (f === "dismissed") return stage === "archived";
  return stage === f || (rowStatus || "").toLowerCase() === f;
}

export function buildInitialSparkline(
  score: number,
  nowIso: string,
  heatLevel?: "breakout" | "rising" | "steady"
): SignalSparklinePoint[] {
  const base = Math.max(10, Math.min(100, Math.round(score)));
  const ts = Date.parse(nowIso) || Date.now();
  const offsets = [-36, -24, -12, 0];
  const deltas = [-14, -8, -3, 0];
  return offsets.map((hrs, idx) => ({
    recordedAt: new Date(ts + hrs * 3600_000).toISOString(),
    velocityScore: Math.max(8, Math.min(100, base + deltas[idx])),
    heatLevel: idx === 3 ? heatLevel : undefined,
  }));
}

export function appendSparklinePoint(
  existing: SignalSparklinePoint[],
  score: number,
  nowIso: string,
  heatLevel?: "breakout" | "rising" | "steady"
): SignalSparklinePoint[] {
  const nextPoint: SignalSparklinePoint = {
    recordedAt: nowIso,
    velocityScore: Math.max(1, Math.min(100, Math.round(score))),
    ...(heatLevel ? { heatLevel } : {}),
  };
  return [...existing, nextPoint].slice(-16);
}

export function extractSparkline(
  payload: Record<string, unknown> | null,
  fallbackScore: number,
  createdAt: string
): SignalSparklinePoint[] {
  const rawList = Array.isArray(payload?.sparkline)
    ? payload.sparkline
    : Array.isArray(payload?.history)
      ? payload.history
      : null;

  if (rawList && rawList.length > 0) {
    const parsed: SignalSparklinePoint[] = [];
    for (const item of rawList) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const velocityScore = Number(rec.velocityScore ?? rec.score ?? fallbackScore);
      const recordedAt =
        typeof rec.recordedAt === "string" && rec.recordedAt ? rec.recordedAt : createdAt;
      const heat =
        rec.heatLevel === "breakout" || rec.heatLevel === "rising" || rec.heatLevel === "steady"
          ? rec.heatLevel
          : undefined;
      if (Number.isFinite(velocityScore)) {
        parsed.push({
          recordedAt,
          velocityScore: Math.max(0, Math.min(100, Math.round(velocityScore))),
          ...(heat ? { heatLevel: heat } : {}),
        });
      }
    }
    if (parsed.length > 0) return parsed;
  }

  return buildInitialSparkline(fallbackScore, createdAt);
}

export function readStr(
  payload: Record<string, unknown> | null,
  keys: string[],
  fallback = ""
): string {
  if (!payload) return fallback;
  for (const key of keys) {
    const val = payload[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  return fallback;
}

export function readNum(
  payload: Record<string, unknown> | null,
  keys: string[],
  fallback: number
): number {
  if (!payload) return fallback;
  for (const key of keys) {
    const val = Number(payload[key]);
    if (Number.isFinite(val) && val > 0) return val;
  }
  return fallback;
}

export function mapSignalRow(
  row: typeof researchSignals.$inferSelect
): ResearchSignalRecord {
  const payload = (row.payloadJson || null) as Record<string, unknown> | null;
  const normalizedScore = Math.max(
    1,
    Math.min(100, Math.round(row.score > 100 ? Math.min(99, row.score / 1000) : row.score || 68))
  );
  const velocityScore = Math.round(
    readNum(payload, ["velocityScore", "viralScore", "confidenceScore"], normalizedScore)
  );
  const gapScore = Math.round(
    readNum(payload, ["gapScore", "noveltyPct"], Math.max(55, Math.min(98, velocityScore - 4)))
  );
  const hookMechanic = readStr(
    payload,
    ["hookMechanic", "hookBlueprint", "viralHookAngle", "suggestedHook", "hookPattern", "clipAngle", "actionableTakeaway"],
    `0-3s contrast cold open targeting "${row.title.slice(0, 68)}"`
  );
  const monetizationFit = readStr(
    payload,
    ["monetizationFit", "monetizationPath", "monetizationAngle", "recommendedAffiliate", "angleBrief"],
    `Pinned /go affiliate bridge + lead magnet (~$${row.estRpmUsd.toFixed(2)} RPM)`
  );
  const platform = readStr(payload, ["platform", "sourcePlatform"], "YouTube Shorts") || null;

  return {
    id: row.id,
    signalType: row.signalType as ResearchSignalType,
    niche: row.niche,
    title: row.title,
    sourceName: row.sourceName,
    sourceUrl: row.sourceUrl,
    score: normalizedScore,
    estRpmUsd: Number((row.estRpmUsd || 0).toFixed(2)),
    payload,
    pinned: Boolean(row.pinned),
    status: row.status as ResearchSignalStatus,
    stage: normalizeSignalStage(row.status),
    platform,
    velocityScore: Math.max(1, Math.min(100, velocityScore)),
    gapScore: Math.max(1, Math.min(100, gapScore)),
    hookMechanic,
    monetizationFit,
    notes: readStr(payload, ["notes"], ""),
    assignedOfferId: readStr(payload, ["assignedOfferId"], "") || null,
    sparkline: extractSparkline(payload, velocityScore, row.createdAt),
    createdAt: row.createdAt,
  };
}

export function detectPlatformFromUrl(url?: string | null, fallback = "YouTube Shorts"): string {
  if (!url) return fallback;
  const lower = url.toLowerCase();
  if (lower.includes("tiktok.com")) return "TikTok";
  if (lower.includes("instagram.com")) return "Instagram Reels";
  if (lower.includes("youtube.com/shorts")) return "YouTube Shorts";
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) return "YouTube";
  if (lower.includes("x.com") || lower.includes("twitter.com")) return "X Video";
  return fallback;
}

export function extractLooseJson<T = Record<string, unknown>>(raw: string): T | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);
  return new Set(words);
}

export function computeJaccardNovelty(candidate: string, existingTitles: string[]): number {
  const a = tokenize(candidate);
  if (a.size === 0 || existingTitles.length === 0) return 92;
  let maxOverlap = 0;
  for (const title of existingTitles) {
    const b = tokenize(title);
    if (b.size === 0) continue;
    let inter = 0;
    for (const token of a) {
      if (b.has(token)) inter += 1;
    }
    const union = a.size + b.size - inter;
    if (union > 0) {
      maxOverlap = Math.max(maxOverlap, inter / union);
    }
  }
  return Math.max(18, Math.min(99, Math.round((1 - maxOverlap) * 100)));
}

export function resolveOfferAndFunnelMatch(niche?: string | null, preferredOfferId?: string | null): {
  offerId: string | null;
  partnerName: string;
  offerHook: string;
  slug: string;
  ctaPath: string;
} {
  const allOffers = db.select().from(affiliateOffers).all();
  const matchedOffer =
    (preferredOfferId ? allOffers.find((o) => o.id === preferredOfferId) : undefined) ||
    allOffers.find((o) => o.status === "active" && (!niche || o.niche === niche)) ||
    allOffers.find((o) => o.status === "active") ||
    allOffers[0];

  const links = db.select().from(cloakedLinks).all();
  const lps = db.select().from(landingPages).all();

  const matchedLink =
    (matchedOffer ? links.find((l) => l.defaultOfferId === matchedOffer.id && l.active) : undefined) ||
    links.find((l) => l.active) ||
    links[0];
  const matchedLp =
    (matchedOffer ? lps.find((lp) => lp.linkedOfferId === matchedOffer.id && lp.active) : undefined) ||
    lps.find((lp) => lp.active) ||
    lps[0];

  const slug = matchedLink ? `/go/${matchedLink.slug}` : matchedLp ? `/lp/${matchedLp.slug}` : "/go/studio-kit";
  return {
    offerId: matchedOffer?.id ?? null,
    partnerName: matchedOffer?.partnerName || "Creator Studio Toolkit",
    offerHook: matchedOffer?.offerHook || "free starter checklist & setup",
    slug,
    ctaPath: slug,
  };
}

export function mapClipRowForResearch(row: typeof clips.$inferSelect): ClipRecord {
  return {
    id: row.id,
    contentFormat: row.contentFormat as ClipRecord["contentFormat"],
    sourcePlatform: row.sourcePlatform,
    sourceUrl: row.sourceUrl,
    title: row.title,
    gameCategory: row.gameCategory,
    niche: row.niche,
    streamerName: row.streamerName,
    streamerHandle: row.streamerHandle,
    views: row.views,
    channelBaselineViews: row.channelBaselineViews,
    outlierMultiplier: row.outlierMultiplier,
    durationSec: row.durationSec,
    duplicateCrossPosts: row.duplicateCrossPosts,
    gameplayThumbnail: row.gameplayThumbnail,
    facecamThumbnail: row.facecamThumbnail,
    transcript: row.transcript,
    isFaceless: row.isFaceless,
    facelessStyle: row.facelessStyle,
    qaStatus: row.qaStatus as ClipRecord["qaStatus"],
    qaResult: row.qaResultJson ?? null,
    clipHealth: row.clipHealthJson ?? null,
    hookGrade: row.hookGradeJson ?? null,
    layout: row.layoutJson ?? null,
    captions: row.captionsJson ?? null,
    carouselSlides: row.carouselSlidesJson ?? null,
    sfxCues: row.sfxCuesJson ?? null,
    brollCues: row.brollCuesJson ?? null,
    hookVariants: row.hookVariantsJson ?? null,
    localizations: row.localizationsJson ?? null,
    activeLocale: row.activeLocale,
    reviewNotes: row.reviewNotesJson ?? null,
    seo: row.seoJson ?? null,
    complianceFlags: row.complianceFlagsJson ?? null,
    trialReelGroupId: row.trialReelGroupId,
    assignedChannelId: row.assignedChannelId,
    publishStatus: row.publishStatus as ClipRecord["publishStatus"],
    scheduledFor: row.scheduledFor,
    publishedAt: row.publishedAt,
    publishedMetrics: row.publishedMetricsJson ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function getSignalById(id: string): ResearchSignalRecord | null {
  const row = db.select().from(researchSignals).where(eq(researchSignals.id, id)).get();
  return row ? mapSignalRow(row) : null;
}
