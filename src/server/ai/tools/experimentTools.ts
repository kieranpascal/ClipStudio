import { z } from "zod";
import {
  analyticsQuerySchema,
  createExperimentSchema,
  promoteExperimentWinnerV2Schema,
  recordExperimentOutcomeSchema,
} from "../../../shared/schemas";
import {
  getConversionHeatmap,
  getSponsorHealthAndClipRoi,
} from "../../modules/experiments/analyticsHeatmapSponsor";
import {
  getAttributionSankey,
  getGrowthVelocityAndForecast,
} from "../../modules/experiments/analyticsSankeyVelocity";
import { rebalanceExperimentWeights } from "../../modules/experiments/routingService";
import { getReadyExperimentWinners } from "../../modules/experiments/readyWinnersService";
import {
  createExperiment,
  getExperimentById,
  promoteExperimentWinnerToSelfMem,
  recordExperimentOutcome,
} from "../../modules/experiments/service";
import type { ToolDefinition } from "./types";

export const EXPERIMENT_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  create_experiment: {
    name: "create_experiment",
    label: "Create Hybrid Split-Test / Bandit",
    category: "experiments",
    description:
      "Create a Classic A/B or Thompson Sampling Multi-Armed Bandit across Video Hooks, Trial Reels, Landing Pages (/lp), Cloaked Links (/go), or Email Subjects.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: createExperimentSchema,
    formatPreview: (args) =>
      `Create ${args.strategy || args.mode || "thompson_bandit"} experiment "${args.name}" (${args.scope || args.stage || "cloaked_link_bandit"}) with ${args.arms?.length || 2} arms.`,
    execute: async (args, ctx) => {
      const experiment = createExperiment(args, ctx.actor, ctx.userId);
      return {
        summary: `Created ${experiment.strategy} experiment "${experiment.name}" (${experiment.id}) with ${experiment.arms.length} arms.`,
        output: { experiment },
      };
    },
  },
  record_experiment_outcome: {
    name: "record_experiment_outcome",
    label: "Record Experiment Arm Outcome",
    category: "experiments",
    description:
      "Record exposures, conversions, and revenue on an experiment arm, updating Beta priors and Thompson Sampling weights.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: recordExperimentOutcomeSchema.extend({
      experimentId: z.string().trim().min(1).max(120),
    }),
    formatPreview: (args) =>
      `Record +${args.exposures ?? 0} exp / +${args.conversions ?? 0} conv ($${args.revenueUsd ?? 0}) on arm ${args.armId} in ${args.experimentId}.`,
    execute: async (args, ctx) => {
      const updated = recordExperimentOutcome(args.experimentId, args, ctx.actor, ctx.userId);
      if (!updated) throw new Error(`Experiment ${args.experimentId} not found.`);
      return {
        summary: `Recorded outcome on ${args.experimentId}; leading arm ${updated.leadingArmId} (${updated.confidencePct}% confidence).`,
        output: { experiment: updated },
      };
    },
  },
  rebalance_bandit_weights: {
    name: "rebalance_bandit_weights",
    label: "Rebalance Thompson Bandit Weights",
    category: "experiments",
    description:
      "Recompute Beta/Thompson Sampling allocationWeight and winProbabilityPct across all arms of an experiment.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      experimentId: z.string().trim().min(1).max(120),
    }),
    formatPreview: (args) =>
      `Recompute Thompson Sampling allocation weights for experiment ${args.experimentId}.`,
    execute: async (args) => {
      const updated = rebalanceExperimentWeights(args.experimentId);
      if (!updated) throw new Error(`Experiment ${args.experimentId} not found.`);
      return {
        summary: `Rebalanced ${updated.name}: ${updated.arms.map((a) => `${a.label}=${a.allocationWeight}%`).join(", ")}.`,
        output: { experiment: updated },
      };
    },
  },
  get_attribution_analytics: {
    name: "get_attribution_analytics",
    label: "Read Attribution & ROI Analytics",
    category: "experiments",
    description:
      "Read real SQLite Attribution Sankey, 30d MA Growth Velocity & 90d Forecast, 24x7 Conversion Heatmap, or Sponsor Health telemetry.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: analyticsQuerySchema.extend({
      view: z
        .enum(["sankey", "velocity", "heatmap", "sponsor_health", "all"])
        .optional()
        .default("all"),
    }),
    formatPreview: (args) =>
      `Read ${args.mode ?? "live"} ${args.view ?? "all"} attribution analytics over ${args.days ?? 30}d.`,
    execute: async (args) => {
      const mode = args.mode ?? "live";
      const days = args.days ?? 30;
      const view = args.view ?? "all";
      const sankey = view === "sankey" || view === "all" ? getAttributionSankey({ mode, days }) : undefined;
      const velocity = view === "velocity" || view === "all" ? getGrowthVelocityAndForecast({ mode, days }) : undefined;
      const heatmap =
        view === "heatmap" || view === "all"
          ? getConversionHeatmap({ mode, days, platform: args.platform })
          : undefined;
      const sponsorHealth =
        view === "sponsor_health" || view === "all" ? getSponsorHealthAndClipRoi() : undefined;

      const rev = sankey?.summary.totalRevenueUsd ?? velocity?.summary.windowRevenueUsd ?? 0;
      const conv = sankey?.summary.totalConversions ?? 0;
      return {
        summary: `Loaded ${mode} attribution analytics (${days}d): $${rev.toFixed(2)} real net revenue, ${conv} conversions.`,
        output: { mode, days, sankey, velocity, heatmap, sponsorHealth },
      };
    },
  },
  promote_experiment_winner: {
    name: "promote_experiment_winner",
    label: "Promote Experiment Winner to SelfMem",
    category: "experiments",
    description:
      "Lock an experiment's winning arm (100% routing), mark experiment completed, and persist a proven_winner rule into SelfMem playbook_rules. Always ASK-gated.",
    gatePolicy: "ASK",
    estCostUsd: 0,
    inputSchema: promoteExperimentWinnerV2Schema.extend({
      experimentId: z.string().trim().min(1).max(120).optional(),
    }),
    formatPreview: (args) =>
      `Lock winning arm & promote ${args.experimentId || "(latest experiment)"} into global SelfMem Playbook defaults.`,
    execute: async (args, ctx) => {
      const targetId = args.experimentId || getExperimentById(args.experimentId || "")?.id;
      if (!targetId) throw new Error("experimentId is required to promote a winner.");
      const promoted = promoteExperimentWinnerToSelfMem(targetId, args, ctx.actor, ctx.userId);
      if (!promoted) throw new Error(`Experiment ${targetId} not found.`);
      return {
        summary: `Promoted winner "${promoted.winnerArmId}" from ${targetId} into SelfMem rule ${promoted.ruleId}.`,
        output: promoted,
      };
    },
  },
  get_ready_experiment_winners: {
    name: "get_ready_experiment_winners",
    label: "Check Statistically Ready Winners",
    category: "experiments",
    description:
      "Find active A/B or Thompson Sampling experiments that cleared minSampleSize and >=90% confidence or win probability.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({}),
    formatPreview: () => "Scan active experiments for statistically ready winners (>=90% confidence & minSampleSize).",
    execute: async () => {
      const res = getReadyExperimentWinners();
      return {
        summary: `Found ${res.count} experiment(s) statistically ready to promote to SelfMem.`,
        output: res,
      };
    },
  },
};
