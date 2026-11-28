import { z } from "zod";
import {
  generateMotionCardSchema,
  redTeamPreMortemSchema,
  rivalXrayRequestSchema,
} from "../../../shared/schemas";
import { computeCausalRuleCredit } from "../../modules/brain/causalCreditService";
import { runRedTeamPreMortem } from "../../modules/brain/redTeamService";
import { runRivalMonetizationXray } from "../../modules/research/rivalXrayService";
import { getMorningCeoBriefing } from "../../modules/revenue/briefingService";
import { synthesizeMotionCard } from "../../render/motionCardSynth";
import { runPsychoacousticScan } from "../../render/psychoacousticScanner";
import type { ToolDefinition } from "./types";

export const APEX_INTEL_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  run_morning_briefing: {
    name: "run_morning_briefing",
    label: "Run 60-Second CEO Briefing",
    category: "monetization",
    description:
      "Synthesize real SQLite pending ASK approvals, Watchdog alerts, top 3 EV Matrix plays, daemon status, and $/hr Portfolio Capital Allocation.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({}),
    formatPreview: () => "Generate 60-second Morning CEO Briefing & Portfolio Capital Allocation.",
    execute: async () => {
      const briefing = getMorningCeoBriefing();
      return { summary: briefing.headline, output: briefing };
    },
  },
  run_rival_monetization_xray: {
    name: "run_rival_monetization_xray",
    label: "Run Rival Monetization X-Ray",
    category: "research",
    description:
      "Extract how a competitor monetizes (SaaS affiliate links, Amazon/TikTok Shop tags, Comment-to-DM keywords, sponsors, lead magnets) and save profile.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: rivalXrayRequestSchema,
    formatPreview: (args) =>
      `X-Ray competitor monetization for ${args.competitorHandle} (${args.platform}).`,
    execute: async (args, ctx) => {
      const res = await runRivalMonetizationXray(args, ctx.actor, ctx.userId);
      return {
        summary: `X-Rayed ${res.profile.competitorHandle}: ${res.profile.monetizationChannels.join(", ")} (${res.profile.detectedDmKeywords.length} DM keywords).`,
        output: res,
      };
    },
  },
  compute_causal_credit: {
    name: "compute_causal_credit",
    label: "Compute Causal Rule Credit (Shapley)",
    category: "research",
    description:
      "Isolate true independent profit drivers from noisy correlations across SelfMem playbook rule domains.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({}),
    formatPreview: () => "Compute Shapley marginal lift across SelfMem Playbook domains.",
    execute: async () => {
      const report = computeCausalRuleCredit();
      return {
        summary: `Evaluated ${report.rulesEvaluated} rules across ${report.clipsAnalyzed} clips (${report.topDrivers.length} true drivers).`,
        output: report,
      };
    },
  },
  run_red_team_premortem: {
    name: "run_red_team_premortem",
    label: "Run Adversarial Red-Team Pre-Mortem",
    category: "experiments",
    description:
      "Critique a missionId, clipId, or draft brief from a hostile skeptic perspective to surface retention, monetization, decay, and compliance hazards.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: redTeamPreMortemSchema,
    formatPreview: (args) =>
      `Run adversarial Red-Team Pre-Mortem (${args.missionId || args.clipId || "draft brief"}).`,
    execute: async (args, ctx) => {
      const preMortem = await runRedTeamPreMortem(args, ctx.actor, ctx.userId);
      return {
        summary: `Red-Team risk ${preMortem.overallRiskScore}/100 (${preMortem.survivalVerdict}) · ${preMortem.failureModes.length} failure modes ranked.`,
        output: { preMortem },
      };
    },
  },
  run_psychoacoustic_scan: {
    name: "run_psychoacoustic_scan",
    label: "Run FFmpeg Psychoacoustic & First-Frame Audit",
    category: "studio",
    description:
      "Scan clip audio/video with local FFmpeg silencedetect, astats, scene-change select, and signalstats first-frame contrast audit.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      clipId: z.string().trim().min(1),
      assetId: z.string().trim().min(1).optional(),
    }),
    formatPreview: (args) =>
      `Run FFmpeg Psychoacoustic & First-Frame Audit on clip ${args.clipId}.`,
    execute: async (args, ctx) => {
      const res = await runPsychoacousticScan(
        args.clipId,
        { assetId: args.assetId },
        ctx.actor,
        ctx.userId
      );
      return {
        summary: `Pacing ${res.scan.pacingScore}/100 · First-Frame ${res.firstFrameAudit.contrastScore}/100 (${res.firstFrameAudit.legibilityVerdict}) · ${res.scan.deadZoneCutList.length} dead-zone cut(s).`,
        output: res,
      };
    },
  },
  synthesize_motion_card: {
    name: "synthesize_motion_card",
    label: "Synthesize $0 Procedural Motion Card MP4",
    category: "studio",
    description:
      "Generate a 1080x1920 procedural motion-graphic prop MP4 (payout_receipt, stat_counter, imessage_bubble, vs_comparison) at $0 cloud cost.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: generateMotionCardSchema,
    formatPreview: (args) =>
      `Synthesize $0 1080x1920 "${args.template}" Motion Card MP4 ("${args.headline}").`,
    execute: async (args, ctx) => {
      const res = await synthesizeMotionCard(args, ctx.actor, ctx.userId);
      return {
        summary: `Synthesized ${res.width}x${res.height} ${res.template} MP4 (${res.durationSec}s, $0) -> ${res.asset.id}.`,
        output: res,
      };
    },
  },
};
