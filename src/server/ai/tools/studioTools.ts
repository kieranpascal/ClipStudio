import { desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "../../db/client";
import { clips } from "../../db/schema";
import { graduateShortToLongForm } from "../../modules/longform/service";
import { generateCarouselDeck } from "../../modules/studio/carouselService";
import { forkClipVariant } from "../../modules/studio/batchForkService";
import { gradeClipHook } from "../../modules/studio/clipScoringService";
import {
  generateTrialReelHooks,
  runCompliancePreflight,
} from "../../modules/studio/studioAiService";
import { enqueueVideoRenderJob } from "../../modules/studio/studioService";
import type { ToolDefinition } from "./types";

function resolveTargetClipId(explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim();
  const latest = db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(1).get();
  if (!latest) throw new Error("No clips exist in SQLite yet.");
  return latest.id;
}

export const STUDIO_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  grade_clip_hook: {
    name: "grade_clip_hook",
    label: "Grade Clip Hook & Retention",
    category: "studio",
    description: "Score a clip's 0-3s hook, story arc, pacing, and 3-pillar Clip Health in SQLite.",
    gatePolicy: "AUTO",
    estCostUsd: 0.002,
    inputSchema: z.object({
      clipId: z.string().trim().min(1).optional(),
    }),
    formatPreview: (args) =>
      `Grade 0-3s hook & retention curve for clip ${args.clipId || "(latest clip)"}.`,
    execute: async (args, ctx) => {
      const clipId = resolveTargetClipId(args.clipId);
      const res = await gradeClipHook(clipId, ctx.actor, ctx.userId);
      return {
        summary: `Graded clip ${clipId} hook at ${res.overallScore}/100 (Health ${res.clipHealth.overallScore}/100, ${res.clipHealth.grade}).`,
        output: res,
      };
    },
  },
  generate_trial_reel_hooks: {
    name: "generate_trial_reel_hooks",
    label: "Generate IG Trial Reel 3-Hooks",
    category: "studio",
    description: "Generate 3 visually and audio-distinct Instagram Trial Reel opening variants.",
    gatePolicy: "AUTO",
    estCostUsd: 0.002,
    inputSchema: z.object({
      clipId: z.string().trim().min(1).optional(),
    }),
    formatPreview: (args) =>
      `Generate 3 visually/audio-distinct Trial Reel variants for clip ${args.clipId || "(latest clip)"}.`,
    execute: async (args, ctx) => {
      const clipId = resolveTargetClipId(args.clipId);
      const res = await generateTrialReelHooks(clipId, ctx.actor, ctx.userId);
      return {
        summary: `Generated ${res.variants.length} visually/audio-distinct Trial Reel hooks (${res.trialReelGroupId}) on clip ${clipId}.`,
        output: res,
      };
    },
  },
  generate_carousel_slides: {
    name: "generate_carousel_slides",
    label: "Generate 4:5 Carousel Slides",
    category: "studio",
    description: "Generate and persist a 5-10 slide 1080x1350 (4:5) TikTok/IG photo carousel.",
    gatePolicy: "AUTO",
    estCostUsd: 0.002,
    inputSchema: z.object({
      topic: z.string().trim().min(2).max(240),
      niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
      preset: z.enum(["tweet", "imessage", "notebook", "data_card", "checklist"]).optional().default("data_card"),
      slideCount: z.number().int().min(5).max(10).optional().default(6),
    }),
    formatPreview: (args) =>
      `Generate ${args.slideCount ?? 6}-slide 4:5 "${args.preset ?? "data_card"}" carousel for "${args.topic}".`,
    execute: async (args, ctx) => {
      const res = await generateCarouselDeck(args, ctx.actor, ctx.userId);
      return {
        summary: `Generated ${res.slides.length}-slide 4:5 carousel ${res.clip.id} ("${res.clip.title}").`,
        output: res,
      };
    },
  },
  run_compliance_preflight: {
    name: "run_compliance_preflight",
    label: "Run Compliance Pre-Flight Guard",
    category: "studio",
    description: "Audit duration split (25-58s vs 65-90s), >60s YT Content ID risk, visual originality, and UK ASA/FTC #ad disclosure.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      clipId: z.string().trim().min(1).optional(),
      targetPlatform: z.string().trim().max(60).optional(),
      durationTargetMode: z.enum(["shorts_rapid_25_58", "tiktok_rewards_65_90"]).optional(),
      audioRoyaltyFreeVerified: z.boolean().optional(),
    }),
    formatPreview: (args) =>
      `Run pre-publish compliance guard on clip ${args.clipId || "(latest clip)"}.`,
    execute: async (args, ctx) => {
      const clipId = resolveTargetClipId(args.clipId);
      const res = runCompliancePreflight(clipId, args, ctx.actor, ctx.userId);
      return {
        summary: `Compliance score ${res.compliance.score}/100 (passed=${res.compliance.passed}, disclosure=${res.compliance.disclosurePresent}, YT>60sRisk=${res.compliance.ytOver60sContentIdRisk}).`,
        output: res,
      };
    },
  },
  queue_ffmpeg_render: {
    name: "queue_ffmpeg_render",
    label: "Queue FFmpeg Video Render",
    category: "studio",
    description: "Queue a full-length local FFmpeg MP4 render (AUTO local / ASK if cloudPaid=true).",
    gatePolicy: "AUTO",
    resolveGatePolicy: (args) => (args.cloudPaid ? "ASK" : "AUTO"),
    estCostUsd: 0,
    inputSchema: z.object({
      clipId: z.string().trim().min(1).optional(),
      aspectRatio: z.enum(["9:16", "16:9"]).optional().default("9:16"),
      durationSec: z.number().min(3).max(1800).optional(),
      cloudPaid: z.boolean().optional().default(false),
    }),
    formatPreview: (args) =>
      `Queue ${args.cloudPaid ? "paid cloud" : "local FFmpeg"} ${args.aspectRatio ?? "9:16"} MP4 render for clip ${args.clipId || "(latest clip)"}.`,
    execute: async (args, ctx) => {
      const clipId = resolveTargetClipId(args.clipId);
      const job = enqueueVideoRenderJob(
        clipId,
        {
          aspectRatio: args.aspectRatio ?? "9:16",
          ...(args.durationSec ? { durationSec: args.durationSec } : {}),
        },
        ctx.userId
      );
      return {
        summary: `Queued local FFmpeg render job ${job.id} (${args.aspectRatio ?? "9:16"}) for clip ${clipId}.`,
        output: { job },
      };
    },
  },
  graduate_to_long_form: {
    name: "graduate_to_long_form",
    label: "Graduate Short to 10m+ Long-Form",
    category: "studio",
    description: "Expand a winning Short into a full 10m+ YouTube Long-Form blueprint with chapters, script, shot list, and affiliate funnel.",
    gatePolicy: "AUTO",
    estCostUsd: 0.002,
    inputSchema: z.object({
      clipId: z.string().trim().min(1).optional(),
      targetDurationMin: z.number().int().min(10).max(45).optional().default(12),
    }),
    formatPreview: (args) =>
      `Graduate clip ${args.clipId || "(latest clip)"} into a ${args.targetDurationMin ?? 12}m+ Long-Form blueprint.`,
    execute: async (args, ctx) => {
      const clipId = resolveTargetClipId(args.clipId);
      const res = await graduateShortToLongForm(
        { clipId, targetDurationMin: args.targetDurationMin ?? 12 },
        ctx.actor,
        ctx.userId
      );
      return {
        summary: `Graduated clip ${clipId} into ${res.blueprint.targetDurationMin}m Long-Form blueprint ${res.blueprint.id} (${res.blueprint.chapters?.length ?? 0} chapters).`,
        output: res,
      };
    },
  },
  fork_clip_variant: {
    name: "fork_clip_variant",
    label: "Fork Clip Variant & Register A/B",
    category: "studio",
    description: "Clone an existing clip into a linked variant and optionally register a video_hook_ab experiment.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      clipId: z.string().trim().min(1).optional(),
      variantLabel: z.string().trim().min(1).max(80).optional(),
      hookBannerText: z.string().trim().min(1).max(120).optional(),
      createExperiment: z.boolean().optional().default(true),
    }),
    formatPreview: (args) =>
      `Fork variant "${args.variantLabel || "Variant B"}" from clip ${args.clipId || "(latest clip)"}${args.createExperiment !== false ? " and register Hook A/B test" : ""}.`,
    execute: async (args, ctx) => {
      const clipId = resolveTargetClipId(args.clipId);
      const res = forkClipVariant(clipId, args, ctx.actor, ctx.userId);
      return {
        summary: `Forked clip ${res.forkedClip.id} (${res.forkedClip.variantLabel}) from ${clipId}${res.experiment ? ` + linked experiment ${res.experiment.id}` : ""}.`,
        output: res,
      };
    },
  },
};
