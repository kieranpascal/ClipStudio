import { z } from "zod";
import { computeConversionFunnelDiagnostics } from "../../modules/funnels/conversionDiagnosticsService";
import {
  createDmTriggerVariant,
  listDmTriggerVariants,
} from "../../modules/revenue/dmVariantBanditService";
import { autoHealWatchdogEntity } from "../../modules/revenue/watchdogAutoHealService";
import type { ToolDefinition } from "./types";

export const CONVERSION_APEX_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  manage_dm_variants: {
    name: "manage_dm_variants",
    label: "Manage Comment-to-DM Contextual Variants",
    category: "monetization",
    description:
      "List or create multi-variant Comment-to-DM reply scripts tested by Platform×Geo×Device Contextual Bandits.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      action: z.enum(["list", "create"]),
      triggerId: z.string().trim().min(1).max(120),
      label: z.string().trim().min(1).max(80).optional(),
      dmMessageBody: z.string().trim().min(2).max(600).optional(),
      ctaPath: z.string().trim().max(500).nullable().optional(),
      active: z.boolean().optional().default(true),
    }),
    formatPreview: (args) =>
      args.action === "create"
        ? `Create DM variant "${args.label || "Variant"}" on trigger ${args.triggerId}.`
        : `List DM variants and contextual slices for trigger ${args.triggerId}.`,
    execute: async (args, ctx) => {
      if (args.action === "create") {
        if (!args.label || !args.dmMessageBody) {
          throw new Error("label and dmMessageBody are required when action=create");
        }
        const variant = createDmTriggerVariant(
          args.triggerId,
          {
            label: args.label,
            dmMessageBody: args.dmMessageBody,
            ctaPath: args.ctaPath,
            active: args.active,
          },
          ctx.actor,
          ctx.userId
        );
        return {
          summary: `Created DM variant "${variant.label}" (${variant.id}) on trigger ${args.triggerId}.`,
          output: { variant },
        };
      }
      const data = listDmTriggerVariants(args.triggerId);
      if (!data) throw new Error("TRIGGER_NOT_FOUND");
      return {
        summary: `Found ${data.variants.length} variant(s) and ${data.contextualSlices.length} contextual slice(s) on trigger ${args.triggerId}.`,
        output: data,
      };
    },
  },
  run_watchdog_auto_heal: {
    name: "run_watchdog_auto_heal",
    label: "Auto-Heal Revenue Leak (Watchdog Failover)",
    category: "monetization",
    description:
      "Switch a broken /go link, paused offer, or 100%-capped Clipping Bounty to the highest-EPC verified fallback offer (ASK-gated).",
    gatePolicy: "ASK",
    estCostUsd: 0,
    inputSchema: z.object({
      entityId: z.string().trim().min(1).max(120),
      entityType: z.enum(["cloaked_link", "clipping_bounty", "affiliate_offer"]).optional(),
    }),
    formatPreview: (args) =>
      `Auto-heal Watchdog revenue leak for ${args.entityType || "entity"} "${args.entityId}".`,
    execute: async (args, ctx) => {
      const res = autoHealWatchdogEntity(
        args.entityId,
        {
          entityType: args.entityType,
          autonomous: true,
          approvedGateId: ctx.approvedGateId,
        },
        ctx.actor,
        ctx.userId
      );
      return { summary: res.summary, output: res };
    },
  },
  get_conversion_funnel_diagnostics: {
    name: "get_conversion_funnel_diagnostics",
    label: "Get Conversion Funnel Drop-Off Diagnostics",
    category: "experiments",
    description:
      "Compute end-to-end SQLite drop-off math (DM -> /lm -> /lp -> Opt-In -> /go Click -> Upsell/Downsell -> Net Revenue) and actionable fixes.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({}),
    formatPreview: () => "Compute 7-stage Conversion Funnel Diagnostics and actionable fix queue.",
    execute: async () => {
      const diag = computeConversionFunnelDiagnostics();
      return {
        summary: `Diagnostics computed across ${diag.stages.length} funnel stages (${diag.fixes.length} actionable fix(es), ${diag.watchdogLeaksCount} Watchdog leak(s)).`,
        output: diag,
      };
    },
  },
};
