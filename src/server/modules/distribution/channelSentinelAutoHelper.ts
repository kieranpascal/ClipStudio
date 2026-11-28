import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  ChannelFleetAccount,
  ChannelSentinelScanReport,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  channelHealthSnapshots,
  clips,
  geoFleetDeployments,
  waveCascades,
} from "../../db/schema";
import type { WaveCascadeWaveRowJson } from "../../db/schema/apexQuantFleet";
import { writeAuditLog } from "../auth/audit";
import { runChannelSentinelCheck } from "./channelSentinelService";
import { listChannelFleet } from "./fleetService";

export function getThrottledChannelIds(): Set<string> {
  const rows = db
    .select()
    .from(channelHealthSnapshots)
    .orderBy(desc(channelHealthSnapshots.checkedAt))
    .all();
  const seen = new Set<string>();
  const throttled = new Set<string>();
  for (const r of rows) {
    if (seen.has(r.channelId)) continue;
    seen.add(r.channelId);
    if (r.status === "throttled_sentinel") {
      throttled.add(r.channelId);
    }
  }
  return throttled;
}

export function findBlockingChannelId(
  cascade: typeof waveCascades.$inferSelect,
  clip: typeof clips.$inferSelect | undefined,
  nextPlatform: string,
  throttledIds: Set<string>,
  fleet: ChannelFleetAccount[]
): string | null {
  if (throttledIds.size === 0) return null;
  if (clip?.assignedChannelId && throttledIds.has(clip.assignedChannelId)) {
    return clip.assignedChannelId;
  }
  const linkedDeployment = db
    .select()
    .from(geoFleetDeployments)
    .where(eq(geoFleetDeployments.waveCascadeId, cascade.id))
    .get();
  if (linkedDeployment && throttledIds.has(linkedDeployment.fleetChannelId)) {
    return linkedDeployment.fleetChannelId;
  }
  const matching = fleet.find(
    (ch) =>
      throttledIds.has(ch.id) &&
      ch.platform.toLowerCase() === nextPlatform.toLowerCase() &&
      (!clip?.activeLocale || ch.locale === clip.activeLocale)
  );
  return matching?.id ?? null;
}

export function runScheduledChannelSentinelScan(
  input?: { channelId?: string; simulatedLatestViews?: number },
  actor: AuditActor = "scheduler",
  userId?: string
): ChannelSentinelScanReport {
  const report = runChannelSentinelCheck(input, actor, userId);
  const throttledChannelIds = report.snapshots
    .filter((s) => s.status === "throttled_sentinel")
    .map((s) => s.channelId);
  const healthyChannelIds = new Set(
    report.snapshots.filter((s) => s.status === "healthy").map((s) => s.channelId)
  );
  const throttledSet = new Set(throttledChannelIds);
  const fleet = listChannelFleet();
  const clipMap = new Map(db.select().from(clips).all().map((c) => [c.id, c]));
  const cascades = db.select().from(waveCascades).all();

  const pausedCascadeIds: string[] = [];
  const resumedCascadeIds: string[] = [];
  const now = new Date().toISOString();

  for (const cas of cascades) {
    if (["completed", "halted"].includes(cas.status)) continue;
    const clip = clipMap.get(cas.clipId);
    const waves = (cas.wavesJson || []) as WaveCascadeWaveRowJson[];
    const nextWave = waves[Math.min(waves.length - 1, cas.currentWaveIndex + 1)];
    const blockedBy = findBlockingChannelId(
      cas,
      clip,
      nextWave?.platform || cas.trialPlatform,
      throttledSet,
      fleet
    );
    if (blockedBy) {
      db.update(waveCascades)
        .set({ status: "evaluating", updatedAt: now })
        .where(eq(waveCascades.id, cas.id))
        .run();
      pausedCascadeIds.push(cas.id);
      writeAuditLog({
        actor,
        action: "channel_sentinel_cascade_paused",
        entityType: "wave_cascade",
        entityId: cas.id,
        status: "executed",
        details: { channelId: blockedBy, userId: userId ?? null },
      });
    } else if (
      cas.status === "evaluating" &&
      clip?.assignedChannelId &&
      healthyChannelIds.has(clip.assignedChannelId)
    ) {
      resumedCascadeIds.push(cas.id);
    }
  }

  return {
    report,
    throttledChannelIds,
    pausedCascadeIds,
    resumedCascadeIds,
    executedAt: now,
  };
}
