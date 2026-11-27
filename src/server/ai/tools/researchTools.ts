import { z } from "zod";
import { analyzeCommentsAndBuyingIntent } from "../../modules/research/commentsService";
import { loadCrawlers, triggerCrawlerRunJob } from "../../modules/research/crawlerService";
import {
  createClipFromSignal,
  listResearchSignals,
  runDeepResearchScan,
} from "../../modules/research/deepScanService";
import {
  extractFormatDna,
  saveFormatDnaToPlaybook,
} from "../../modules/research/formatDnaService";
import { createCounterClip } from "../../modules/research/gapRivalService";
import type { ToolDefinition } from "./types";

export const RESEARCH_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  run_deep_research: {
    name: "run_deep_research",
    label: "Run Deep Research Scan",
    category: "research",
    description:
      "Run multi-source deep research on a niche or keyword and persist ranked outlier signals into SQLite.",
    gatePolicy: "AUTO",
    estCostUsd: 0.002,
    inputSchema: z.object({
      query: z.string().trim().min(2).max(260),
      niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
      platform: z.string().trim().min(1).max(60).optional().default("YouTube Shorts"),
      maxResults: z.number().int().min(2).max(8).optional().default(4),
    }),
    formatPreview: (args) =>
      `Run Deep Research scan on "${args.query}" (${args.niche ?? "tech-ai"} / ${args.platform ?? "YouTube Shorts"}).`,
    execute: async (args, ctx) => {
      const result = await runDeepResearchScan(
        {
          query: args.query,
          niche: args.niche,
          platform: args.platform,
          autoPinTop: true,
          maxResults: args.maxResults,
        },
        ctx.actor,
        ctx.userId
      );
      return {
        summary: `Persisted ${result.signals.length} outlier signal(s) (${result.provider}): ${result.executiveBrief}`,
        output: result,
      };
    },
  },
  extract_format_dna: {
    name: "extract_format_dna",
    label: "Extract Format DNA",
    category: "research",
    description:
      "Extract transferable Format DNA (hook, beat cadence, pacing, CTA timing) from a URL or transcript, optionally saving to SelfMem.",
    gatePolicy: "AUTO",
    estCostUsd: 0.002,
    inputSchema: z
      .object({
        sourceUrl: z.string().trim().max(600).optional(),
        transcript: z.string().trim().max(6000).optional(),
        notes: z.string().trim().max(2000).optional(),
        niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
        platform: z.string().trim().min(1).max(60).optional(),
        saveToPlaybook: z.boolean().optional().default(false),
      })
      .refine((v) => Boolean(v.sourceUrl || v.transcript || v.notes), {
        message: "Provide sourceUrl, transcript, or notes for Format DNA extraction.",
      }),
    formatPreview: (args) =>
      `Extract Format DNA from ${args.sourceUrl || "pasted transcript/notes"} (${args.niche ?? "tech-ai"}).`,
    execute: async (args, ctx) => {
      const extracted = await extractFormatDna(args, ctx.actor, ctx.userId);
      let saved = null;
      if (args.saveToPlaybook) {
        saved = saveFormatDnaToPlaybook(
          { signalId: extracted.signal.id, dna: extracted.dna, saveToPlaybook: true, saveToSwipeFile: true },
          ctx.actor,
          ctx.userId
        );
      }
      return {
        summary: `Extracted ${extracted.dna.beatCadence.length}-beat Format DNA "${extracted.dna.title}" (${extracted.dna.platform})${saved?.rule ? ` & saved Playbook rule ${saved.rule.id}` : ""}.`,
        output: { ...extracted, saved },
      };
    },
  },
  create_clip_from_signal: {
    name: "create_clip_from_signal",
    label: "Create Clip from Signal",
    category: "studio",
    description:
      "Convert a research signal (or rival angle) into a tracked SQLite clip draft with hookMechanic & hook banner.",
    gatePolicy: "AUTO",
    estCostUsd: 0.001,
    inputSchema: z.object({
      signalId: z.string().trim().min(1).max(120).optional(),
      rivalTitle: z.string().trim().max(240).optional(),
      niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
      platform: z.string().trim().min(1).max(60).optional().default("YouTube Shorts"),
    }),
    formatPreview: (args) =>
      `Create Studio clip draft from signal ${args.signalId || args.rivalTitle || "(top inbox signal)"}.`,
    execute: async (args, ctx) => {
      if (args.signalId) {
        const res = await createClipFromSignal(args.signalId, ctx.actor, ctx.userId);
        if (!res) throw new Error(`Research signal ${args.signalId} not found.`);
        return {
          summary: `Created clip ${res.clip.id} ("${res.clip.title}") with hookMechanic: ${res.hookMechanic}`,
          output: res,
        };
      }
      const topSignal = listResearchSignals({ limit: 1 }).signals[0];
      if (topSignal && !args.rivalTitle) {
        const res = await createClipFromSignal(topSignal.id, ctx.actor, ctx.userId);
        if (res) {
          return {
            summary: `Created clip ${res.clip.id} from top signal ${topSignal.id} (${res.hookMechanic}).`,
            output: res,
          };
        }
      }
      const res = await createCounterClip(
        {
          rivalTitle: args.rivalTitle || "High-Velocity Counter Hook Concept",
          niche: args.niche,
          platform: args.platform,
        },
        ctx.actor,
        ctx.userId
      );
      return {
        summary: `Created counter-clip ${res.clip.id} with hookMechanic: ${res.hookMechanic}`,
        output: res,
      };
    },
  },
  analyze_buying_intent_comments: {
    name: "analyze_buying_intent_comments",
    label: "Analyze Buying-Intent Comments",
    category: "research",
    description:
      "Analyze comment threads for sentiment breakdown, pain points, and high-intent buyer questions for /go or /lp replies.",
    gatePolicy: "AUTO",
    estCostUsd: 0.002,
    inputSchema: z.object({
      niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
      platform: z.string().trim().min(1).max(60).optional().default("YouTube Shorts"),
      topicQuery: z.string().trim().max(240).optional(),
      rawComments: z.union([z.string().max(8000), z.array(z.string()).max(30)]).optional(),
    }),
    formatPreview: (args) =>
      `Analyze comments & extract buying-intent leads for ${args.niche ?? "tech-ai"} (${args.platform ?? "YouTube Shorts"}).`,
    execute: async (args, ctx) => {
      const result = await analyzeCommentsAndBuyingIntent(args, ctx.actor, ctx.userId);
      return {
        summary: `Analyzed comments (${result.breakdown.positivePct}% positive) & queued ${result.buyingIntentComments.length} buying-intent lead(s).`,
        output: result,
      };
    },
  },
  run_crawler_feed: {
    name: "run_crawler_feed",
    label: "Run Crawler Feed Job",
    category: "research",
    description:
      "Trigger a background knowledge_crawl job for a watchlist feed and ingest discovered signals into SQLite.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      crawlerId: z.string().trim().min(1).max(120).optional(),
    }),
    formatPreview: (args) =>
      `Run SQLite knowledge_crawl job for crawler ${args.crawlerId || "(first active feed)"}.`,
    execute: async (args, ctx) => {
      const targetId = args.crawlerId || loadCrawlers().find((c) => c.active)?.id;
      if (!targetId) throw new Error("No active crawler feeds configured.");
      const res = await triggerCrawlerRunJob(targetId, ctx.userId);
      if (!res) throw new Error(`Crawler ${targetId} not found.`);
      return {
        summary: `Crawler "${res.crawler.name}" job ${res.job.id} finished (${res.job.status}, inserted ${res.crawler.lastInsertedCount} signals).`,
        output: res,
      };
    },
  },
};
