import crypto from "node:crypto";
import { desc } from "drizzle-orm";
import type {
  AuditActor,
  ChannelHealthSnapshotRecord,
  ChannelSentinelReport,
  ChannelSentinelStatus,
} from "../../../shared/types";
import { db } from "../../db/client";
import { channelHealthSnapshots, clips } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { listChannelFleet, updateChannelInFleet } from "./fleetService";

function mapSnapshotRow(
  row: typeof channelHealthSnapshots.$inferSelect,
  channelName?: string
): ChannelHealthSnapshotRecord {
  return {
    id: row.id,
    channelId: row.channelId,
    channelName,
    platform: row.platform,
    rollingAvgViews: Math.round(row.rollingAvgViews),
    latestClipViews: Math.round(row.latestClipViews),
    floorDropPct: Number(row.floorDropPct.toFixed(1)),
    status: row.status as ChannelSentinelStatus,
    autoThrottleFactor: Number(row.autoThrottleFactor.toFixed(2)),
    recommendedAction: row.recommendedAction,
    checkedAt: row.checkedAt,
  };
}

export function listChannelHealthSnapshots(): ChannelSentinelReport {
  const fleet = listChannelFleet();
  const nameMap = new Map(fleet.map((c) => [c.id, c.name]));
  const rows = db
    .select()
    .from(channelHealthSnapshots)
    .orderBy(desc(channelHealthSnapshots.checkedAt))
    .all();

  const latestByChannel = new Map<string, ChannelHealthSnapshotRecord>();
  for (const r of rows) {
    if (!latestByChannel.has(r.channelId)) {
      latestByChannel.set(r.channelId, mapSnapshotRow(r, nameMap.get(r.channelId)));
    }
  }

  const snapshots = Array.from(latestByChannel.values());
  return {
    snapshots,
    historyCount: rows.length,
    summary: {
      healthyCount: snapshots.filter((s) => s.status === "healthy").length,
      watchCount: snapshots.filter((s) => s.status === "watch").length,
      throttledCount: snapshots.filter((s) => s.status === "throttled_sentinel").length,
    },
  };
}

export function runChannelSentinelCheck(
  input?: { channelId?: string; simulatedLatestViews?: number },
  actor: AuditActor = "user",
  userId?: string
): ChannelSentinelReport {
  const fleet = listChannelFleet();
  const allClips = db.select().from(clips).orderBy(desc(clips.updatedAt)).all();
  const now = new Date().toISOString();

  const targets = input?.channelId
    ? fleet.filter((c) => c.id === input.channelId)
    : fleet;

  for (const ch of targets) {
    const channelClips = allClips.filter(
      (c) =>
        c.assignedChannelId === ch.id ||
        c.activeLocale === ch.locale ||
        c.sourcePlatform.toLowerCase() === ch.platform.toLowerCase()
    );
    const sampleClips = channelClips.length > 0 ? channelClips : allClips;

    const avgFromClips =
      sampleClips.length > 0
        ? sampleClips.reduce((s, c) => s + Math.max(100, c.views || 0), 0) / sampleClips.length
        : 2500;
    const baselineFromField =
      sampleClips.find((c) => (c.channelBaselineViews ?? 0) > 0)?.channelBaselineViews ?? 0;
    const rollingAvgViews = Math.max(500, baselineFromField || avgFromClips);

    const latestClipViews =
      typeof input?.simulatedLatestViews === "number" &&
      (!input.channelId || input.channelId === ch.id)
        ? input.simulatedLatestViews
        : sampleClips[0]?.views ?? rollingAvgViews;

    const rawDropPct =
      rollingAvgViews > 0
        ? Math.max(0, ((rollingAvgViews - latestClipViews) / rollingAvgViews) * 100)
        : 0;
    const floorDropPct = Number(Math.min(100, rawDropPct).toFixed(1));

    let status: ChannelSentinelStatus = "healthy";
    let autoThrottleFactor = 1.0;
    let recommendedAction = "Reach healthy against rolling baseline; maintain current cadence.";

    if (floorDropPct >= 55) {
      status = "throttled_sentinel";
      autoThrottleFactor = 0.5;
      recommendedAction =
        "Shadowban/throttle risk (>=55% floor drop): cut posting cadence 0.5x for 48h, strip link-in-bio keywords, run Perceptual Uniqueness Mutator + fresh audio hook.";
      updateChannelInFleet(
        ch.id,
        {
          healthScore: Math.max(35, Math.round(100 - floorDropPct * 0.7)),
          dailyPostCap: Math.max(1, Math.floor(ch.dailyPostCap * 0.5)),
        },
        actor,
        userId
      );
      writeAuditLog({
        actor,
        action: "channel_sentinel_alert",
        entityType: "channel",
        entityId: ch.id,
        status: "executed",
        details: {
          platform: ch.platform,
          rollingAvgViews: Math.round(rollingAvgViews),
          latestClipViews: Math.round(latestClipViews),
          floorDropPct,
          autoThrottleFactor,
          userId: userId ?? null,
        },
      });
    } else if (floorDropPct >= 30) {
      status = "watch";
      autoThrottleFactor = 0.75;
      recommendedAction =
        "Mild reach softening (30-54% drop): reduce cadence 0.75x and test 2 new Trial Reel hooks before scaling.";
    }

    const snapId = `chs_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    db.insert(channelHealthSnapshots)
      .values({
        id: snapId,
        channelId: ch.id,
        platform: ch.platform,
        rollingAvgViews: Math.round(rollingAvgViews),
        latestClipViews: Math.round(latestClipViews),
        floorDropPct,
        status,
        autoThrottleFactor,
        recommendedAction,
        checkedAt: now,
      })
      .run();
  }

  writeAuditLog({
    actor,
    action: "channel_sentinel_check_completed",
    entityType: "fleet",
    entityId: input?.channelId || "all",
    status: "executed",
    details: { checkedCount: targets.length, userId: userId ?? null },
  });

  return listChannelHealthSnapshots();
}
