import { z } from "zod";
import {
  createDmTriggerSchema,
  evMatrixQuerySchema,
  generateLeadMagnetSchema,
  healObjectionsSchema,
  runDaemonNowSchema,
  runWatchdogSchema,
  runWizardSchema,
} from "../../../shared/schemas";
import { createDmTrigger } from "../../modules/revenue/dmTriggerService";
import { runMoneyDaemonCycle } from "../../modules/revenue/daemonService";
import { computeEvMatrix } from "../../modules/revenue/evMatrixService";
import { generateLeadMagnet } from "../../modules/revenue/leadMagnetService";
import { healCommentObjections } from "../../modules/revenue/objectionLoopService";
import { runPersonaPanel } from "../../modules/revenue/personaPanelService";
import { runRevenueWatchdog } from "../../modules/revenue/watchdogService";
import { runRevenueWizard } from "../../modules/revenue/wizardsService";
import type { ToolDefinition } from "./types";

export const REVENUE_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  compute_ev_matrix: {
    name: "compute_ev_matrix",
    label: "Compute Money-Backward EV Matrix",
    category: "monetization",
    description:
      "Cross-score active research signals against affiliate offers and clipping bounties to rank top Expected Value plays and Hidden Gems.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: evMatrixQuerySchema,
    formatPreview: (args) =>
      `Compute EV Matrix (niche=${args.niche || "all"}, track=${args.track || "all"}, limit=${args.limit ?? 30}).`,
    execute: async (args) => {
      const matrix = computeEvMatrix(args);
      const top = matrix.plays[0];
      return {
        summary: top
          ? `Scored ${matrix.matrixDimensions.totalPairings} pairings. Top EV play: $${top.expectedValueUsd.toFixed(2)} (${top.partnerName}).`
          : "Computed EV Matrix (0 active pairings).",
        output: matrix,
      };
    },
  },
  run_money_wizard: {
    name: "run_money_wizard",
    label: "Run Interactive Money Wizard",
    category: "monetization",
    description:
      "Execute one of the 5 Money-Backward Revenue Wizards. Guided preview is AUTO; auto_execute with live publish gates uses ASK.",
    gatePolicy: "AUTO",
    resolveGatePolicy: (args) =>
      args.mode === "auto_execute" && args.wizardId === "affiliate_sprint" ? "ASK" : "AUTO",
    estCostUsd: 0,
    inputSchema: runWizardSchema,
    formatPreview: (args) =>
      `Run Revenue Wizard "${args.wizardId}" in ${args.mode} mode.`,
    execute: async (args, ctx) => {
      const res = await runRevenueWizard(args, ctx.actor, ctx.userId);
      return { summary: res.summary, output: res };
    },
  },
  run_money_daemon_cycle: {
    name: "run_money_daemon_cycle",
    label: "Run Autonomous Money Daemon Cycle",
    category: "monetization",
    description:
      "Execute a full Money-Backward cycle: EV Matrix -> draft Clip + 3 Hooks + DM Trigger + Lead Magnet + Persona/Compliance + ASK publish gates.",
    gatePolicy: "ASK",
    estCostUsd: 0,
    inputSchema: runDaemonNowSchema,
    formatPreview: (args) =>
      `Run Money Daemon autopilot cycle${args.niche ? ` for niche "${args.niche}"` : ""} (live publish remains ASK-gated).`,
    execute: async (args, ctx) => {
      const run = await runMoneyDaemonCycle(
        {
          triggerSource: ctx.actor === "mcp" ? "mcp" : "copilot",
          forceThresholdOverride: args.forceThresholdOverride,
          niche: args.niche,
          userId: ctx.userId,
        },
        ctx.actor
      );
      return { summary: run.summary, output: { run } };
    },
  },
  create_dm_trigger: {
    name: "create_dm_trigger",
    label: "Create Comment-to-DM Trigger",
    category: "monetization",
    description:
      "Create a keyword Comment-to-DM trigger linked to an offer or /lp page (draft/simulator rule is AUTO; active live webhook auto-reply is ASK).",
    gatePolicy: "AUTO",
    resolveGatePolicy: (args) => (args.active === true ? "ASK" : "AUTO"),
    estCostUsd: 0,
    inputSchema: createDmTriggerSchema,
    formatPreview: (args) =>
      `Create Comment-to-DM trigger keyword "${args.keyword}" (${args.matchMode}).`,
    execute: async (args, ctx) => {
      const trigger = createDmTrigger(args, ctx.actor, ctx.userId);
      return {
        summary: `Created DM trigger "${trigger.keyword}" (${trigger.id}).`,
        output: { trigger },
      };
    },
  },
  generate_lead_magnet: {
    name: "generate_lead_magnet",
    label: "Generate Instant Micro Lead Magnet",
    category: "monetization",
    description:
      "Generate a branded Cheat Sheet, Checklist, or 7-Day Blueprint hosted at /lm/:slug.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: generateLeadMagnetSchema,
    formatPreview: (args) =>
      `Generate ${args.format} Lead Magnet for ${args.niche || "tech-ai"}.`,
    execute: async (args, ctx) => {
      const res = await generateLeadMagnet(args, ctx.actor, ctx.userId);
      return {
        summary: `Generated Lead Magnet "${res.magnet.title}" at /lm/${res.magnet.slug}.`,
        output: res,
      };
    },
  },
  run_revenue_watchdog: {
    name: "run_revenue_watchdog",
    label: "Run Revenue Leak Watchdog",
    category: "monetization",
    description:
      "Audit /go links, offers, clipping bounties, and UGC rights. Read-only audit is AUTO; live auto-failover mutation is ASK.",
    gatePolicy: "AUTO",
    resolveGatePolicy: (args) => (args.autoFailover ? "ASK" : "AUTO"),
    estCostUsd: 0,
    inputSchema: runWatchdogSchema,
    formatPreview: (args) =>
      `Run Revenue Leak Watchdog (autoFailover=${Boolean(args.autoFailover)}).`,
    execute: async (args, ctx) => {
      const report = runRevenueWatchdog(args, ctx.actor, ctx.userId);
      return {
        summary: `Watchdog checked ${report.checkedLinks} links & ${report.checkedBounties} bounties (${report.alerts.length} alerts, ${report.failoversTriggered} failovers).`,
        output: { report },
      };
    },
  },
  run_persona_panel: {
    name: "run_persona_panel",
    label: "Run 5-Persona Viewer Stress Test",
    category: "studio",
    description:
      "Score a clip against 5 synthetic viewer personas, Sends Per Reach, Mid-Clip Soft-CTA placement, and EU AI Act Art. 50 disclosure.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      clipId: z.string().trim().min(1),
      autoFix: z.boolean().optional().default(false),
    }),
    formatPreview: (args) =>
      `Run 5-Persona Panel on clip ${args.clipId}${args.autoFix ? " with 2-Pass Auto-Fix" : ""}.`,
    execute: async (args, ctx) => {
      const panel = await runPersonaPanel(args.clipId, { autoFix: args.autoFix }, ctx.actor, ctx.userId);
      return {
        summary: `Persona Panel Hold ${panel.overallHoldScore}/100 · Sends/Reach ${panel.sendsPerReachScore}/100 · Mid-Clip CTA ${panel.midClipCtaSec}s.`,
        output: { panel },
      };
    },
  },
  heal_comment_objections: {
    name: "heal_comment_objections",
    label: "Heal Comment Objections (3-Part Fix)",
    category: "monetization",
    description:
      "Cluster viewer buying objections into an ASK-gated /lp FAQ update, Step-2 objection email draft, and 35s Objection Buster clip.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: healObjectionsSchema,
    formatPreview: () =>
      "Cluster comment objections and generate ASK-gated FAQ + Step-2 email + 35s Objection Buster clip.",
    execute: async (args, ctx) => {
      const res = healCommentObjections(args, ctx.actor, ctx.userId);
      return { summary: res.summary, output: res };
    },
  },
};
