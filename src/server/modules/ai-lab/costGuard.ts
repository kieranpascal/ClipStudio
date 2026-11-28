import crypto from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import type { AiLabBudgetSummary, AiLabPricingTable, AuditActor } from "../../../shared/types";
import {
  checkLmStudioHealth,
  getComputeConfig,
  getMonthlySpendUsd,
  hasGeminiApiKey,
} from "../../ai/router";
import { db } from "../../db/client";
import { approvalGates, auditLogs } from "../../db/schema";
import { probeFfmpegCapabilities } from "../../render/ffmpegProbe";
import { writeAuditLog } from "../auth/audit";

export const AI_LAB_PRICING: AiLabPricingTable = {
  chatUsd: 0.002,
  voiceProducerUsd: 0.004,
  imageFastUsd: 0.04,
  imageProUsd: 0.12,
  videoUsd: 0.35,
  transcribeLocalUsd: 0,
  transcribeCloudUsd: 0.01,
  musicUsd: 0.25,
};

export function getPaidCloudSpendThisMonthUsd(): number {
  const monthPrefix = new Date().toISOString().slice(0, 7);
  const rows = db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.action, "ai_lab_paid_generation"))
    .orderBy(desc(auditLogs.createdAt))
    .limit(500)
    .all();

  let sum = getMonthlySpendUsd();
  for (const row of rows) {
    if (!row.createdAt.startsWith(monthPrefix)) continue;
    const cost = row.detailsJson?.estCostUsd;
    if (typeof cost === "number" && Number.isFinite(cost)) {
      sum += cost;
    }
  }
  return Number(sum.toFixed(4));
}

export async function getAiLabBudgetSummary(): Promise<AiLabBudgetSummary> {
  const cfg = getComputeConfig();
  const monthlySpendUsd = getPaidCloudSpendThisMonthUsd();
  const lm = await checkLmStudioHealth(cfg.lmStudioEndpoint);
  const ff = await probeFfmpegCapabilities();

  return {
    monthlySpendUsd,
    monthlySpendCapUsd: cfg.monthlySpendCapUsd,
    remainingBudgetUsd: Number(Math.max(0, cfg.monthlySpendCapUsd - monthlySpendUsd).toFixed(4)),
    hasGeminiKey: hasGeminiApiKey(),
    lmStudioReachable: lm.reachable,
    lmStudioEndpoint: lm.endpoint,
    ffmpegAvailable: ff.ffmpegAvailable,
    pricing: AI_LAB_PRICING,
  };
}

export function enforcePaidCloudGate(input: {
  mediaType: "image" | "video" | "music";
  prompt: string;
  estCostUsd: number;
  clipId?: string;
  approvedGateId?: string;
  actor: AuditActor;
  userId?: string;
}):
  | { permitted: true }
  | {
      permitted: false;
      reason: "BUDGET_CAP_EXCEEDED" | "AWAITING_APPROVAL";
      approvalGate?: {
        id: string;
        toolName: string;
        previewSummary: string;
        estCostUsd: number;
        status: string;
      };
      message: string;
    } {
  const cfg = getComputeConfig();
  const spent = getPaidCloudSpendThisMonthUsd();
  if (spent + input.estCostUsd > cfg.monthlySpendCapUsd) {
    return {
      permitted: false,
      reason: "BUDGET_CAP_EXCEEDED",
      message: `Monthly AI spend cap ($${cfg.monthlySpendCapUsd.toFixed(2)}) reached ($${spent.toFixed(2)} spent). Switch to $0 local fallback or raise budget cap in System.`,
    };
  }

  if (input.approvedGateId) {
    const gate = db
      .select()
      .from(approvalGates)
      .where(
        and(
          eq(approvalGates.id, input.approvedGateId),
          inArray(approvalGates.status, ["approved", "edited_approved"])
        )
      )
      .get();
    if (gate) {
      return { permitted: true };
    }
  }

  const now = new Date().toISOString();
  const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
  const previewSummary = `Run paid cloud ${input.mediaType} generation (~$${input.estCostUsd.toFixed(2)}): "${input.prompt.slice(0, 72)}"`;

  db.insert(approvalGates)
    .values({
      id: gateId,
      missionId: null,
      copilotThreadId: null,
      toolName: "run_paid_cloud_media_generation",
      toolArgsJson: {
        mediaType: input.mediaType,
        prompt: input.prompt,
        clipId: input.clipId ?? null,
        estCostUsd: input.estCostUsd,
      },
      previewSummary,
      estCostUsd: input.estCostUsd,
      status: "pending",
      resolvedAt: null,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor: input.actor,
    action: "approval_gate_created",
    entityType: "approval_gate",
    entityId: gateId,
    status: "awaiting_approval",
    details: {
      toolName: "run_paid_cloud_media_generation",
      mediaType: input.mediaType,
      estCostUsd: input.estCostUsd,
      userId: input.userId ?? null,
    },
  });

  return {
    permitted: false,
    reason: "AWAITING_APPROVAL",
    approvalGate: {
      id: gateId,
      toolName: "run_paid_cloud_media_generation",
      previewSummary,
      estCostUsd: input.estCostUsd,
      status: "pending",
    },
    message: `Paid cloud ${input.mediaType} call ($${input.estCostUsd.toFixed(2)}) requires human ASK approval (${gateId}).`,
  };
}
