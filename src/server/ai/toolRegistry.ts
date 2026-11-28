import crypto from "node:crypto";
import { z } from "zod";
import type {
  ApprovalGateRecord,
  AuditActor,
  CopilotMode,
  CopilotToolExecution,
  ToolSpecSummary,
} from "../../shared/types";
import { db } from "../db/client";
import { approvalGates } from "../db/schema";
import { writeAuditLog } from "../modules/auth/audit";
import { AFFILIATE_TOOL_DEFINITIONS } from "./tools/affiliateTools";
import { APEX_INTEL_TOOL_DEFINITIONS } from "./tools/apexIntelTools";
import { APEX_QUANT_FLEET_TOOL_DEFINITIONS } from "./tools/apexQuantFleetTools";
import { BRAIN_TOOL_DEFINITIONS } from "./tools/brainTools";
import { CONVERSION_APEX_TOOL_DEFINITIONS } from "./tools/conversionApexTools";
import { CORE_TOOL_DEFINITIONS } from "./tools/coreTools";
import { EXPERIMENT_TOOL_DEFINITIONS } from "./tools/experimentTools";
import { FLEET_OPS_APEX_TOOL_DEFINITIONS } from "./tools/fleetOpsApexTools";
import { MEDIA_DISTRIBUTION_TOOL_DEFINITIONS } from "./tools/mediaDistributionTools";
import { OMNIBUS_LEARNING_TOOL_DEFINITIONS } from "./tools/omnibusLearningTools";
import { RESEARCH_TOOL_DEFINITIONS } from "./tools/researchTools";
import { REVENUE_TOOL_DEFINITIONS } from "./tools/revenueTools";
import { STUDIO_ACADEMY_TOOL_DEFINITIONS } from "./tools/studioAcademyTools";
import { STUDIO_TOOL_DEFINITIONS } from "./tools/studioTools";
import { SYSTEM_TOOL_DEFINITIONS } from "./tools/systemTools";
import type { ToolDefinition, ToolInvocationContext } from "./tools/types";

export type { ToolInvocationContext, ToolExecutionResult } from "./tools/types";

const TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  ...CORE_TOOL_DEFINITIONS,
  ...BRAIN_TOOL_DEFINITIONS,
  ...RESEARCH_TOOL_DEFINITIONS,
  ...STUDIO_TOOL_DEFINITIONS,
  ...AFFILIATE_TOOL_DEFINITIONS,
  ...EXPERIMENT_TOOL_DEFINITIONS,
  ...MEDIA_DISTRIBUTION_TOOL_DEFINITIONS,
  ...REVENUE_TOOL_DEFINITIONS,
  ...APEX_INTEL_TOOL_DEFINITIONS,
  ...APEX_QUANT_FLEET_TOOL_DEFINITIONS,
  ...STUDIO_ACADEMY_TOOL_DEFINITIONS,
  ...CONVERSION_APEX_TOOL_DEFINITIONS,
  ...FLEET_OPS_APEX_TOOL_DEFINITIONS,
  ...OMNIBUS_LEARNING_TOOL_DEFINITIONS,
  ...SYSTEM_TOOL_DEFINITIONS,
};

export function listToolSpecs(): ToolSpecSummary[] {
  return Object.values(TOOL_DEFINITIONS).map((t) => ({
    name: t.name,
    label: t.label,
    category: t.category,
    description: t.description,
    gatePolicy: t.gatePolicy,
    estCostUsd: t.estCostUsd,
  }));
}

export function listMcpToolSchemas(): Array<{
  name: string;
  description: string;
  gatePolicy: ToolSpecSummary["gatePolicy"];
  estCostUsd: number;
  inputSchema: Record<string, unknown>;
}> {
  return Object.values(TOOL_DEFINITIONS).map((t) => {
    let jsonSchema: Record<string, unknown> = { type: "object", properties: {} };
    try {
      const converted = z.toJSONSchema(t.inputSchema, { unrepresentable: "any" }) as Record<string, unknown>;
      if (converted && typeof converted === "object") {
        const { $schema: _ignored, ...rest } = converted;
        jsonSchema = rest;
      }
    } catch {
      // Keep clean object fallback if a refined schema cannot be converted directly
    }
    return {
      name: t.name,
      description: `[${t.gatePolicy}${t.estCostUsd > 0 ? ` · ~$${t.estCostUsd}` : ""}] ${t.description}`,
      gatePolicy: t.gatePolicy,
      estCostUsd: t.estCostUsd,
      inputSchema: jsonSchema,
    };
  });
}

export function getToolDefinition(name: string): ToolDefinition<any> | null {
  return TOOL_DEFINITIONS[name] || null;
}

export async function invokeTool(
  toolName: string,
  rawArgs: Record<string, unknown>,
  ctx: ToolInvocationContext
): Promise<CopilotToolExecution> {
  const def = getToolDefinition(toolName);
  if (!def) {
    return {
      toolName,
      gatePolicy: "ASK",
      status: "failed",
      estCostUsd: 0,
      summary: `Unknown tool "${toolName}" in Tool Registry.`,
    };
  }

  const parsed = def.inputSchema.safeParse(rawArgs);
  if (!parsed.success) {
    return {
      toolName: def.name,
      gatePolicy: def.gatePolicy,
      status: "failed",
      estCostUsd: def.estCostUsd,
      summary: parsed.error.issues[0]?.message || `Invalid arguments for ${def.name}.`,
    };
  }

  const args = parsed.data as Record<string, unknown>;
  const effectiveGate = def.resolveGatePolicy ? def.resolveGatePolicy(args) : def.gatePolicy;
  const previewSummary = def.formatPreview(args);

  if (ctx.mode === "guide") {
    return {
      toolName: def.name,
      gatePolicy: effectiveGate,
      status: "preview_only",
      estCostUsd: def.estCostUsd,
      summary: `Guide preview: ${previewSummary}`,
      output: { proposedArgs: args },
    };
  }

  // Hard server-side ASK gate enforcement: autonomous calls can NEVER bypass ASK.
  if (effectiveGate === "ASK" && !ctx.approvedGateId) {
    const now = new Date().toISOString();
    const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;

    db.insert(approvalGates)
      .values({
        id: gateId,
        missionId: ctx.missionId ?? null,
        copilotThreadId: ctx.copilotThreadId ?? null,
        toolName: def.name,
        toolArgsJson: args,
        previewSummary,
        estCostUsd: def.estCostUsd,
        status: "pending",
        resolvedAt: null,
        createdAt: now,
      })
      .run();

    const gateRecord: ApprovalGateRecord = {
      id: gateId,
      missionId: ctx.missionId ?? null,
      copilotThreadId: ctx.copilotThreadId ?? null,
      toolName: def.name,
      toolArgs: args,
      previewSummary,
      estCostUsd: def.estCostUsd,
      status: "pending",
      resolvedAt: null,
      createdAt: now,
    };

    writeAuditLog({
      actor: ctx.actor as AuditActor,
      action: "approval_gate_created",
      entityType: "approval_gate",
      entityId: gateId,
      status: "awaiting_approval",
      details: {
        toolName: def.name,
        estCostUsd: def.estCostUsd,
        previewSummary,
        userId: ctx.userId ?? null,
      },
    });

    return {
      toolName: def.name,
      gatePolicy: "ASK",
      status: "awaiting_approval",
      estCostUsd: def.estCostUsd,
      summary: previewSummary,
      approvalGate: gateRecord,
    };
  }

  try {
    const result = await def.execute(args, ctx);
    writeAuditLog({
      actor: ctx.actor,
      action: "tool_executed",
      entityType: "tool",
      entityId: def.name,
      status: "executed",
      details: {
        gatePolicy: effectiveGate,
        approvedGateId: ctx.approvedGateId ?? null,
        estCostUsd: def.estCostUsd,
        summary: result.summary,
        userId: ctx.userId ?? null,
      },
    });

    return {
      toolName: def.name,
      gatePolicy: effectiveGate,
      status: "executed",
      estCostUsd: def.estCostUsd,
      summary: result.summary,
      output: result.output,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    writeAuditLog({
      actor: ctx.actor,
      action: "tool_execution_failed",
      entityType: "tool",
      entityId: def.name,
      status: "failed",
      details: { error: message, approvedGateId: ctx.approvedGateId ?? null },
    });
    return {
      toolName: def.name,
      gatePolicy: effectiveGate,
      status: "failed",
      estCostUsd: def.estCostUsd,
      summary: message,
    };
  }
}
