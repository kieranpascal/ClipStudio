import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type { TrendItemRecord } from "../../../shared/types";
import { compilePlaybookPrompt } from "../../ai/promptCompiler";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import { researchSignals, workspaceConfig } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import {
  appendSparklinePoint,
  buildInitialSparkline,
  extractLooseJson,
  extractSparkline,
  readStr,
} from "./helpers";
import { listIndustryNews, scanOrPromoteIndustryNews } from "./newsService";

export { listIndustryNews, scanOrPromoteIndustryNews };

function getTrackedGamesSet(): Set<string> {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "pipeline"))
    .get();
  const raw = (row?.valueJson || {}) as { targetGames?: Array<{ name?: string; enabled?: boolean }> };
  const list = Array.isArray(raw.targetGames) ? raw.targetGames : [];
  return new Set(
    list
      .filter((g) => g.enabled !== false && typeof g.name === "string")
      .map((g) => g.name!.trim().toLowerCase())
  );
}

export function listTrends(): {
  trends: TrendItemRecord[];
  trackedGames: string[];
} {
  const trackedSet = getTrackedGamesSet();
  const rows = db
    .select()
    .from(researchSignals)
    .where(eq(researchSignals.signalType, "trend_pulse"))
    .orderBy(desc(researchSignals.pinned), desc(researchSignals.score), desc(researchSignals.createdAt))
    .all();

  const trends: TrendItemRecord[] = rows.map((row) => {
    const payload = (row.payloadJson || {}) as Record<string, unknown>;
    const score = Math.max(1, Math.min(100, Math.round(row.score || 75)));
    const history = extractSparkline(payload, score, row.createdAt);
    const rawHeat = payload.heatLevel;
    const heatLevel: TrendItemRecord["heatLevel"] =
      rawHeat === "breakout" || rawHeat === "rising" || rawHeat === "steady"
        ? rawHeat
        : score >= 88
          ? "breakout"
          : score >= 74
            ? "rising"
            : "steady";
    const category = readStr(payload, ["category", "niche"], row.niche || "tech-ai");
    const summary = readStr(
      payload,
      ["summary", "whyItWins"],
      `Sustained velocity across short-form discovery (${score}/100).`
    );
    const clipAngle = readStr(
      payload,
      ["clipAngle", "hookMechanic"],
      `0-3s pattern interrupt breakdown on "${row.title}"`
    );
    const recommendedTemplate = readStr(payload, ["recommendedTemplate"], "split-stack");

    return {
      id: row.id,
      signalType: "trend_pulse",
      niche: row.niche,
      title: row.title,
      sourceName: row.sourceName,
      sourceUrl: row.sourceUrl,
      score,
      estRpmUsd: Number((row.estRpmUsd || 8.4).toFixed(2)),
      payload,
      pinned: Boolean(row.pinned),
      status: row.status as TrendItemRecord["status"],
      stage: "inbox",
      platform: readStr(payload, ["platform"], "YouTube Shorts"),
      velocityScore: score,
      gapScore: Math.max(55, score - 5),
      hookMechanic: clipAngle,
      monetizationFit: readStr(payload, ["monetizationFit"], "Bridge /go offer + #ad"),
      notes: readStr(payload, ["notes"], ""),
      assignedOfferId: readStr(payload, ["assignedOfferId"], "") || null,
      sparkline: history,
      createdAt: row.createdAt,
      heatLevel,
      category,
      summary,
      clipAngle,
      recommendedTemplate,
      history,
      tracked: trackedSet.has(row.title.trim().toLowerCase()),
    };
  });

  return { trends, trackedGames: Array.from(trackedSet) };
}

export async function scanOrUpdateTrends(
  input: {
    focus?: string;
    niche?: string;
    pinTopicId?: string;
    trackGameName?: string;
  },
  userId?: string
): Promise<{ trends: TrendItemRecord[]; trackedGames: string[]; provider?: string }> {
  if (input.pinTopicId) {
    const existing = db
      .select()
      .from(researchSignals)
      .where(eq(researchSignals.id, input.pinTopicId))
      .get();
    if (existing) {
      db.update(researchSignals)
        .set({ pinned: !existing.pinned })
        .where(eq(researchSignals.id, existing.id))
        .run();
      writeAuditLog({
        actor: "user",
        action: "trend_pin_toggled",
        entityType: "research_signal",
        entityId: existing.id,
        status: "executed",
        details: { pinned: !existing.pinned, userId: userId ?? null },
      });
    }
    return listTrends();
  }

  if (input.trackGameName) {
    const clean = input.trackGameName.trim();
    const row = db
      .select()
      .from(workspaceConfig)
      .where(eq(workspaceConfig.key, "pipeline"))
      .get();
    const cfg = (row?.valueJson || {}) as Record<string, unknown>;
    const existingList = Array.isArray(cfg.targetGames)
      ? (cfg.targetGames as Array<{ name: string; enabled?: boolean }>)
      : [];
    const idx = existingList.findIndex(
      (g) => g.name.trim().toLowerCase() === clean.toLowerCase()
    );
    const nextList =
      idx >= 0
        ? existingList.map((g, i) => (i === idx ? { ...g, enabled: g.enabled === false } : g))
        : [...existingList, { name: clean, enabled: true }];

    db.insert(workspaceConfig)
      .values({
        key: "pipeline",
        valueJson: { ...cfg, targetGames: nextList },
        updatedAt: new Date().toISOString(),
      })
      .onConflictDoUpdate({
        target: workspaceConfig.key,
        set: {
          valueJson: { ...cfg, targetGames: nextList },
          updatedAt: new Date().toISOString(),
        },
      })
      .run();
    return listTrends();
  }

  const focus = input.focus?.trim() || "AI & Creator Tools";
  const niche = input.niche?.trim() || "tech-ai";
  const compiled = compilePlaybookPrompt({ domain: "hook", niche });

  const fallbackTrends = [
    {
      title: `${focus}: Local-First AI Edit Loops`,
      category: niche,
      heatLevel: "breakout" as const,
      velocityScore: 93,
      estRpmUsd: 12.4,
      summary: "Creators replacing $100/mo cloud subscriptions with local NVENC & LM Studio pipelines.",
      clipAngle: "0-3s invoice comparison hook showing $0 local render speed",
      recommendedTemplate: "split-stack",
    },
    {
      title: "65s+ TikTok Creator Rewards Split Strategy",
      category: niche,
      heatLevel: "breakout" as const,
      velocityScore: 89,
      estRpmUsd: 10.8,
      summary: "Dual-cut workflows turning 38s Shorts into 66s TikTok Rewards winners.",
      clipAngle: "Show 25-58s vs 65-90s RPM chart in first 2.5 seconds",
      recommendedTemplate: "blurred-backdrop",
    },
    {
      title: "4:5 Affiliate Carousel Bridges (+81% Saves)",
      category: "finance",
      heatLevel: "rising" as const,
      velocityScore: 83,
      estRpmUsd: 14.1,
      summary: "5-slide Data Card + Checklist carousels driving higher bio opt-in rates than talking heads.",
      clipAngle: "Tease Slide 5 free checklist in Slide 1 headline",
      recommendedTemplate: "reaction-focus",
    },
    {
      title: "IG Trial Reels 3-Hook Outward Syndication",
      category: "tech-ai",
      heatLevel: "rising" as const,
      velocityScore: 79,
      estRpmUsd: 9.6,
      summary: "Visually distinct opening frames graduating winners to Shorts and TikTok.",
      clipAngle: "Compare 3 opening visual frames side by side",
      recommendedTemplate: "dual-cam",
    },
  ];

  const completion = await generateCopilotCompletion({
    systemPrompt: `Return ONLY JSON { "topics": Array<{ title, category, heatLevel, velocityScore, estRpmUsd, summary, clipAngle, recommendedTemplate }> }.\n${compiled.compiledText}`,
    userPrompt: `Scan breakout creator & clipping trends for focus="${focus}" (niche="${niche}").`,
    fallbackText: JSON.stringify({ topics: fallbackTrends }),
  });

  const parsed = extractLooseJson<{ topics?: Array<Record<string, unknown>> }>(completion.text);
  const rawTopics =
    parsed?.topics && parsed.topics.length > 0 ? parsed.topics.slice(0, 6) : fallbackTrends;

  const existingAll = db
    .select()
    .from(researchSignals)
    .where(eq(researchSignals.signalType, "trend_pulse"))
    .all();

  const now = new Date().toISOString();
  rawTopics.forEach((item, idx) => {
    const fb = fallbackTrends[idx % fallbackTrends.length];
    const obj = item as Record<string, unknown>;
    const title = String(obj.title || fb.title).trim().slice(0, 180);
    const velocityScore = Math.max(
      45,
      Math.min(99, Math.round(Number(obj.velocityScore ?? fb.velocityScore) || 82))
    );
    const heat =
      obj.heatLevel === "breakout" || obj.heatLevel === "rising" || obj.heatLevel === "steady"
        ? obj.heatLevel
        : fb.heatLevel;
    const category = String(obj.category || fb.category).trim();
    const summary = String(obj.summary || fb.summary).trim();
    const clipAngle = String(obj.clipAngle || fb.clipAngle).trim();
    const recommendedTemplate = String(obj.recommendedTemplate || fb.recommendedTemplate).trim();
    const estRpmUsd = Math.max(1.5, Math.min(50, Number(obj.estRpmUsd ?? fb.estRpmUsd) || 9.8));

    const match = existingAll.find(
      (e) => e.title.trim().toLowerCase() === title.toLowerCase()
    );

    if (match) {
      const prevHist = extractSparkline(match.payloadJson || null, match.score, match.createdAt);
      const nextHist = appendSparklinePoint(prevHist, velocityScore, now, heat);
      db.update(researchSignals)
        .set({
          score: velocityScore,
          estRpmUsd,
          payloadJson: {
            ...(match.payloadJson || {}),
            heatLevel: heat,
            category,
            summary,
            clipAngle,
            recommendedTemplate,
            history: nextHist,
            sparkline: nextHist,
          },
        })
        .where(eq(researchSignals.id, match.id))
        .run();
    } else {
      const id = `sig_tp_${Date.now().toString(36)}_${idx}_${crypto.randomBytes(2).toString("hex")}`;
      const history = buildInitialSparkline(velocityScore, now, heat);
      db.insert(researchSignals)
        .values({
          id,
          signalType: "trend_pulse",
          niche: category,
          title,
          sourceName: `TrendPulse (${completion.provider})`,
          sourceUrl: null,
          score: velocityScore,
          estRpmUsd,
          payloadJson: {
            heatLevel: heat,
            category,
            summary,
            clipAngle,
            recommendedTemplate,
            platform: "YouTube Shorts",
            history,
            sparkline: history,
          },
          pinned: idx === 0,
          status: "inbox",
          createdAt: now,
        })
        .run();
    }
  });

  writeAuditLog({
    actor: "user",
    action: "trends_scanned",
    entityType: "research_signal",
    entityId: null,
    status: "executed",
    details: { focus, niche, count: rawTopics.length, provider: completion.provider, userId: userId ?? null },
  });

  return { ...listTrends(), provider: completion.provider };
}
