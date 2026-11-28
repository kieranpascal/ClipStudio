import { z } from "zod";
import {
  atomizeClipOmnibusSchema,
  generateBriefingSchema,
  runOmnibusIngestSchema,
  scanPolicyRadarSchema,
} from "../../../shared/schemas";
import type { ConvergenceBadge } from "../../../shared/types";
import { atomizeClipOmnibus } from "../../modules/distribution/atomizerService";
import { dispatchToDistributionProvider } from "../../modules/distribution/providerBridgeService";
import { generateIntelligenceBriefing } from "../../modules/learning/briefingDigestService";
import {
  applyPolicyPatchToGuard,
  scanPolicyRadar,
} from "../../modules/learning/policyRadarService";
import { diagnoseSkillGaps } from "../../modules/learning/skillGapService";
import { runOmnibusIngestCycle } from "../../modules/omnibus/connectorsService";
import { listNarrativeClusters } from "../../modules/omnibus/convergenceService";
import type { ToolDefinition } from "./types";

export const OMNIBUS_LEARNING_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  atomize_clip_omnibus: {
    name: "atomize_clip_omnibus",
    label: "5-Modality Clip & Blueprint Atomizer",
    category: "studio",
    description:
      "Atomize a Clip or Long-Form Blueprint into 12 short-video cuts, 6 visual carousels, 5 community broadcasts, SEO blog + Quora/GBP briefs, and Podcast RSS metadata.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: atomizeClipOmnibusSchema.extend({
      clipId: z.string().trim().min(1).max(120),
    }),
    formatPreview: (args) =>
      `Atomize clip/blueprint "${args.clipId}" across all 5 content modalities (${args.jurisdiction || "UK"} disclosure).`,
    execute: async (args, ctx) => {
      const pack = atomizeClipOmnibus(
        args.clipId,
        { goSlug: args.goSlug, lpSlug: args.lpSlug, jurisdiction: args.jurisdiction },
        ctx.actor,
        ctx.userId
      );
      return {
        summary: `Atomized "${pack.sourceTitle}" into ${pack.modalities.shortFormVideo.length} video packs, ${pack.modalities.carouselsAndDecks.length} carousel decks, ${pack.modalities.communityBroadcasts.length} community broadcasts, SEO article & Podcast RSS.`,
        output: pack,
      };
    },
  },
  dispatch_to_provider: {
    name: "dispatch_to_provider",
    label: "Dispatch via 30+ Platform Provider Bridge",
    category: "studio",
    description:
      "Dispatch content to a configured Postiz, Upload-Post, Buffer, Post-Bridge, Ayrshare, Bluesky, Mastodon, Telegram, Discord, WordPress, or Beehiiv bridge (AUTO dry-run, ASK live).",
    gatePolicy: "AUTO",
    resolveGatePolicy: (args: { dryRun?: boolean }) => (args.dryRun === false ? "ASK" : "AUTO"),
    estCostUsd: 0,
    inputSchema: z.object({
      providerId: z.string().trim().min(1).max(120),
      clipId: z.string().trim().min(1).max(120).optional(),
      title: z.string().trim().min(1).max(200).optional(),
      caption: z.string().trim().min(1).max(2000).optional(),
      targetChannels: z.array(z.string().trim().min(1).max(80)).max(35).optional(),
      linkUrl: z.string().trim().min(1).max(500).optional(),
      dryRun: z.boolean().optional().default(true),
    }),
    formatPreview: (args) =>
      `${args.dryRun === false ? "LIVE" : "Dry-run"} dispatch via provider ${args.providerId}.`,
    execute: async (args, ctx) => {
      const out = await dispatchToDistributionProvider(
        args.providerId,
        {
          ...args,
          approvedGateId: ctx.approvedGateId,
          gatePreVerified: Boolean(ctx.approvedGateId),
        },
        ctx.actor,
        ctx.userId
      );
      return {
        summary: `Provider dispatch [${out.status}] via ${out.providerType} (${out.targetChannels.length} channel(s)).`,
        output: out,
      };
    },
  },
  run_omnibus_ingest: {
    name: "run_omnibus_ingest",
    label: "Run Multi-Source Omnibus Ingest Cycle",
    category: "research",
    description:
      "Ingest from zero-key starter connectors (YouTube Atom, HN, Product Hunt, GitHub Releases, Bluesky, ArXiv) and cluster cross-platform narratives.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: runOmnibusIngestSchema,
    formatPreview: (args) =>
      `Run Omnibus multi-source ingest cycle (dryRun=${args.dryRun !== false}).`,
    execute: async (args, ctx) => {
      const report = await runOmnibusIngestCycle(args, ctx.actor, ctx.userId);
      return {
        summary: `Ingested ${report.itemsIngested} items from ${report.sourcesProcessed} source(s); ${report.clustersUpdated} cluster(s) updated (${report.breakoutCount} breakout).`,
        output: report,
      };
    },
  },
  get_convergence_clusters: {
    name: "get_convergence_clusters",
    label: "Get Cross-Platform Narrative Convergence Clusters",
    category: "research",
    description:
      "List cross-platform narrative clusters tagged single_source, emerging_2x, or breakout_convergence.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      badge: z.enum(["single_source", "emerging_2x", "breakout_convergence"]).optional(),
      limit: z.number().int().min(1).max(50).optional().default(20),
    }),
    formatPreview: (args) =>
      `Fetch narrative convergence clusters (badge=${args.badge || "all"}).`,
    execute: async (args) => {
      const clusters = listNarrativeClusters({
        badge: args.badge as ConvergenceBadge | undefined,
        limit: args.limit,
      });
      return {
        summary: `Found ${clusters.length} narrative cluster(s) (${clusters.filter((c) => c.convergenceBadge === "breakout_convergence").length} breakout).`,
        output: { clusters },
      };
    },
  },
  scan_policy_radar: {
    name: "scan_policy_radar",
    label: "Scan Platform Policy Radar & Propose Guard Patch",
    category: "system",
    description:
      "Scan YouTube/TikTok/IG/ASA/FTC/EU AI Act changelogs (AUTO), or apply a proposed Compliance Guard patch (ASK-gated).",
    gatePolicy: "AUTO",
    resolveGatePolicy: (args: { applyAlertId?: string }) => (args.applyAlertId ? "ASK" : "AUTO"),
    estCostUsd: 0,
    inputSchema: scanPolicyRadarSchema,
    formatPreview: (args) =>
      args.applyAlertId
        ? `Apply live Compliance Pre-Flight Guard patch from Policy Radar alert ${args.applyAlertId}.`
        : "Scan platform algorithm & disclosure Policy Radar sources.",
    execute: async (args, ctx) => {
      if (args.applyAlertId) {
        const res = applyPolicyPatchToGuard(
          args.applyAlertId,
          { approvedGateId: ctx.approvedGateId, gatePreVerified: Boolean(ctx.approvedGateId) },
          ctx.actor,
          ctx.userId
        );
        return {
          summary: `Policy patch for ${args.applyAlertId}: ${res.status}.`,
          output: res,
        };
      }
      const res = await scanPolicyRadar(
        { dryRun: args.dryRun, sourceUrl: args.sourceUrl },
        ctx.actor,
        ctx.userId
      );
      return {
        summary: `Policy Radar scanned ${res.scannedCount} sources (${res.newlyDetectedCount} new alert(s)).`,
        output: res,
      };
    },
  },
  generate_intelligence_briefing: {
    name: "generate_intelligence_briefing",
    label: "Generate Daily/Weekly Intelligence Briefing",
    category: "system",
    description:
      "Compile Policy Radar shifts, Breakout Convergence trends, SaaS Launch Radar, and SelfMem wins into Markdown + optional $0 Audio WAV.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: generateBriefingSchema,
    formatPreview: (args) =>
      `Generate ${args.cadence || "daily"} Markdown + audio intelligence briefing.`,
    execute: async (args, ctx) => {
      const briefing = generateIntelligenceBriefing(args, ctx.actor, ctx.userId);
      return {
        summary: `Generated "${briefing.title}" exported to ${briefing.exportPath}.`,
        output: { briefing },
      };
    },
  },
  diagnose_skill_gaps: {
    name: "diagnose_skill_gaps",
    label: "Diagnose Funnel Skill Gaps & Prescribe Guide",
    category: "system",
    description:
      "Analyze real SQLite funnel telemetry (Hook -> Persona -> /go -> /lp -> Email -> Revenue) to pinpoint the #1 bottleneck and prescribe a Training Center guide & SelfMem hypothesis.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({}),
    formatPreview: () => "Diagnose #1 live SQLite funnel bottleneck via Skill-Gap Coach.",
    execute: async () => {
      const diagnosis = diagnoseSkillGaps();
      return {
        summary: `Top Bottleneck: ${diagnosis.bottleneckTitle}. Recommended Guide: ${diagnosis.recommendedGuides[0]?.title || "Training Center"}.`,
        output: diagnosis,
      };
    },
  },
};
