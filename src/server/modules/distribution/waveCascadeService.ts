import crypto from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import type {
  AuditActor,
  WaveCascadeActionResult,
  WaveCascadeRecord,
  WaveCascadeStatus,
  WaveCascadeWaveItem,
} from "../../../shared/types";
import { db } from "../../db/client";
import { approvalGates, attributionEvents, clips, waveCascades } from "../../db/schema";
import type { WaveCascadeWaveRowJson } from "../../db/schema/apexQuantFleet";
import { buildUniquenessMutation } from "../../render/uniquenessMutator";
import { writeAuditLog } from "../auth/audit";
import { getConversionHeatmap } from "../experiments/analyticsHeatmapSponsor";

export function pickBestHeatmapSlotLabel(platform: string): string {
  const heatmap = getConversionHeatmap({ mode: "forecast", days: 30, platform });
  const top = heatmap.topSlots[0];
  if (!top) return "Daily 18:00 UTC";
  return `${top.dayLabel} ${top.hourLabel} UTC (score ${top.intensityScore})`;
}

function mapCascadeRow(
  row: typeof waveCascades.$inferSelect,
  clipTitle?: string
): WaveCascadeRecord {
  const waves = (Array.isArray(row.wavesJson) ? row.wavesJson : []) as WaveCascadeWaveItem[];
  return {
    id: row.id,
    clipId: row.clipId,
    clipTitle,
    status: row.status as WaveCascadeStatus,
    trialPlatform: row.trialPlatform,
    evaluationHours: row.evaluationHours,
    velocityThresholdScore: row.velocityThresholdScore,
    currentWaveIndex: row.currentWaveIndex,
    waves,
    uniquenessMutatorEnabled: Boolean(row.uniquenessMutatorEnabled),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listWaveCascades(): WaveCascadeRecord[] {
  const rows = db.select().from(waveCascades).orderBy(desc(waveCascades.updatedAt)).all();
  const clipRows = db.select().from(clips).all();
  const clipTitles = new Map(clipRows.map((c) => [c.id, c.title]));
  return rows.map((r) => mapCascadeRow(r, clipTitles.get(r.clipId)));
}

function isGateApproved(gateId?: string): boolean {
  if (!gateId) return false;
  const gate = db
    .select()
    .from(approvalGates)
    .where(
      and(
        eq(approvalGates.id, gateId),
        inArray(approvalGates.status, ["approved", "edited_approved"])
      )
    )
    .get();
  return Boolean(gate);
}

export function createWaveCascade(
  input: {
    clipId: string;
    trialPlatform?: string;
    evaluationHours?: number;
    velocityThresholdScore?: number;
    uniquenessMutatorEnabled?: boolean;
    livePublish?: boolean;
    approvedGateId?: string;
    gatePreVerified?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): WaveCascadeActionResult {
  const clip = db.select().from(clips).where(eq(clips.id, input.clipId)).get();
  if (!clip) throw new Error("CLIP_NOT_FOUND");

  const mutatorEnabled = input.uniquenessMutatorEnabled !== false;
  const trialPlatform = input.trialPlatform || "Instagram Reels";
  const evaluationHours = input.evaluationHours ?? 4;
  const velocityThresholdScore = input.velocityThresholdScore ?? 60;

  const tkMutator = mutatorEnabled ? buildUniquenessMutation("tiktok_native", 1080, 1920, 30).profile : null;
  const shMutator = mutatorEnabled ? buildUniquenessMutation("shorts_native", 1080, 1920, 30).profile : null;
  const rlMutator = mutatorEnabled ? buildUniquenessMutation("reels_native", 1080, 1920, 30).profile : null;

  const liveRequested = Boolean(input.livePublish);
  const gateApproved =
    liveRequested && (Boolean(input.gatePreVerified) || isGateApproved(input.approvedGateId));
  const now = new Date().toISOString();

  const waves: WaveCascadeWaveRowJson[] = [
    {
      waveIndex: 0,
      label: `Wave 1 · ${trialPlatform} Trial Test`,
      platform: trialPlatform,
      uniquenessProfile: rlMutator,
      recommendedSlotLabel: pickBestHeatmapSlotLabel(trialPlatform),
      status: gateApproved ? "dispatched" : "prepared",
      dispatchedAt: gateApproved ? now : null,
    },
    {
      waveIndex: 1,
      label: "Wave 2 · TikTok Native Cascade (+4h Velocity Gate)",
      platform: "TikTok",
      uniquenessProfile: tkMutator,
      recommendedSlotLabel: pickBestHeatmapSlotLabel("TikTok"),
      status: "pending",
      dispatchedAt: null,
    },
    {
      waveIndex: 2,
      label: "Wave 3 · YouTube Shorts Cascade",
      platform: "YouTube Shorts",
      uniquenessProfile: shMutator,
      recommendedSlotLabel: pickBestHeatmapSlotLabel("YouTube Shorts"),
      status: "pending",
      dispatchedAt: null,
    },
    {
      waveIndex: 3,
      label: "Wave 4 · X / LinkedIn / Threads Expansion",
      platform: "X/Twitter · LinkedIn · Threads",
      uniquenessProfile: null,
      recommendedSlotLabel: pickBestHeatmapSlotLabel("all"),
      status: "pending",
      dispatchedAt: null,
    },
  ];

  const id = `wav_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const status: WaveCascadeStatus = gateApproved ? "wave1_trial" : "draft";

  db.insert(waveCascades)
    .values({
      id,
      clipId: clip.id,
      status,
      trialPlatform,
      evaluationHours,
      velocityThresholdScore,
      currentWaveIndex: 0,
      wavesJson: waves,
      uniquenessMutatorEnabled: mutatorEnabled,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const created = mapCascadeRow(
    db.select().from(waveCascades).where(eq(waveCascades.id, id)).get()!,
    clip.title
  );

  if (liveRequested && !gateApproved) {
    const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    const previewSummary = `Launch LIVE Wave 1 Trial Cascade for "${clip.title}" on ${trialPlatform} (4 waves, uniqueness=${mutatorEnabled})`;
    db.insert(approvalGates)
      .values({
        id: gateId,
        missionId: null,
        copilotThreadId: null,
        toolName: "create_wave_cascade",
        toolArgsJson: {
          cascadeId: id,
          clipId: clip.id,
          trialPlatform,
          livePublish: true,
        },
        previewSummary,
        estCostUsd: 0,
        status: "pending",
        resolvedAt: null,
        createdAt: now,
      })
      .run();

    writeAuditLog({
      actor,
      action: "approval_gate_created",
      entityType: "approval_gate",
      entityId: gateId,
      status: "awaiting_approval",
      details: { toolName: "create_wave_cascade", cascadeId: id, clipId: clip.id, userId: userId ?? null },
    });

    return {
      status: "awaiting_approval",
      cascade: created,
      approvalGate: {
        id: gateId,
        toolName: "create_wave_cascade",
        previewSummary,
        status: "pending",
      },
    };
  }

  writeAuditLog({
    actor,
    action: "wave_cascade_created",
    entityType: "wave_cascade",
    entityId: id,
    status: "executed",
    details: { clipId: clip.id, status, mutatorEnabled, userId: userId ?? null },
  });

  return { status: "created", cascade: created };
}

export function computeClipVelocityScore(clip: typeof clips.$inferSelect): number {
  const clicks = db
    .select()
    .from(attributionEvents)
    .where(eq(attributionEvents.clipId, clip.id))
    .all()
    .filter((e) => !e.isSimulated && e.eventType === "link_click").length;

  const hookGrade = (clip.hookGradeJson || {}) as Record<string, unknown>;
  const hookScore = typeof hookGrade.overallScore === "number" ? hookGrade.overallScore : 72;
  const outlierBoost = Math.min(25, (clip.outlierMultiplier ?? 1.2) * 8);
  const viewScore = Math.min(35, Math.log10(Math.max(10, clip.views || 100)) * 7);
  const clickBoost = Math.min(15, clicks * 2.5);
  return Math.round(Math.min(100, hookScore * 0.35 + outlierBoost + viewScore + clickBoost));
}

export function evaluateAndAdvanceWaveCascade(
  id: string,
  input: {
    observedVelocityScore?: number;
    liveDispatch?: boolean;
    approvedGateId?: string;
    gatePreVerified?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): WaveCascadeActionResult {
  const row = db.select().from(waveCascades).where(eq(waveCascades.id, id)).get();
  if (!row) throw new Error("WAVE_CASCADE_NOT_FOUND");
  const clip = db.select().from(clips).where(eq(clips.id, row.clipId)).get();
  if (!clip) throw new Error("CLIP_NOT_FOUND");

  const waves = [...((row.wavesJson || []) as WaveCascadeWaveRowJson[])];
  const velocityScore =
    typeof input.observedVelocityScore === "number"
      ? input.observedVelocityScore
      : computeClipVelocityScore(clip);

  const now = new Date().toISOString();
  if (velocityScore < row.velocityThresholdScore) {
    const haltedWaves = waves.map((w, idx) =>
      idx > row.currentWaveIndex ? { ...w, status: "halted" as const } : w
    );
    db.update(waveCascades)
      .set({ status: "halted", wavesJson: haltedWaves, updatedAt: now })
      .where(eq(waveCascades.id, id))
      .run();

    writeAuditLog({
      actor,
      action: "wave_cascade_halted",
      entityType: "wave_cascade",
      entityId: id,
      status: "executed",
      details: { velocityScore, threshold: row.velocityThresholdScore, userId: userId ?? null },
    });

    return {
      status: "halted",
      velocityScore,
      cascade: mapCascadeRow(
        db.select().from(waveCascades).where(eq(waveCascades.id, id)).get()!,
        clip.title
      ),
    };
  }

  const nextIdx = Math.min(waves.length - 1, row.currentWaveIndex + 1);
  const liveDispatch = Boolean(input.liveDispatch);
  const gateApproved =
    liveDispatch && (Boolean(input.gatePreVerified) || isGateApproved(input.approvedGateId));

  if (liveDispatch && !gateApproved) {
    const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    const targetWave = waves[nextIdx];
    const previewSummary = `Dispatch LIVE ${targetWave?.label || "Next Wave"} for "${clip.title}" (velocity ${velocityScore}/${row.velocityThresholdScore})`;
    db.insert(approvalGates)
      .values({
        id: gateId,
        missionId: null,
        copilotThreadId: null,
        toolName: "create_wave_cascade",
        toolArgsJson: { cascadeId: id, clipId: clip.id, liveDispatch: true },
        previewSummary,
        estCostUsd: 0,
        status: "pending",
        resolvedAt: null,
        createdAt: now,
      })
      .run();

    writeAuditLog({
      actor,
      action: "approval_gate_created",
      entityType: "approval_gate",
      entityId: gateId,
      status: "awaiting_approval",
      details: { toolName: "create_wave_cascade", cascadeId: id, nextWaveIndex: nextIdx, userId: userId ?? null },
    });

    return {
      status: "awaiting_approval",
      velocityScore,
      cascade: mapCascadeRow(row, clip.title),
      approvalGate: {
        id: gateId,
        toolName: "create_wave_cascade",
        previewSummary,
        status: "pending",
      },
    };
  }

  if (waves[row.currentWaveIndex]?.status === "prepared") {
    waves[row.currentWaveIndex] = {
      ...waves[row.currentWaveIndex],
      status: "dispatched",
      dispatchedAt: now,
    };
  }
  if (waves[nextIdx]) {
    waves[nextIdx] = {
      ...waves[nextIdx],
      status: gateApproved ? "dispatched" : "prepared",
      dispatchedAt: gateApproved ? now : null,
    };
  }

  const allDone = nextIdx >= waves.length - 1;
  const nextStatus: WaveCascadeStatus = allDone ? "completed" : "cascading";
  db.update(waveCascades)
    .set({
      status: nextStatus,
      currentWaveIndex: nextIdx,
      wavesJson: waves,
      updatedAt: now,
    })
    .where(eq(waveCascades.id, id))
    .run();

  writeAuditLog({
    actor,
    action: "wave_cascade_advanced",
    entityType: "wave_cascade",
    entityId: id,
    status: "executed",
    details: { velocityScore, nextWaveIndex: nextIdx, nextStatus, userId: userId ?? null },
  });

  return {
    status: allDone ? "completed" : "advanced",
    velocityScore,
    cascade: mapCascadeRow(
      db.select().from(waveCascades).where(eq(waveCascades.id, id)).get()!,
      clip.title
    ),
  };
}
