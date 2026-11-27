import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  ApprovalGateRecord,
  CopilotChatResponse,
  CopilotMode,
  CopilotToolExecution,
  GuideStepPreview,
  ResolveApprovalResponse,
  ScreenContext,
  TrainingFeedbackRecord,
} from "../../../shared/types";
import { generateCopilotCompletion } from "../../ai/router";
import { getToolDefinition, invokeTool, listToolSpecs } from "../../ai/toolRegistry";
import { db } from "../../db/client";
import { approvalGates, trainingFeedback } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { resolveIntentTool } from "./intentRouter";

function mapApprovalRow(row: typeof approvalGates.$inferSelect): ApprovalGateRecord {
  return {
    id: row.id,
    missionId: row.missionId,
    copilotThreadId: row.copilotThreadId,
    toolName: row.toolName,
    toolArgs: row.toolArgsJson ?? null,
    previewSummary: row.previewSummary,
    estCostUsd: row.estCostUsd,
    status: row.status as ApprovalGateRecord["status"],
    resolvedAt: row.resolvedAt,
    createdAt: row.createdAt,
  };
}

export function listApprovalGates(statusFilter?: string): ApprovalGateRecord[] {
  const rows = statusFilter
    ? db
        .select()
        .from(approvalGates)
        .where(eq(approvalGates.status, statusFilter))
        .orderBy(desc(approvalGates.createdAt))
        .all()
    : db
        .select()
        .from(approvalGates)
        .orderBy(desc(approvalGates.createdAt))
        .limit(40)
        .all();
  return rows.map(mapApprovalRow);
}

export async function handleCopilotChat(
  input: {
    message: string;
    mode: "guide" | "autonomous" | "auto";
    threadId?: string;
    screenContext?: ScreenContext;
    requestedTool?: { name: string; args: Record<string, unknown> };
  },
  userId?: string
): Promise<CopilotChatResponse> {
  const normalizedMode: CopilotMode =
    input.mode === "guide" ? "guide" : "autonomous";
  const threadId =
    input.threadId || `thr_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const screenContext: ScreenContext = input.screenContext || {
    workspace: "dashboard",
    lens: "command",
  };

  const intent = resolveIntentTool(input.message, screenContext, input.requestedTool);
  const toolDef = getToolDefinition(intent.toolName);
  const execution = await invokeTool(intent.toolName, intent.args, {
    actor: "copilot",
    mode: normalizedMode,
    copilotThreadId: threadId,
    userId,
  });

  const guideSteps: GuideStepPreview[] =
    normalizedMode === "guide" && toolDef
      ? [
          {
            stepNumber: 1,
            title: toolDef.label,
            description: toolDef.description,
            toolName: toolDef.name,
            gatePolicy: toolDef.gatePolicy,
            estCostUsd: toolDef.estCostUsd,
            proposedArgs: intent.args,
          },
        ]
      : [];

  const fallbackReply =
    execution.status === "awaiting_approval"
      ? `ASK Gate triggered for "${execution.toolName}". Review the inline Approval Card below before execution.`
      : normalizedMode === "guide"
        ? `Guide Me prepared Step 1 (${toolDef?.label || intent.toolName}). Review the preview card and click Execute Step when ready.`
        : execution.summary;

  const llm = await generateCopilotCompletion({
    systemPrompt: `You are ClipStudio V2 AI Director Copilot. Workspace=${screenContext.workspace}, Lens=${screenContext.lens || "n/a"}, Mode=${normalizedMode}. Keep responses concise, operational, and grounded in tool output.`,
    userPrompt: `User: ${input.message}\nTool: ${execution.toolName} (${execution.gatePolicy}, status=${execution.status})\nResult: ${execution.summary}`,
    screenContext,
    fallbackText: fallbackReply,
  });

  return {
    threadId,
    mode: normalizedMode,
    reply: llm.text,
    provider: llm.provider,
    model: llm.model,
    computeTier: llm.computeTier,
    estCostUsd: Number((llm.estCostUsd + execution.estCostUsd).toFixed(4)),
    guideSteps,
    toolExecutions: [execution],
    pendingApprovals: listApprovalGates("pending"),
    createdAt: new Date().toISOString(),
  };
}

export async function resolveApprovalGate(
  gateId: string,
  input: {
    action: "approve" | "edit" | "reject";
    editedPayload?: Record<string, unknown>;
    note?: string;
  },
  userId?: string
): Promise<ResolveApprovalResponse | { error: "NOT_FOUND" | "ALREADY_RESOLVED" }> {
  const row = db
    .select()
    .from(approvalGates)
    .where(eq(approvalGates.id, gateId))
    .get();

  if (!row) return { error: "NOT_FOUND" };
  if (row.status !== "pending") return { error: "ALREADY_RESOLVED" };

  const now = new Date().toISOString();

  if (input.action === "reject") {
    db.update(approvalGates)
      .set({ status: "rejected", resolvedAt: now })
      .where(eq(approvalGates.id, gateId))
      .run();

    writeAuditLog({
      actor: "user",
      action: "approval_gate_rejected",
      entityType: "approval_gate",
      entityId: gateId,
      status: "rejected",
      details: {
        toolName: row.toolName,
        note: input.note ?? null,
        userId: userId ?? null,
      },
    });

    const updated = db.select().from(approvalGates).where(eq(approvalGates.id, gateId)).get()!;
    return { gate: mapApprovalRow(updated), execution: null, auditLogged: true };
  }

  const finalArgs: Record<string, unknown> = {
    ...(row.toolArgsJson || {}),
    ...(input.action === "edit" && input.editedPayload ? input.editedPayload : {}),
  };

  const execution: CopilotToolExecution = await invokeTool(row.toolName, finalArgs, {
    actor: "user",
    mode: "autonomous",
    copilotThreadId: row.copilotThreadId ?? undefined,
    missionId: row.missionId ?? undefined,
    approvedGateId: gateId,
    userId,
  });

  const nextStatus = input.action === "edit" ? "edited_approved" : "approved";
  db.update(approvalGates)
    .set({
      status: nextStatus,
      toolArgsJson: finalArgs,
      resolvedAt: now,
    })
    .where(eq(approvalGates.id, gateId))
    .run();

  writeAuditLog({
    actor: "user",
    action: "approval_gate_resolved",
    entityType: "approval_gate",
    entityId: gateId,
    status: "approved",
    details: {
      toolName: row.toolName,
      resolutionAction: input.action,
      executionStatus: execution.status,
      executionSummary: execution.summary,
      note: input.note ?? null,
      userId: userId ?? null,
    },
  });

  const updated = db.select().from(approvalGates).where(eq(approvalGates.id, gateId)).get()!;
  return {
    gate: mapApprovalRow(updated),
    execution,
    auditLogged: true,
  };
}

export function recordTrainingFeedback(
  input: {
    entryType: "thumbs_up" | "thumbs_down" | "swipe_file" | "buying_intent_comment";
    domain?: string;
    niche?: string;
    sourceRefId?: string;
    contentText: string;
    userNote?: string;
  },
  userId?: string
): TrainingFeedbackRecord {
  const id = `tfb_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();

  db.insert(trainingFeedback)
    .values({
      id,
      entryType: input.entryType,
      domain: input.domain ?? "copilot",
      niche: input.niche ?? null,
      sourceRefId: input.sourceRefId ?? null,
      contentText: input.contentText,
      userNote: input.userNote ?? null,
      draftReply: null,
      processedIntoRuleId: null,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "training_feedback_recorded",
    entityType: "training_feedback",
    entityId: id,
    status: "executed",
    details: {
      entryType: input.entryType,
      domain: input.domain ?? "copilot",
      userId: userId ?? null,
    },
  });

  return {
    id,
    entryType: input.entryType,
    domain: input.domain ?? "copilot",
    niche: input.niche ?? null,
    sourceRefId: input.sourceRefId ?? null,
    contentText: input.contentText,
    userNote: input.userNote ?? null,
    draftReply: null,
    processedIntoRuleId: null,
    createdAt: now,
  };
}

export function listTrainingFeedback(limit = 30): TrainingFeedbackRecord[] {
  return db
    .select()
    .from(trainingFeedback)
    .orderBy(desc(trainingFeedback.createdAt))
    .limit(limit)
    .all()
    .map((f) => ({
      id: f.id,
      entryType: f.entryType as TrainingFeedbackRecord["entryType"],
      domain: f.domain,
      niche: f.niche,
      sourceRefId: f.sourceRefId,
      contentText: f.contentText,
      userNote: f.userNote,
      draftReply: f.draftReply,
      processedIntoRuleId: f.processedIntoRuleId,
      createdAt: f.createdAt,
    }));
}

export { listToolSpecs };
