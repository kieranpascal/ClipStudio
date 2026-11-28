import { z } from "zod";
import {
  channelSentinelCheckSchema,
  createWaveCascadeSchema,
  pocketCeoCommandSchema,
  sponsorBuyoutCalculatorSchema,
} from "../../../shared/schemas";
import { runChannelSentinelCheck } from "../../modules/distribution/channelSentinelService";
import { generateGoldenHourKit } from "../../modules/distribution/goldenHourService";
import {
  createWaveCascade,
  evaluateAndAdvanceWaveCascade,
} from "../../modules/distribution/waveCascadeService";
import { getContextualBanditSlicesReport } from "../../modules/experiments/contextualBanditService";
import { evaluateOfferLadder } from "../../modules/funnels/offerLadderService";
import { calculateSponsorBuyout } from "../../modules/sponsors/buyoutCalcService";
import type { ToolDefinition } from "./types";

export const APEX_QUANT_FLEET_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  evaluate_offer_ladder: {
    name: "evaluate_offer_ladder",
    label: "Evaluate Offer Ladder Day-4 Pivot",
    category: "monetization",
    description:
      "Scan active subscribers in a linked sequence who have not clicked the primary offer and queue a Day-4 downsell pivot drip (ASK-gated if liveSend=true).",
    gatePolicy: "AUTO",
    resolveGatePolicy: (args: { liveSend?: boolean }) => (args.liveSend ? "ASK" : "AUTO"),
    estCostUsd: 0,
    inputSchema: z.object({
      ladderId: z.string().trim().min(1).max(120),
      simulateDaysElapsed: z.number().min(0).max(90).optional(),
      liveSend: z.boolean().optional().default(false),
    }),
    formatPreview: (args) =>
      `Evaluate Offer Ladder ${args.ladderId} for non-clickers (liveSend=${Boolean(args.liveSend)}).`,
    execute: async (args, ctx) => {
      const res = await evaluateOfferLadder(
        args.ladderId,
        {
          simulateDaysElapsed: args.simulateDaysElapsed,
          liveSend: args.liveSend,
          approvedGateId: ctx.approvedGateId,
        },
        ctx.actor,
        ctx.userId
      );
      return {
        summary:
          res.status === "awaiting_approval"
            ? `ASK gate ${res.approvalGate?.id} created for live Offer Ladder pivot.`
            : `Scanned ${res.scannedSubscribersCount} subscriber(s), queued ${res.queuedPivotDeliveriesCount} downsell pivot(s) via ${res.transportUsed}.`,
        output: res,
      };
    },
  },
  calculate_sponsor_buyout: {
    name: "calculate_sponsor_buyout",
    label: "Calculate Sponsor Counter-Offer & Buyout",
    category: "monetization",
    description:
      "Compute Walk-Away Floor, Recommended Counter-Offer, Anchor Ask, Effective CPM, and Brand-Voice negotiation script.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: sponsorBuyoutCalculatorSchema,
    formatPreview: (args) =>
      `Calculate sponsor buyout & counter-offer for ${args.brandName || "brand partner"} (${args.organicReachBaseline} reach).`,
    execute: async (args, ctx) => {
      const res = calculateSponsorBuyout(args, ctx.actor, ctx.userId);
      return {
        summary: `Floor $${res.walkAwayFloorUsd} · Recommended $${res.recommendedCounterUsd} · Anchor $${res.anchorAskUsd} ($${res.effectiveCpmUsd} CPM).`,
        output: res,
      };
    },
  },
  get_contextual_bandit_slices: {
    name: "get_contextual_bandit_slices",
    label: "Get Contextual Bandit Segment Slices",
    category: "experiments",
    description:
      "Inspect hierarchical Thompson Sampling slices across platform:geo:device segments and fallback states.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      experimentId: z.string().trim().min(1).max(120),
    }),
    formatPreview: (args) =>
      `Inspect contextual bandit slices for experiment ${args.experimentId}.`,
    execute: async (args) => {
      const report = getContextualBanditSlicesReport(args.experimentId);
      if (!report) throw new Error("EXPERIMENT_NOT_FOUND");
      return {
        summary: `${report.segments.length} contextual segment(s) across ${report.totalSlices} slice rows (threshold ${report.sliceThresholdExposures}).`,
        output: report,
      };
    },
  },
  create_wave_cascade: {
    name: "create_wave_cascade",
    label: "Create or Dispatch Staggered Wave Cascade",
    category: "studio",
    description:
      "Orchestrate a 4-wave Trial Reel -> TikTok -> Shorts -> X/LinkedIn cascade with Heatmap auto-slotting and Uniqueness Mutator (ASK-gated on live publish/dispatch).",
    gatePolicy: "AUTO",
    resolveGatePolicy: (args: { livePublish?: boolean; liveDispatch?: boolean }) =>
      args.livePublish || args.liveDispatch ? "ASK" : "AUTO",
    estCostUsd: 0,
    inputSchema: createWaveCascadeSchema.extend({
      cascadeId: z.string().trim().min(1).max(120).optional(),
      liveDispatch: z.boolean().optional(),
    }),
    formatPreview: (args) =>
      args.cascadeId
        ? `Dispatch Wave Cascade ${args.cascadeId} LIVE.`
        : `Create Staggered Wave Cascade for clip ${args.clipId} (live=${Boolean(args.livePublish)}).`,
    execute: async (args, ctx) => {
      const res = args.cascadeId
        ? evaluateAndAdvanceWaveCascade(
            args.cascadeId,
            {
              liveDispatch: Boolean(args.liveDispatch),
              approvedGateId: ctx.approvedGateId,
              gatePreVerified: Boolean(ctx.approvedGateId),
            },
            ctx.actor,
            ctx.userId
          )
        : createWaveCascade(
            {
              ...args,
              approvedGateId: ctx.approvedGateId,
              gatePreVerified: Boolean(ctx.approvedGateId),
            },
            ctx.actor,
            ctx.userId
          );
      return {
        summary: `Wave Cascade ${res.cascade.id} -> status=${res.status} (${res.cascade.waves.length} waves).`,
        output: res,
      };
    },
  },
  generate_golden_hour_kit: {
    name: "generate_golden_hour_kit",
    label: "Generate Golden Hour Launch Kit",
    category: "studio",
    description:
      "Generate first-60-minute pinned CTA comment, 3 curiosity/debate seeded comments, DM keyword checklist, and 15/30/60m milestones.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      clipId: z.string().trim().min(1).max(120),
    }),
    formatPreview: (args) => `Generate Golden Hour Launch Kit for clip ${args.clipId}.`,
    execute: async (args, ctx) => {
      const kit = generateGoldenHourKit(args.clipId, ctx.actor, ctx.userId);
      return {
        summary: `Golden Hour Kit ready for "${kit.clipTitle}" (${kit.dmKeywordChecklist.length} DM trigger(s)).`,
        output: kit,
      };
    },
  },
  check_channel_sentinel: {
    name: "check_channel_sentinel",
    label: "Check Fleet Account Health & Shadowban Sentinel",
    category: "studio",
    description:
      "Evaluate fleet channels against rolling view baselines, flag >=55% drops as throttled_sentinel, and emit recovery steps.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: channelSentinelCheckSchema,
    formatPreview: (args) =>
      `Run Account Health Sentinel check (${args.channelId || "all fleet channels"}).`,
    execute: async (args, ctx) => {
      const report = runChannelSentinelCheck(args, ctx.actor, ctx.userId);
      return {
        summary: `Sentinel checked ${report.snapshots.length} channel(s): ${report.summary.throttledCount} throttled, ${report.summary.watchCount} watch, ${report.summary.healthyCount} healthy.`,
        output: report,
      };
    },
  },
  run_pocket_ceo_command: {
    name: "run_pocket_ceo_command",
    label: "Run Conversational Pocket CEO Command",
    category: "system",
    description:
      "Execute natural-language executive ops via Remote Ops Tool Registry while enforcing ASK gates and 1-tap approve tokens.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: pocketCeoCommandSchema,
    formatPreview: (args) => `Execute Pocket CEO instruction: "${args.instruction}".`,
    execute: async (args, ctx) => {
      const { runPocketCeoCommand } = await import("../../modules/system/pocketCeoService");
      const res = await runPocketCeoCommand(args, ctx.userId);
      return { summary: res.summary, output: res };
    },
  },
};
