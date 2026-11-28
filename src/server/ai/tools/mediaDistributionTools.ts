import { desc } from "drizzle-orm";
import { z } from "zod";
import { distributionPlatformSchema } from "../../../shared/schemas";
import { db } from "../../db/client";
import { clips } from "../../db/schema";
import { runAiLabImage, runAiLabMusic, runAiLabVideo } from "../../modules/ai-lab/service";
import { discoverPublicAssets } from "../../modules/assets/service";
import { expandTo12Platforms } from "../../modules/distribution/expansionService";
import { scheduleClipInQueue } from "../../modules/distribution/queueService";
import { dryRunSyndicationRule, listSyndicationRules } from "../../modules/distribution/syndicationService";
import type { ToolDefinition } from "./types";

function resolveClipId(explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim();
  const latest = db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(1).get();
  if (!latest) throw new Error("No clips found in SQLite.");
  return latest.id;
}

export const MEDIA_DISTRIBUTION_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  search_media_assets: {
    name: "search_media_assets",
    label: "Search Public-Domain & Meme Vault",
    category: "studio",
    description: "Discover CC0 stock footage and meme reaction templates from the Media Vault.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      query: z.string().trim().min(1).max(260),
      niche: z.string().trim().min(1).max(60).optional().default("all"),
      filter: z.enum(["all", "stock-footage", "meme-template"]).optional().default("all"),
    }),
    formatPreview: (args) => `Search ${args.filter ?? "all"} media vault assets for "${args.query}".`,
    execute: async (args) => {
      const res = await discoverPublicAssets(args);
      return {
        summary: `Found ${res.assets.length} license-safe asset(s) for "${args.query}".`,
        output: res,
      };
    },
  },
  generate_ai_lab_media: {
    name: "generate_ai_lab_media",
    label: "Generate AI Lab Image/Video/Music",
    category: "studio",
    description: "Generate $0 local SVG/FFmpeg/WAV media (AUTO) or paid cloud media (ASK-gated).",
    gatePolicy: "AUTO",
    resolveGatePolicy: (args) => (args.cloudPaid ? "ASK" : "AUTO"),
    estCostUsd: 0,
    inputSchema: z.object({
      mediaType: z.enum(["image", "video", "music"]).default("image"),
      prompt: z.string().trim().min(3).max(600),
      cloudPaid: z.boolean().optional().default(false),
      clipId: z.string().trim().min(1).optional(),
    }),
    formatPreview: (args) =>
      `Generate ${args.cloudPaid ? "paid cloud" : "$0 local"} ${args.mediaType ?? "image"}: "${args.prompt.slice(0, 60)}".`,
    execute: async (args, ctx) => {
      if (args.mediaType === "video") {
        const res = await runAiLabVideo(
          {
            prompt: args.prompt,
            aspectRatio: "9:16",
            durationSec: 5,
            motionStyle: "ken-burns-in",
            cloudPaid: Boolean(args.cloudPaid),
            clipId: args.clipId,
            approvedGateId: ctx.approvedGateId,
          },
          ctx.actor,
          ctx.userId
        );
        return { summary: res.note, output: res };
      }
      if (args.mediaType === "music") {
        const res = await runAiLabMusic(
          {
            prompt: args.prompt,
            style: "tech-pulse",
            bpm: 122,
            durationSec: 8,
            cloudPaid: Boolean(args.cloudPaid),
            clipId: args.clipId,
            approvedGateId: ctx.approvedGateId,
          },
          ctx.actor,
          ctx.userId
        );
        return { summary: res.note, output: res };
      }
      const res = await runAiLabImage(
        {
          prompt: args.prompt,
          aspectRatio: "9:16",
          quality: "fast",
          cloudPaid: Boolean(args.cloudPaid),
          clipId: args.clipId,
          approvedGateId: ctx.approvedGateId,
        },
        ctx.actor,
        ctx.userId
      );
      return { summary: res.note, output: res };
    },
  },
  expand_12_platform_pack: {
    name: "expand_12_platform_pack",
    label: "Expand to 12 Platforms",
    category: "studio",
    description: "Generate tailored titles, hooks, captions, hashtags, disclosure, and CTA links for all 12 platforms.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      clipId: z.string().trim().min(1).optional(),
      title: z.string().trim().max(220).optional(),
      niche: z.string().trim().max(60).optional().default("tech-ai"),
      jurisdiction: z.enum(["UK", "US", "EU"]).optional().default("UK"),
    }),
    formatPreview: (args) => `Generate 12-platform metadata expansion pack (${args.jurisdiction ?? "UK"}).`,
    execute: async (args, ctx) => {
      const res = expandTo12Platforms(args, ctx.actor, ctx.userId);
      return {
        summary: `Generated tailored metadata packs for ${res.packs.length} platforms (${res.ctaLink}, ${res.disclosure}).`,
        output: res,
      };
    },
  },
  schedule_clip_publish: {
    name: "schedule_clip_publish",
    label: "Schedule Clip in Publish Queue",
    category: "studio",
    description: "Schedule a clip in the Publish Queue with mandatory Phase 5 Compliance Pre-Flight check. ASK-gated.",
    gatePolicy: "ASK",
    estCostUsd: 0,
    inputSchema: z.object({
      clipId: z.string().trim().min(1).optional(),
      scheduledFor: z.string().trim().min(1).optional(),
      targetPlatform: distributionPlatformSchema.optional().default("YouTube Shorts"),
    }),
    formatPreview: (args) =>
      `Schedule clip ${args.clipId || "(latest clip)"} for ${args.targetPlatform ?? "YouTube Shorts"}.`,
    execute: async (args, ctx) => {
      const clipId = resolveClipId(args.clipId);
      const scheduledFor = args.scheduledFor || new Date(Date.now() + 3600_000).toISOString();
      const res = scheduleClipInQueue(
        {
          clipId,
          scheduledFor,
          targetPlatform: args.targetPlatform ?? "YouTube Shorts",
        },
        ctx.actor,
        ctx.userId
      );
      return {
        summary: `Scheduled clip ${clipId} for ${scheduledFor} (Compliance ${res.compliance.score}/100).`,
        output: res,
      };
    },
  },
  run_syndication_dry_run: {
    name: "run_syndication_dry_run",
    label: "Run Flip-Direction Syndication Dry-Run",
    category: "studio",
    description: "Audit Trial-Reel-to-Outward syndication rules against clips & Compliance Pre-Flight Guard.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      ruleId: z.string().trim().min(1).optional(),
    }),
    formatPreview: (args) => `Dry-run flip-direction syndication rule ${args.ruleId || "(default rule)"}.`,
    execute: async (args) => {
      const ruleId = args.ruleId || listSyndicationRules()[0]?.id;
      if (!ruleId) throw new Error("No syndication rules configured.");
      const res = dryRunSyndicationRule(ruleId);
      return {
        summary: `Dry-run "${res.ruleName}": ${res.passCount} pass, ${res.warnCount} warn, ${res.failCount} fail.`,
        output: res,
      };
    },
  },
};
