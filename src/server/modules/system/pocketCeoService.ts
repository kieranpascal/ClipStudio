import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  OpsSentinelDigest,
  PocketCeoActionResult,
  PocketCeoResponse,
  RemoteCommandLogEntry,
  RemoteProviderId,
} from "../../../shared/types";
import { invokeTool } from "../../ai/toolRegistry";
import { db } from "../../db/client";
import {
  approvalGates,
  attributionEvents,
  channelHealthSnapshots,
  clips,
  offerLadders,
  waveCascades,
  workspaceConfig,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { resolveApprovalGate } from "../brain/service";
import { computeEvMatrix } from "../revenue/evMatrixService";
import { runRevenueWatchdog } from "../revenue/watchdogService";
import { getMonthlySpendUsd } from "../../ai/router";
import {
  issuePocketCeoApprovalToken,
  resolvePocketCeoToken,
} from "./pocketCeoTokenService";

function appendRemoteCommandHistory(entry: RemoteCommandLogEntry): void {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "remote_bridge"))
    .get();
  const prev = (row?.valueJson || {}) as Record<string, unknown>;
  const history = Array.isArray(prev.commandHistory)
    ? (prev.commandHistory as RemoteCommandLogEntry[])
    : [];
  const next = {
    discordEnabled: true,
    telegramEnabled: false,
    whatsappEnabled: false,
    discordChannelName: "#ai-director-alerts",
    alertOnMissionSuccess: true,
    alertOnRevenueSurge: true,
    roiSurgeThresholdPct: 15,
    alertOnApprovalGates: true,
    ...prev,
    commandHistory: [entry, ...history].slice(0, 30),
  };
  const now = new Date().toISOString();
  db.insert(workspaceConfig)
    .values({ key: "remote_bridge", valueJson: next, updatedAt: now })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: { valueJson: next, updatedAt: now },
    })
    .run();
}

function attachApproveTokenToGate(gateId: string, commandText: string): string {
  return issuePocketCeoApprovalToken({
    approvalGateId: gateId,
    commandText,
  }).tokenCode;
}

function planStepsFromInstruction(
  instruction: string
): Array<{ toolName: string; args: Record<string, unknown> }> {
  const lower = instruction.toLowerCase();
  const steps: Array<{ toolName: string; args: Record<string, unknown> }> = [];

  if (/\b(watchdog|leak|broken|failover)\b/.test(lower)) {
    steps.push({ toolName: "run_revenue_watchdog", args: { autoFailover: true } });
  }
  if (/\b(cascade|wave|syndicat)\b/.test(lower)) {
    const latestClip = db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(1).get();
    if (latestClip) {
      steps.push({
        toolName: "create_wave_cascade",
        args: {
          clipId: latestClip.id,
          livePublish: /\b(live|publish|dispatch)\b/.test(lower),
        },
      });
    }
  }
  if (/\b(publish live|go live|ship clip)\b/.test(lower)) {
    const latestClip = db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(1).get();
    steps.push({
      toolName: "publish_clip_live",
      args: { ...(latestClip ? { clipId: latestClip.id } : {}), publishStatus: "published" },
    });
  }
  if (/\b(broadcast|send live email|email blast)\b/.test(lower)) {
    steps.push({
      toolName: "send_email_broadcast",
      args: { subject: "Pocket CEO Executive Dispatch", sandboxMode: false },
    });
  }
  if (/\b(sentinel|shadowban|channel health)\b/.test(lower)) {
    steps.push({ toolName: "check_channel_sentinel", args: {} });
  }
  if (/\b(offer ladder|downsell|pivot)\b/.test(lower)) {
    const ladder = db.select().from(offerLadders).limit(1).get();
    if (ladder) {
      steps.push({
        toolName: "evaluate_offer_ladder",
        args: { ladderId: ladder.id, liveSend: /\blive\b/.test(lower) },
      });
    }
  }
  if (/\b(ev|top play|matrix|money)\b/.test(lower)) {
    steps.push({ toolName: "compute_ev_matrix", args: { limit: 3 } });
  }
  if (/\b(briefing|morning|status|summary|digest|kpi)\b/.test(lower) || steps.length === 0) {
    steps.push({ toolName: "run_morning_briefing", args: {} });
  }

  return steps.slice(0, 4);
}

export async function runPocketCeoCommand(
  input: {
    instruction: string;
    platform?: RemoteProviderId;
    approveToken?: string;
    approvedGateId?: string;
  },
  userId?: string
): Promise<PocketCeoResponse> {
  const platform: RemoteProviderId = input.platform || "discord";
  const trimmed = input.instruction.trim();
  const now = new Date().toISOString();

  // Check 1-tap Approve Token or explicit gate approval
  const inlineApproveMatch = trimmed.match(/^(?:approve|\/approve)\s+([A-Za-z0-9_-]+)/i);
  const explicitToken = input.approveToken || (inlineApproveMatch ? inlineApproveMatch[1] : undefined);
  const explicitGateId = input.approvedGateId;

  if (explicitToken || explicitGateId) {
    if (explicitToken && explicitToken.toUpperCase().startsWith("APR-")) {
      const tokenOutcome = await resolvePocketCeoToken(
        { tokenCode: explicitToken, decision: "approve" },
        userId
      );
      if (tokenOutcome.ok) {
        const remainingPending = db.select().from(approvalGates).where(eq(approvalGates.status, "pending")).all().length;
        appendRemoteCommandHistory({
          id: `rcmd_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
          platform,
          command: trimmed,
          status: "executed",
          summary: tokenOutcome.data.summary,
          createdAt: now,
        });
        return {
          instruction: trimmed,
          platform,
          status: "executed",
          summary: tokenOutcome.data.summary,
          actions: [{
            toolName: tokenOutcome.data.gate.toolName,
            status: tokenOutcome.data.execution?.status || "executed",
            gatePolicy: "ASK",
            summary: tokenOutcome.data.execution?.summary || "Executed",
            approvalGateId: tokenOutcome.data.gate.id,
            output: tokenOutcome.data.execution?.output,
          }],
          pendingApprovalsCount: remainingPending,
          executedAt: now,
        };
      }
      return {
        instruction: trimmed,
        platform,
        status: "failed",
        summary: tokenOutcome.message,
        actions: [],
        pendingApprovalsCount: db.select().from(approvalGates).where(eq(approvalGates.status, "pending")).all().length,
        executedAt: now,
      };
    }

    const pending = db.select().from(approvalGates).where(eq(approvalGates.status, "pending")).all();
    const targetGate = pending.find((g) => (explicitGateId && g.id === explicitGateId) || (explicitToken && g.id === explicitToken));
    if (!targetGate) {
      return {
        instruction: trimmed,
        platform,
        status: "failed",
        summary: `No pending ASK gate matched "${explicitGateId || explicitToken}".`,
        actions: [],
        pendingApprovalsCount: pending.length,
        executedAt: now,
      };
    }

    const resolved = await resolveApprovalGate(targetGate.id, { action: "approve", note: `1-tap Pocket CEO approval via ${platform}` }, userId);
    const remainingPending = db.select().from(approvalGates).where(eq(approvalGates.status, "pending")).all().length;
    const summary = "error" in resolved
      ? `Gate resolution failed: ${resolved.error}`
      : `1-tap approved & executed ${targetGate.toolName} (${targetGate.id}): ${resolved.execution?.summary || "done"}`;
    appendRemoteCommandHistory({
      id: `rcmd_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
      platform,
      command: trimmed,
      status: "error" in resolved ? "failed" : "executed",
      summary,
      createdAt: now,
    });
    return {
      instruction: trimmed,
      platform,
      status: "error" in resolved ? "failed" : "executed",
      summary,
      actions: "error" in resolved ? [] : [{
        toolName: targetGate.toolName,
        status: resolved.execution?.status || "executed",
        gatePolicy: "ASK",
        summary: resolved.execution?.summary || "Executed",
        approvalGateId: targetGate.id,
        output: resolved.execution?.output,
      }],
      pendingApprovalsCount: remainingPending,
      executedAt: now,
    };
  }

  const plannedSteps = planStepsFromInstruction(trimmed);
  const actions: PocketCeoActionResult[] = [];
  let hasAwaitingApproval = false;
  let hasFailure = false;

  for (const step of plannedSteps) {
    const execRes = await invokeTool(step.toolName, step.args, {
      actor: "remote_bot" as AuditActor,
      mode: "autonomous",
      userId,
    });

    let approveToken: string | undefined;
    const outputGate = (execRes.output as Record<string, unknown> | undefined)?.approvalGate as
      | { id?: string }
      | undefined;
    const gateId = execRes.approvalGate?.id || outputGate?.id;
    const isGate = execRes.status === "awaiting_approval" || Boolean(gateId);
    if (isGate && gateId) {
      hasAwaitingApproval = true;
      approveToken = attachApproveTokenToGate(gateId, trimmed);
    }
    if (execRes.status === "failed") {
      hasFailure = true;
    }

    actions.push({
      toolName: execRes.toolName,
      status: isGate ? "awaiting_approval" : execRes.status,
      gatePolicy: isGate ? "ASK" : execRes.gatePolicy,
      summary: execRes.summary,
      approveToken,
      approvalGateId: gateId,
      output: execRes.output,
    });
  }

  const overallStatus: PocketCeoResponse["status"] = hasAwaitingApproval
    ? "awaiting_approval"
    : hasFailure && actions.every((a) => a.status === "failed")
      ? "failed"
      : hasFailure
        ? "partial"
        : "executed";

  const summary = actions
    .map((a) =>
      a.approveToken
        ? `[ASK ${a.approveToken}] ${a.toolName}: ${a.summary}`
        : `${a.toolName}: ${a.summary}`
    )
    .join(" | ");

  appendRemoteCommandHistory({
    id: `rcmd_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
    platform,
    command: trimmed,
    status: overallStatus === "awaiting_approval" ? "awaiting_approval" : overallStatus === "failed" ? "failed" : "executed",
    summary,
    createdAt: now,
  });

  writeAuditLog({
    actor: "remote_bot",
    action: "pocket_ceo_command",
    entityType: "remote_bridge",
    entityId: platform,
    status: overallStatus === "awaiting_approval" ? "awaiting_approval" : "executed",
    details: { instruction: trimmed, stepsCount: actions.length, overallStatus, userId: userId ?? null },
  });

  const pendingApprovalsCount = db
    .select()
    .from(approvalGates)
    .where(eq(approvalGates.status, "pending"))
    .all().length;

  return {
    instruction: trimmed,
    platform,
    status: overallStatus,
    summary,
    actions,
    pendingApprovalsCount,
    executedAt: now,
  };
}

export function getDailyOpsSentinelDigest(): OpsSentinelDigest {
  const pendingGates = db
    .select()
    .from(approvalGates)
    .where(eq(approvalGates.status, "pending"))
    .orderBy(desc(approvalGates.createdAt))
    .all();
  const watchdog = runRevenueWatchdog({ autoFailover: false }, "remote_bot");
  const sentinelRows = db
    .select()
    .from(channelHealthSnapshots)
    .orderBy(desc(channelHealthSnapshots.checkedAt))
    .limit(20)
    .all();
  const latestByChannel = new Map<string, typeof sentinelRows[number]>();
  for (const r of sentinelRows) {
    if (!latestByChannel.has(r.channelId)) latestByChannel.set(r.channelId, r);
  }
  const sentinelThrottledCount = Array.from(latestByChannel.values()).filter(
    (s) => s.status === "throttled_sentinel"
  ).length;

  const activeCascadesCount = db
    .select()
    .from(waveCascades)
    .all()
    .filter((w) => !["completed", "halted"].includes(w.status)).length;

  const ev = computeEvMatrix({ limit: 1 });
  const top = ev.plays[0];
  const cutoffIso = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const live7dRevenueUsd = Number(
    db
      .select()
      .from(attributionEvents)
      .all()
      .filter((e) => !e.isSimulated && e.occurredAt >= cutoffIso && e.amountUsd > 0)
      .reduce((s, e) => s + e.amountUsd, 0)
      .toFixed(2)
  );

  return {
    generatedAt: new Date().toISOString(),
    pendingApprovalGatesCount: pendingGates.length,
    pendingGates: pendingGates.slice(0, 6).map((g) => ({
      id: g.id,
      toolName: g.toolName,
      previewSummary: g.previewSummary,
    })),
    watchdogAlertsCount: watchdog.alerts.length,
    sentinelThrottledCount,
    activeCascadesCount,
    topEvPlay: top
      ? {
          offerName: top.partnerName,
          signalTitle: top.signalTitle,
          evUsd: top.expectedValueUsd,
        }
      : null,
    live7dRevenueUsd,
    monthlyComputeSpendUsd: getMonthlySpendUsd(),
  };
}
