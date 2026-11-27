import crypto from "node:crypto";
import type { ClipStudioDb } from "./client";
import {
  clipMediaAssets,
  playbookRules,
  researchSignals,
  sponsorsAndMediakit,
} from "./schema";

export function stableId(prefix: string, raw: string): string {
  const hash = crypto.createHash("sha256").update(raw).digest("hex").slice(0, 16);
  return `${prefix}_${hash}`;
}

export function asArray<T = Record<string, unknown>>(val: unknown): T[] {
  return Array.isArray(val) ? (val as T[]) : [];
}

export function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

export interface ExtrasImportCounts {
  researchSignals: number;
  sponsors: number;
  savedAssets: number;
  playbookRules: number;
}

export function importV1SignalsAndAssets(
  tx: Parameters<Parameters<ClipStudioDb["transaction"]>[0]>[0],
  workspace: Record<string, unknown>,
  now: string
): ExtrasImportCounts {
  const counts: ExtrasImportCounts = {
    researchSignals: 0,
    sponsors: 0,
    savedAssets: 0,
    playbookRules: 0,
  };

  const pushSignal = (
    id: string,
    signalType: string,
    title: string,
    opts: {
      niche?: unknown;
      sourceName?: unknown;
      sourceUrl?: unknown;
      score?: unknown;
      estRpmUsd?: unknown;
      pinned?: boolean;
      payload: Record<string, unknown>;
    }
  ) => {
    const res = tx
      .insert(researchSignals)
      .values({
        id,
        signalType,
        niche: opts.niche ? String(opts.niche) : null,
        title,
        sourceName: opts.sourceName ? String(opts.sourceName) : null,
        sourceUrl: opts.sourceUrl ? String(opts.sourceUrl) : null,
        score: Number(opts.score || 0),
        estRpmUsd: Number(opts.estRpmUsd || 0),
        payloadJson: opts.payload,
        pinned: Boolean(opts.pinned),
        status: "active",
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
    counts.researchSignals += res.changes;
  };

  for (const opp of asArray<Record<string, unknown>>(workspace.researchOpportunities)) {
    pushSignal(
      String(opp.id || stableId("opp", String(opp.topic || now))),
      "outlier_brief",
      String(opp.topic || "Research Opportunity"),
      {
        niche: opp.niche,
        sourceName: opp.source,
        sourceUrl: opp.sourceUrl,
        score: opp.viralScore,
        estRpmUsd: opp.estimatedRpmUsd,
        payload: opp,
      }
    );
  }

  const discovery = asRecord(workspace.opportunityDiscovery);
  for (const topic of asArray<Record<string, unknown>>(discovery?.topics)) {
    const sigType = topic.gapType === "competitor-gap" ? "competitor_gap" : "library_gap";
    pushSignal(
      String(topic.id || stableId("gap", String(topic.topic || now))),
      sigType,
      String(topic.topic || "Opportunity Gap"),
      {
        niche: topic.niche,
        sourceName: topic.sourceTitle || topic.competitorChannel,
        sourceUrl: topic.sourceUrl,
        score: topic.noveltyPct,
        estRpmUsd: topic.estimatedRpmUsd,
        payload: topic,
      }
    );
  }

  for (const alert of asArray<Record<string, unknown>>(workspace.competitiveAlerts)) {
    pushSignal(
      String(alert.id || stableId("ca", String(alert.videoTitle || now))),
      "competitor_alert",
      String(alert.videoTitle || "Competitor Alert"),
      {
        niche: alert.niche,
        sourceName: alert.competitorChannel,
        sourceUrl: alert.videoUrl,
        score: alert.observedViews,
        estRpmUsd: alert.estimatedUpsideRpmUsd,
        payload: alert,
      }
    );
  }

  const trendPulse = asRecord(workspace.trendPulse);
  for (const topic of asArray<Record<string, unknown>>(trendPulse?.topics)) {
    pushSignal(
      String(topic.id || stableId("tp", String(topic.gameOrTopic || now))),
      "trend_pulse",
      String(topic.gameOrTopic || "Trend Pulse"),
      {
        niche: topic.category,
        score: topic.heatLevel === "breakout" ? 95 : topic.heatLevel === "rising" ? 75 : 55,
        pinned: Boolean(topic.pinnedPriority),
        payload: topic,
      }
    );
  }

  const deepResearch = asRecord(workspace.deepResearch);
  for (const finding of asArray<Record<string, unknown>>(deepResearch?.findings)) {
    pushSignal(
      String(finding.id || stableId("dr", String(finding.painPoint || now))),
      "deep_finding",
      String(finding.painPoint || "Deep Research Finding"),
      {
        sourceName: finding.sourceChannel,
        score: finding.confidenceScore,
        estRpmUsd: finding.estRpmUsd,
        payload: finding,
      }
    );
  }

  const industryNews = asRecord(workspace.industryNews);
  for (const item of asArray<Record<string, unknown>>(industryNews?.items)) {
    pushSignal(
      String(item.id || stableId("news", String(item.title || now))),
      "industry_news",
      String(item.title || "Industry News"),
      { sourceName: item.source, sourceUrl: item.url, payload: item }
    );
  }

  const monetizationPlan = asRecord(workspace.monetizationPlan);
  for (const sp of asArray<Record<string, unknown>>(monetizationPlan?.sponsorPipeline)) {
    const id = String(sp.id || stableId("sp", String(sp.brand || now)));
    const res = tx
      .insert(sponsorsAndMediakit)
      .values({
        id,
        recordType: "sponsor_deal",
        brand: String(sp.brand || "Sponsor"),
        niche: sp.niche ? String(sp.niche) : null,
        dealModel: sp.model ? String(sp.model) : null,
        estMonthlyUsd: Number(sp.estMonthlyUsd || 0),
        ctaHook: sp.ctaHook ? String(sp.ctaHook) : null,
        status: String(sp.status || "prospect"),
        updatedAt: now,
      })
      .onConflictDoNothing()
      .run();
    counts.sponsors += res.changes;
  }

  for (const asset of asArray<Record<string, unknown>>(workspace.savedAssets)) {
    const id = String(asset.id || stableId("ast", String(asset.title || asset.sourceUrl || now)));
    const role = asset.assetType === "meme-template" ? "vault_meme" : "vault_stock";
    const res = tx
      .insert(clipMediaAssets)
      .values({
        id,
        clipId: null,
        assetRole: role,
        title: String(asset.title || "Saved Asset"),
        sourceUrl: asset.sourceUrl ? String(asset.sourceUrl) : null,
        license: asset.license ? String(asset.license) : null,
        niche: asset.niche ? String(asset.niche) : null,
        metadataJson: asset,
        createdAt: String(asset.savedAt || now),
      })
      .onConflictDoNothing()
      .run();
    counts.savedAssets += res.changes;
  }

  const selfLearning = asRecord(workspace.selfLearning);
  for (const ruleText of asArray<string>(selfLearning?.learnedRules)) {
    if (typeof ruleText !== "string" || !ruleText.trim()) continue;
    const id = stableId("pbr_v1", ruleText.trim());
    const res = tx
      .insert(playbookRules)
      .values({
        id,
        domain: "hook",
        ruleText: ruleText.trim(),
        isAntiPattern: false,
        confidenceScore: 0.72,
        sampleSize: 3,
        liftPct: 0,
        status: "testing",
        rationale: "Imported from V1 selfLearning.learnedRules",
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()
      .run();
    counts.playbookRules += res.changes;
  }

  return counts;
}
