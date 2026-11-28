import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  FleetAutomationStatusResponse,
  PlatformUniquenessProfile,
  WaveCascadeStatus,
  WaveCascadeTickItemResult,
  WaveCascadeTickReport,
} from "../../../shared/types";
import { db } from "../../db/client";
import { approvalGates, clips, waveCascades } from "../../db/schema";
import type { WaveCascadeWaveRowJson } from "../../db/schema/apexQuantFleet";
import { jobQueue } from "../../jobs/queue";
import { jobScheduler } from "../../jobs/scheduler";
import { buildUniquenessMutation } from "../../render/uniquenessMutator";
import { writeAuditLog } from "../auth/audit";
import { issuePocketCeoApprovalToken } from "../system/pocketCeoTokenService";
import {
  findBlockingChannelId,
  getThrottledChannelIds,
  runScheduledChannelSentinelScan,
} from "./channelSentinelAutoHelper";
import { listChannelFleet } from "./fleetService";
import {
  computeClipVelocityScore,
  pickBestHeatmapSlotLabel,
} from "./waveCascadeService";

export { runScheduledChannelSentinelScan };

let fleetOpsJobsRegistered = false;

function selectUniquenessProfile(platform: string): PlatformUniquenessProfile {
  const lower = platform.toLowerCase();
  if (lower.includes("tiktok")) return "tiktok_native";
  if (lower.includes("youtube") || lower.includes("shorts")) return "shorts_native";
  if (lower.includes("facebook") || lower.includes("fb")) return "fb_native";
  return "reels_native";
}

export function runWaveCascadeTick(
  input?: {
    cascadeId?: string;
    forceEvaluate?: boolean;
    requestLivePublish?: boolean;
    observedVelocityScore?: number;
  },
  actor: AuditActor = "scheduler",
  userId?: string
): WaveCascadeTickReport {
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const throttledIds = getThrottledChannelIds();
  const fleet = listChannelFleet();

  const allCascades = db
    .select()
    .from(waveCascades)
    .orderBy(desc(waveCascades.updatedAt))
    .all();
  const targets = allCascades.filter((c) => {
    if (input?.cascadeId && c.id !== input.cascadeId) return false;
    return !["completed", "halted"].includes(c.status);
  });

  const clipMap = new Map(db.select().from(clips).all().map((c) => [c.id, c]));
  const pendingGates = db
    .select()
    .from(approvalGates)
    .where(eq(approvalGates.status, "pending"))
    .all();

  const results: WaveCascadeTickItemResult[] = [];
  let preparedCount = 0;
  let awaitingApprovalCount = 0;
  let pausedBySentinelCount = 0;
  let haltedCount = 0;

  for (const cas of targets) {
    const clip = clipMap.get(cas.clipId);
    const clipTitle = clip?.title || cas.clipId;
    const waves = [...((cas.wavesJson || []) as WaveCascadeWaveRowJson[])];
    const nextIdx = Math.min(waves.length - 1, cas.currentWaveIndex + 1);
    const targetWave = waves[nextIdx];

    if (!targetWave || (cas.currentWaveIndex >= waves.length - 1 && targetWave.status === "dispatched")) {
      results.push({
        cascadeId: cas.id,
        clipId: cas.clipId,
        clipTitle,
        outcome: "already_complete",
        reason: "All cascade waves are already dispatched.",
      });
      continue;
    }

    const blockingChannelId = findBlockingChannelId(
      cas,
      clip,
      targetWave.platform,
      throttledIds,
      fleet
    );
    if (blockingChannelId) {
      pausedBySentinelCount += 1;
      db.update(waveCascades)
        .set({ status: "evaluating", updatedAt: now })
        .where(eq(waveCascades.id, cas.id))
        .run();
      writeAuditLog({
        actor,
        action: "wave_cascade_paused_by_sentinel",
        entityType: "wave_cascade",
        entityId: cas.id,
        status: "executed",
        details: { blockingChannelId, clipId: cas.clipId, userId: userId ?? null },
      });
      results.push({
        cascadeId: cas.id,
        clipId: cas.clipId,
        clipTitle,
        outcome: "paused_by_sentinel",
        reason: `Paused automatically: channel ${blockingChannelId} is throttled_sentinel.`,
      });
      continue;
    }

    const updatedMs = new Date(cas.updatedAt).getTime();
    const elapsedHours = Number.isFinite(updatedMs) ? (nowMs - updatedMs) / 3_600_000 : 0;
    if (!input?.forceEvaluate && elapsedHours < cas.evaluationHours) {
      results.push({
        cascadeId: cas.id,
        clipId: cas.clipId,
        clipTitle,
        outcome: "window_not_elapsed",
        reason: `Evaluation window ${elapsedHours.toFixed(1)}h / ${cas.evaluationHours}h still open.`,
      });
      continue;
    }

    const velocityScore =
      typeof input?.observedVelocityScore === "number"
        ? input.observedVelocityScore
        : clip
          ? computeClipVelocityScore(clip)
          : 50;

    if (velocityScore < cas.velocityThresholdScore) {
      haltedCount += 1;
      const haltedWaves = waves.map((w, idx) =>
        idx > cas.currentWaveIndex ? { ...w, status: "halted" as const } : w
      );
      db.update(waveCascades)
        .set({ status: "halted", wavesJson: haltedWaves, updatedAt: now })
        .where(eq(waveCascades.id, cas.id))
        .run();
      results.push({
        cascadeId: cas.id,
        clipId: cas.clipId,
        clipTitle,
        outcome: "halted_low_velocity",
        velocityScore,
        reason: `Velocity ${velocityScore} below threshold ${cas.velocityThresholdScore}; halted remaining waves.`,
      });
      continue;
    }

    const profile = cas.uniquenessMutatorEnabled
      ? selectUniquenessProfile(targetWave.platform)
      : null;
    const mutation = profile ? buildUniquenessMutation(profile, 1080, 1920, 30) : null;
    const slotLabel = pickBestHeatmapSlotLabel(targetWave.platform);

    waves[nextIdx] = {
      ...targetWave,
      uniquenessProfile: mutation ? mutation.profile : targetWave.uniquenessProfile,
      recommendedSlotLabel: slotLabel,
      status: "prepared",
    };

    const nextStatus: WaveCascadeStatus = cas.status === "draft" ? "evaluating" : (cas.status as WaveCascadeStatus);
    db.update(waveCascades)
      .set({ status: nextStatus, wavesJson: waves, updatedAt: now })
      .where(eq(waveCascades.id, cas.id))
      .run();

    preparedCount += 1;

    if (input?.requestLivePublish !== false) {
      let existingGate = pendingGates.find(
        (g) => g.toolName === "create_wave_cascade" && g.toolArgsJson?.cascadeId === cas.id
      );
      if (!existingGate) {
        const gateId = `gate_${nowMs.toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
        const previewSummary = `Scheduled Wave Tick: Publish ${targetWave.label} for "${clipTitle}" (${profile || "native"} @ ${slotLabel})`;
        db.insert(approvalGates)
          .values({
            id: gateId,
            missionId: null,
            copilotThreadId: null,
            toolName: "create_wave_cascade",
            toolArgsJson: { cascadeId: cas.id, clipId: cas.clipId, liveDispatch: true },
            previewSummary,
            estCostUsd: 0,
            status: "pending",
            resolvedAt: null,
            createdAt: now,
          })
          .run();
        issuePocketCeoApprovalToken({
          approvalGateId: gateId,
          commandText: `wave_cascade_tick ${cas.id} wave ${nextIdx + 1}`,
        });
        existingGate = db.select().from(approvalGates).where(eq(approvalGates.id, gateId)).get();
        if (existingGate) pendingGates.push(existingGate);
      }

      awaitingApprovalCount += 1;
      results.push({
        cascadeId: cas.id,
        clipId: cas.clipId,
        clipTitle,
        outcome: "prepared_awaiting_approval",
        velocityScore,
        preparedWaveIndex: nextIdx,
        uniquenessProfile: mutation?.profile ?? null,
        recommendedSlotLabel: slotLabel,
        approvalGateId: existingGate?.id,
        reason: `Prepared wave ${nextIdx + 1} (${mutation?.profile || "native"}) at ${slotLabel}; paused at ASK gate.`,
      });
    } else {
      results.push({
        cascadeId: cas.id,
        clipId: cas.clipId,
        clipTitle,
        outcome: "prepared",
        velocityScore,
        preparedWaveIndex: nextIdx,
        uniquenessProfile: mutation?.profile ?? null,
        recommendedSlotLabel: slotLabel,
        reason: `Prepared wave ${nextIdx + 1} (${mutation?.profile || "native"}) at ${slotLabel}.`,
      });
    }
  }

  writeAuditLog({
    actor,
    action: "wave_cascade_tick_completed",
    entityType: "wave_cascade",
    entityId: input?.cascadeId || "all",
    status: awaitingApprovalCount > 0 ? "awaiting_approval" : "executed",
    details: {
      checkedCount: targets.length,
      preparedCount,
      awaitingApprovalCount,
      pausedBySentinelCount,
      haltedCount,
      userId: userId ?? null,
    },
  });

  return {
    checkedCount: targets.length,
    preparedCount,
    awaitingApprovalCount,
    pausedBySentinelCount,
    haltedCount,
    results,
    executedAt: now,
  };
}

export function getFleetAutomationStatus(): FleetAutomationStatusResponse {
  const sched = jobScheduler.getStatus();
  const recentJobs = jobQueue
    .listJobs(50)
    .filter((j) => j.jobType === "wave_cascade_tick" || j.jobType === "channel_sentinel_scan")
    .slice(0, 12);
  const cascades = db.select().from(waveCascades).all();
  const activeCascadesCount = cascades.filter(
    (c) => !["completed", "halted"].includes(c.status)
  ).length;
  const sentinelPausedCascadesCount = cascades.filter((c) => c.status === "evaluating").length;
  const throttledChannelsCount = getThrottledChannelIds().size;

  return {
    schedulerRunning: sched.running,
    schedules: sched.schedules.filter(
      (s) => s.jobType === "wave_cascade_tick" || s.jobType === "channel_sentinel_scan"
    ),
    recentJobs,
    activeCascadesCount,
    throttledChannelsCount,
    sentinelPausedCascadesCount,
  };
}

export function registerFleetOpsJobHandlers(): void {
  if (fleetOpsJobsRegistered) return;
  fleetOpsJobsRegistered = true;

  jobQueue.registerHandler("wave_cascade_tick", async (payload) => {
    const cascadeId = typeof payload.cascadeId === "string" ? payload.cascadeId : undefined;
    const report = runWaveCascadeTick(
      { cascadeId, forceEvaluate: false, requestLivePublish: true },
      "scheduler"
    );
    return {
      checkedCount: report.checkedCount,
      preparedCount: report.preparedCount,
      awaitingApprovalCount: report.awaitingApprovalCount,
      pausedBySentinelCount: report.pausedBySentinelCount,
    };
  });

  jobQueue.registerHandler("channel_sentinel_scan", async (payload) => {
    const channelId = typeof payload.channelId === "string" ? payload.channelId : undefined;
    const scan = runScheduledChannelSentinelScan({ channelId }, "scheduler");
    return {
      checkedChannels: scan.report.snapshots.length,
      throttledChannels: scan.throttledChannelIds.length,
      pausedCascades: scan.pausedCascadeIds.length,
    };
  });
}
