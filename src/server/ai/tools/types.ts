import type { ZodType } from "zod";
import type { AuditActor, CopilotMode, ToolGatePolicy, ToolSpecSummary } from "../../../shared/types";

export interface ToolInvocationContext {
  actor: AuditActor;
  mode: CopilotMode;
  copilotThreadId?: string;
  missionId?: string;
  approvedGateId?: string;
  userId?: string;
}

export interface ToolExecutionResult {
  summary: string;
  output: unknown;
}

export interface ToolDefinition<TArgs extends Record<string, unknown>> {
  name: string;
  label: string;
  category: ToolSpecSummary["category"];
  description: string;
  gatePolicy: ToolGatePolicy;
  resolveGatePolicy?: (args: TArgs) => ToolGatePolicy;
  estCostUsd: number;
  inputSchema: ZodType<TArgs>;
  formatPreview: (args: TArgs) => string;
  execute: (args: TArgs, ctx: ToolInvocationContext) => Promise<ToolExecutionResult>;
}
