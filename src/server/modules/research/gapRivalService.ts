import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  CounterBriefRecord,
  GapItemRecord,
  GapScanResult,
  ResearchSignalRecord,
} from "../../../shared/types";
import { compilePlaybookPrompt } from "../../ai/promptCompiler";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import { affiliateOffers, clips, playbookRules, researchSignals } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { createCounterClip } from "./counterClipService";
import {
  buildInitialSparkline,
  computeJaccardNovelty,
  extractLooseJson,
  mapSignalRow,
} from "./helpers";

export { createCounterClip };

const DEFAULT_RIVALS = ["@Fireship", "@MKBHD", "@TheAIAdvantage", "@GrahamStephan"];

export async function runGapAndRivalScan(
  input: {
    niche?: string;
    freshness?: "24h" | "7d" | "30d";
    customQuery?: string;
    competitorChannels?: string[];
    includeLibraryGaps?: boolean;
    includeCompetitorGaps?: boolean;
  },
  userId?: string
): Promise<GapScanResult> {
  const niche = input.niche && input.niche !== "all" ? input.niche : "tech-ai";
  const channels =
    input.competitorChannels && input.competitorChannels.length > 0
      ? input.competitorChannels
      : DEFAULT_RIVALS;

  const clipRows = db.select().from(clips).orderBy(desc(clips.updatedAt)).all();
  const existingTitles = clipRows.map((c) => c.title);
  const activeRules = db
    .select()
    .from(playbookRules)
    .where(eq(playbookRules.status, "proven_winner"))
    .all();
  const topOffer = db.select().from(affiliateOffers).all()[0];
  const compiled = compilePlaybookPrompt({ domain: "hook", niche });

  const fallbackLibraryGaps = [
    {
      topic: `${niche} 60-Second Local Cost Breakdown (${input.freshness || "7d"})`,
      platform: "YouTube Shorts",
      velocityScore: 89,
      estRpmUsd: 11.8,
      hookMechanic: "Open with side-by-side $0 local vs $99 cloud monthly invoice proof.",
      counterHookBanner: "STOP PAYING $99/MO",
      recommendedTemplate: "split-stack",
      weaknessToExploit: "Library lacks concrete cost-comparison proof hooks.",
      monetizationFit: `Route to ${topOffer?.partnerName || "recurring SaaS offer"} via /go link.`,
    },
    {
      topic: `3 Retention Killers Ruining ${niche} Shorts Before Second 4`,
      platform: "TikTok",
      velocityScore: 84,
      estRpmUsd: 9.4,
      hookMechanic: "Freeze-frame redline audit at 0.8s with sharp sub-hit audio cue.",
      counterHookBanner: "FIX YOUR FIRST 3 SEC",
      recommendedTemplate: "blurred-backdrop",
      weaknessToExploit: "Existing drafts focus on setup instead of retention drop diagnostics.",
      monetizationFit: "Lead magnet retention checklist on /lp bridge page.",
    },
  ];

  const fallbackCompetitorGaps = [
    {
      topic: `${channels[0]} Missed This ${niche} Workflow Shortcut`,
      competitorChannel: channels[0],
      competitorBlindspot: "Covered hype demo only; skipped reproducible affiliate setup & mobile workflow.",
      sponsorIntel: "Detected SaaS sponsor slot (~$2.5k est) with weak mid-roll transition.",
      platform: "YouTube Shorts",
      velocityScore: 92,
      estRpmUsd: 13.2,
      hookMechanic: "Contrarian cold open addressing the exact workflow step the rival skipped.",
      counterHookBanner: "WHAT THEY SKIPPED",
      recommendedTemplate: "reaction-focus",
      weaknessToExploit: "Rival spent 12s on channel intro before showing the actual outcome.",
      monetizationFit: `Pin ${topOffer?.partnerName || "evergreen partner"} bridge link in top comment.`,
    },
    {
      topic: `Counter-Play: ${channels[1] || channels[0]} Benchmark Without Expensive Hardware`,
      competitorChannel: channels[1] || channels[0],
      competitorBlindspot: "Assumes enterprise hardware; zero budget creator path.",
      sponsorIntel: "Hardware affiliate tag only — missing recurring software upsell.",
      platform: "Instagram Reels",
      velocityScore: 86,
      estRpmUsd: 10.6,
      hookMechanic: "Show low-spec benchmark frame at 0.0s with immediate numeric delta.",
      counterHookBanner: "BUDGET BENCHMARK PROOF",
      recommendedTemplate: "dual-cam",
      weaknessToExploit: "High viewer complaints in comments about cost barrier.",
      monetizationFit: "Amazon ASIN + recurring SaaS bundle in /lp post-opt-in slot.",
    },
  ];

  const completion = await generateCopilotCompletion({
    systemPrompt: `You are ClipStudio Gap & Rival Radar. Return ONLY JSON { "libraryGaps": [...], "competitorGaps": [...] }.\n${compiled.compiledText}`,
    userPrompt: `Audit library (${existingTitles.slice(0, 12).join("; ")}) vs rivals (${channels.join(", ")}) for niche="${niche}", query="${input.customQuery || "high-RPM angles"}".`,
    fallbackText: JSON.stringify({
      libraryGaps: fallbackLibraryGaps,
      competitorGaps: fallbackCompetitorGaps,
    }),
  });

  const parsed = extractLooseJson<{
    libraryGaps?: Array<Record<string, unknown>>;
    competitorGaps?: Array<Record<string, unknown>>;
  }>(completion.text);

  const rawLib =
    input.includeLibraryGaps === false
      ? []
      : parsed?.libraryGaps?.length
        ? parsed.libraryGaps.slice(0, 4)
        : fallbackLibraryGaps;
  const rawComp =
    input.includeCompetitorGaps === false
      ? []
      : parsed?.competitorGaps?.length
        ? parsed.competitorGaps.slice(0, 4)
        : fallbackCompetitorGaps;

  const now = new Date().toISOString();
  const libraryGaps: GapItemRecord[] = [];
  const competitorGaps: GapItemRecord[] = [];
  const counterBriefs: CounterBriefRecord[] = [];
  const persistedSignals: ResearchSignalRecord[] = [];

  const persistGap = (
    item: Record<string, unknown>,
    gapType: "library_gap" | "competitor_gap",
    idx: number
  ) => {
    const fb =
      gapType === "library_gap"
        ? fallbackLibraryGaps[idx % fallbackLibraryGaps.length]
        : fallbackCompetitorGaps[idx % fallbackCompetitorGaps.length];
    const topic = String(item.topic || fb.topic).trim().slice(0, 220);
    const noveltyPct = computeJaccardNovelty(topic, existingTitles);
    const velocityScore = Math.max(45, Math.min(99, Math.round(Number(item.velocityScore ?? fb.velocityScore) || 85)));
    const gapScore = Math.round(noveltyPct * 0.55 + velocityScore * 0.45);
    const estRpmUsd = Math.max(1.5, Math.min(55, Number(item.estRpmUsd ?? fb.estRpmUsd) || 10.5));
    const hookMechanic = String(item.hookMechanic || fb.hookMechanic).trim();
    const counterHookBanner = String(item.counterHookBanner || fb.counterHookBanner).trim().slice(0, 40);
    const recommendedTemplate = String(item.recommendedTemplate || fb.recommendedTemplate).trim();
    const weaknessToExploit = String(item.weaknessToExploit || fb.weaknessToExploit).trim();
    const monetizationFit = String(item.monetizationFit || fb.monetizationFit).trim();
    const platform = String(item.platform || fb.platform).trim();
    const competitorChannel =
      gapType === "competitor_gap"
        ? String(item.competitorChannel || (fb as typeof fallbackCompetitorGaps[0]).competitorChannel)
        : null;
    const competitorBlindspot =
      gapType === "competitor_gap"
        ? String(item.competitorBlindspot || (fb as typeof fallbackCompetitorGaps[0]).competitorBlindspot)
        : null;
    const sponsorIntel =
      gapType === "competitor_gap"
        ? String(item.sponsorIntel || (fb as typeof fallbackCompetitorGaps[0]).sponsorIntel)
        : null;

    const signalId = `sig_${gapType === "library_gap" ? "lgap" : "cgap"}_${Date.now().toString(36)}_${idx}_${crypto.randomBytes(2).toString("hex")}`;

    db.insert(researchSignals)
      .values({
        id: signalId,
        signalType: gapType,
        niche,
        title: topic,
        sourceName: competitorChannel || `Library Audit (${clipRows.length} clips)`,
        sourceUrl: null,
        score: gapScore,
        estRpmUsd,
        payloadJson: {
          gapType,
          platform,
          noveltyPct,
          velocityScore,
          gapScore,
          competitorChannel,
          competitorBlindspot,
          sponsorIntel,
          hookMechanic,
          counterHookBanner,
          recommendedTemplate,
          weaknessToExploit,
          monetizationFit,
          sparkline: buildInitialSparkline(velocityScore, now),
        },
        pinned: idx === 0 && gapType === "competitor_gap",
        status: "inbox",
        createdAt: now,
      })
      .run();

    const row = db.select().from(researchSignals).where(eq(researchSignals.id, signalId)).get()!;
    persistedSignals.push(mapSignalRow(row));

    const gapRecord: GapItemRecord = {
      id: signalId,
      gapType,
      topic,
      niche,
      platform,
      noveltyPct,
      velocityScore,
      gapScore,
      estRpmUsd,
      competitorChannel,
      competitorBlindspot,
      sponsorIntel,
      hookMechanic,
      counterHookBanner,
      recommendedTemplate,
      weaknessToExploit,
      monetizationFit,
      signalId,
    };

    if (gapType === "library_gap") {
      libraryGaps.push(gapRecord);
    } else {
      competitorGaps.push(gapRecord);
      counterBriefs.push({
        id: `cbr_${signalId}`,
        rivalChannel: competitorChannel || channels[0],
        title: topic,
        hookMechanic,
        counterHookBanner,
        weaknessToExploit,
        recommendedTemplate,
        sponsorDetected: sponsorIntel,
        estRpmUsd,
        signalId,
      });
    }
  };

  rawLib.forEach((item, idx) => persistGap(item as Record<string, unknown>, "library_gap", idx));
  rawComp.forEach((item, idx) => persistGap(item as Record<string, unknown>, "competitor_gap", idx));

  writeAuditLog({
    actor: "user",
    action: "research_gap_scan",
    entityType: "research_signal",
    entityId: persistedSignals[0]?.id || null,
    status: "executed",
    details: {
      niche,
      clipsAudited: clipRows.length,
      rulesChecked: activeRules.length,
      libraryGapsCount: libraryGaps.length,
      competitorGapsCount: competitorGaps.length,
      userId: userId ?? null,
    },
  });

  return {
    libraryGaps,
    competitorGaps,
    counterBriefs,
    clipsAudited: clipRows.length,
    rulesChecked: activeRules.length,
    provider: completion.provider,
    signals: persistedSignals,
  };
}
