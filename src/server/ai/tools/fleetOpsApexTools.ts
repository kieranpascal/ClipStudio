import { z } from "zod";
import {
  deployGeoFleetSchema,
  resolvePocketCeoTokenSchema,
} from "../../../shared/schemas";
import { deployGeoFleetClone } from "../../modules/distribution/geoFleetService";
import { getNetMarginLedger } from "../../modules/system/netMarginLedgerService";
import { resolvePocketCeoToken } from "../../modules/system/pocketCeoTokenService";
import type { ToolDefinition } from "./types";

export const FLEET_OPS_APEX_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  deploy_geo_fleet_clone: {
    name: "deploy_geo_fleet_clone",
    label: "Deploy Cross-Language Geo-Arbitrage Fleet Clone",
    category: "studio",
    description:
      "Clone a winning clip into DE/FR/ES/JP/BR/EN_GB/EN_US, bind to a regional fleet channel + geo-routed /go link, and queue a Wave Cascade (ASK-gated when livePublish=true).",
    gatePolicy: "AUTO",
    resolveGatePolicy: (args: { livePublish?: boolean }) => (args.livePublish ? "ASK" : "AUTO"),
    estCostUsd: 0,
    inputSchema: deployGeoFleetSchema,
    formatPreview: (args) =>
      `Deploy ${args.targetLocale} geo-arbitrage clone for clip ${args.sourceClipId} (livePublish=${Boolean(args.livePublish)}).`,
    execute: async (args, ctx) => {
      const res = await deployGeoFleetClone(
        {
          ...args,
          approvedGateId: ctx.approvedGateId,
          gatePreVerified: Boolean(ctx.approvedGateId),
        },
        ctx.actor,
        ctx.userId
      );
      return {
        summary:
          res.status === "awaiting_approval"
            ? `Geo-fleet deployment ${res.deployment.id} (${args.targetLocale}) staged behind ASK gate ${res.approvalGate?.id}.`
            : `Deployed ${args.targetLocale} geo clone ${res.localizedClipId} -> channel ${res.deployment.fleetChannelId} (cascade ${res.cascade.id}).`,
        output: res,
      };
    },
  },
  resolve_pocket_ceo_token: {
    name: "resolve_pocket_ceo_token",
    label: "Resolve Pocket CEO 1-Tap Approval Token",
    category: "system",
    description:
      "Approve or reject a pending APR-... Pocket CEO token stored in pocket_ceo_approval_tokens and resolve its linked ASK approval_gates row.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: resolvePocketCeoTokenSchema,
    formatPreview: (args) =>
      `${args.decision === "approve" ? "Approve" : "Reject"} Pocket CEO token ${args.tokenCode}.`,
    execute: async (args, ctx) => {
      const res = await resolvePocketCeoToken(args, ctx.userId);
      if (!res.ok) {
        throw new Error(`${res.code}: ${res.message}`);
      }
      return {
        summary: res.data.summary,
        output: res.data,
      };
    },
  },
  get_net_margin_ledger: {
    name: "get_net_margin_ledger",
    label: "Get Per-Clip & Per-Mission Net Profit Margin Ledger",
    category: "system",
    description:
      "Compute real SQLite Net Profit (Real Attributed Revenue - Compute Spend - Paid Media Spend), overall Net Margin %, and ROI Throttler savings.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: z.object({
      days: z.number().int().min(1).max(365).optional().default(30),
    }),
    formatPreview: (args) =>
      `Compute ${args.days || 30}-day real SQLite Net Profit Margin Ledger across clips and missions.`,
    execute: async (args) => {
      const ledger = getNetMarginLedger({ days: args.days });
      return {
        summary: `${ledger.days}d Net Profit $${ledger.summary.totalNetProfitUsd.toFixed(2)} (${ledger.summary.overallNetMarginPct}% margin) across ${ledger.byClip.length} clip(s); ROI Throttler saved $${ledger.summary.roiThrottlerSavingsUsd.toFixed(4)}.`,
        output: ledger,
      };
    },
  },
};
