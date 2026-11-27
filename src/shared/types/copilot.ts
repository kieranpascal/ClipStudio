import type { ApprovalGateRecord } from "./brain";
import type { DashboardLens, WorkspaceId } from "./common";

export type CopilotMode = "guide" | "autonomous";

export type ToolGatePolicy = "AUTO" | "ASK";

export type ComputeTier =
  | "manual-free"
  | "windows-pc-local"
  | "cloud-budget"
  | "cloud-standard"
  | "cloud-flagship";

export interface ScreenContext {
  workspace: WorkspaceId;
  lens?: DashboardLens | null;
  selectedEntityId?: string | null;
  selectedEntityType?: string | null;
  selectedEntityLabel?: string | null;
}

export interface ToolSpecSummary {
  name: string;
  label: string;
  category: "research" | "studio" | "monetization" | "experiments" | "system";
  description: string;
  gatePolicy: ToolGatePolicy;
  estCostUsd: number;
}

export interface GuideStepPreview {
  stepNumber: number;
  title: string;
  description: string;
  toolName: string;
  gatePolicy: ToolGatePolicy;
  estCostUsd: number;
  proposedArgs: Record<string, unknown>;
}

export interface CopilotToolExecution {
  toolName: string;
  gatePolicy: ToolGatePolicy;
  status: "executed" | "awaiting_approval" | "preview_only" | "failed";
  estCostUsd: number;
  summary: string;
  output?: unknown;
  approvalGate?: ApprovalGateRecord;
}

export interface CopilotChatResponse {
  threadId: string;
  mode: CopilotMode;
  reply: string;
  provider: "lm-studio" | "gemini" | "local-fallback";
  model: string;
  computeTier: ComputeTier;
  estCostUsd: number;
  guideSteps: GuideStepPreview[];
  toolExecutions: CopilotToolExecution[];
  pendingApprovals: ApprovalGateRecord[];
  createdAt: string;
}

export interface ResolveApprovalResponse {
  gate: ApprovalGateRecord;
  execution: CopilotToolExecution | null;
  auditLogged: boolean;
}
