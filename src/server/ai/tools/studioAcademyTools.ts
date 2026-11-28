import { z } from "zod";
import { UNIFIED_FEATURE_REGISTRY } from "../../../shared/registry";
import { autoJumpCutRequestSchema } from "../../../shared/schemas";
import { assembleLivingPitchDeck } from "../../modules/academy/pitchDeckService";
import { extractClipFilmstrip } from "../../render/frameStripService";
import { runAutoJumpCut } from "../../render/jumpCutRenderer";
import type { ToolDefinition } from "./types";

export const STUDIO_ACADEMY_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  run_auto_jumpcut: {
    name: "run_auto_jumpcut",
    label: "Run FFmpeg Psychoacoustic Auto Jump-Cut",
    category: "studio",
    description:
      "Execute real local FFmpeg jump-cuts removing >0.4s dead air while preserving ~0.18s natural breath pads, 15ms audio micro-fades, and optional alternating 1.04x zoom.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: autoJumpCutRequestSchema.extend({
      clipId: z.string().trim().min(1),
    }),
    formatPreview: (args) =>
      `Execute FFmpeg Auto Jump-Cut on clip ${args.clipId} (minSilence=${args.minSilenceSec}s, breath=${args.breathPadSec}s).`,
    execute: async (args, ctx) => {
      const res = await runAutoJumpCut(args.clipId, args, ctx.actor, ctx.userId);
      return {
        summary: `Auto Jump-Cut rendered (${res.beforeDurationSec}s -> ${res.afterDurationSec}s, trimmed ${res.secondsTrimmed}s, ${res.cutsApplied} cuts) -> ${res.assetId}.`,
        output: res,
      };
    },
  },
  extract_clip_filmstrip: {
    name: "extract_clip_filmstrip",
    label: "Extract 4-Frame PNG Filmstrip",
    category: "studio",
    description:
      "Extract 4 real PNG preview frames (0.0s, 0.5s, 60%, 90%) from a clip video into data/media/frames for visual Scroll-Stop inspection.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      clipId: z.string().trim().min(1),
      assetId: z.string().trim().min(1).optional(),
    }),
    formatPreview: (args) => `Extract 4-frame PNG filmstrip for clip ${args.clipId}.`,
    execute: async (args, ctx) => {
      const res = await extractClipFilmstrip(
        args.clipId,
        { assetId: args.assetId },
        ctx.actor,
        ctx.userId
      );
      return {
        summary: `Extracted ${res.frames.length} PNG filmstrip frames for clip ${args.clipId}.`,
        output: res,
      };
    },
  },
  get_feature_guide_and_pitch_summary: {
    name: "get_feature_guide_and_pitch_summary",
    label: "Lookup Feature Guide & Living Pitch Summary",
    category: "system",
    description:
      "Search the Unified Feature Registry for step-by-step interactive guides, money-making use cases, and live Living Pitch Deck telemetry.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      query: z.string().trim().max(120).optional().default(""),
    }),
    formatPreview: (args) =>
      `Lookup ClipStudio feature guides & Living Pitch Deck (${args.query || "overview"}).`,
    execute: async (args) => {
      const q = String(args.query || "").trim().toLowerCase();
      const matches = q
        ? UNIFIED_FEATURE_REGISTRY.filter(
            (f) =>
              f.id.toLowerCase().includes(q) ||
              f.title.toLowerCase().includes(q) ||
              f.summary.toLowerCase().includes(q)
          ).slice(0, 6)
        : UNIFIED_FEATURE_REGISTRY.slice(0, 6);
      const deck = assembleLivingPitchDeck();
      return {
        summary: `Found ${matches.length} feature guide(s) · Pitch Deck has ${deck.slides.length} live slides (${deck.liveFeaturesCount} live features, ${deck.provenWinnersCount} SelfMem winners).`,
        output: {
          matches,
          pitchSummary: {
            liveFeaturesCount: deck.liveFeaturesCount,
            plannedFeaturesCount: deck.plannedFeaturesCount,
            liveToolsCount: deck.liveToolsCount,
            provenWinnersCount: deck.provenWinnersCount,
            slideCount: deck.slides.length,
          },
        },
      };
    },
  },
};
