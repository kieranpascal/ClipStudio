import { desc } from "drizzle-orm";
import type {
  NetMarginLedgerClipRow,
  NetMarginLedgerMissionRow,
  NetMarginLedgerResponse,
} from "../../../shared/types";
import { db } from "../../db/client";
import { attributionEvents, auditLogs, clips, missions } from "../../db/schema";

interface SpendAcc {
  computeUsd: number;
  mediaUsd: number;
}

function addSpend(map: Map<string, SpendAcc>, key: string, computeUsd: number, mediaUsd: number): void {
  const prev = map.get(key) || { computeUsd: 0, mediaUsd: 0 };
  map.set(key, {
    computeUsd: prev.computeUsd + computeUsd,
    mediaUsd: prev.mediaUsd + mediaUsd,
  });
}

function computeMarginPct(revenue: number, totalSpend: number): number {
  if (revenue > 0) {
    return Number((((revenue - totalSpend) / revenue) * 100).toFixed(1));
  }
  return totalSpend > 0 ? -100 : 100;
}

export function getNetMarginLedger(opts?: { days?: number }): NetMarginLedgerResponse {
  const days = Math.max(1, Math.min(365, opts?.days ?? 30));
  const cutoffIso = new Date(Date.now() - days * 86_400_000).toISOString();

  const realEvents = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((e) => !e.isSimulated && e.occurredAt >= cutoffIso);

  const revenueByClip = new Map<string, number>();
  let totalRealRevenueUsd = 0;

  for (const ev of realEvents) {
    const signedAmount =
      ev.eventType === "refund_clawback"
        ? -Math.abs(Number(ev.amountUsd || 0))
        : Number(ev.amountUsd || 0);
    totalRealRevenueUsd += signedAmount;
    if (ev.clipId) {
      revenueByClip.set(ev.clipId, (revenueByClip.get(ev.clipId) || 0) + signedAmount);
    }
  }

  const logs = db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(1000)
    .all()
    .filter((r) => r.createdAt >= cutoffIso);

  const spendByClip = new Map<string, SpendAcc>();
  const spendByMission = new Map<string, SpendAcc>();
  let totalComputeSpendUsd = 0;
  let totalPaidMediaSpendUsd = 0;
  let unattributedComputeSpendUsd = 0;
  let roiThrottlerSavingsUsd = 0;
  let throttledLocalDecisionsCount = 0;

  for (const row of logs) {
    const details = (row.detailsJson || {}) as Record<string, unknown>;
    const clipId =
      typeof details.clipId === "string"
        ? details.clipId
        : row.entityType === "clip" && row.entityId
          ? row.entityId
          : null;
    const missionId =
      typeof details.missionId === "string"
        ? details.missionId
        : row.entityType === "mission" && row.entityId
          ? row.entityId
          : null;

    if (row.action === "ai_router_completion") {
      const cost = typeof details.estCostUsd === "number" ? details.estCostUsd : 0;
      totalComputeSpendUsd += cost;
      if (clipId) addSpend(spendByClip, clipId, cost, 0);
      else unattributedComputeSpendUsd += cost;
      if (missionId) addSpend(spendByMission, missionId, cost, 0);
    } else if (row.action === "ai_lab_paid_generation") {
      const cost = typeof details.estCostUsd === "number" ? details.estCostUsd : 0;
      totalPaidMediaSpendUsd += cost;
      if (clipId) addSpend(spendByClip, clipId, 0, cost);
      if (missionId) addSpend(spendByMission, missionId, 0, cost);
    } else if (row.action === "roi_compute_route_decision") {
      const saved = typeof details.estMarginSavedUsd === "number" ? details.estMarginSavedUsd : 0;
      roiThrottlerSavingsUsd += saved;
      if (details.routedTier === "windows-pc-local" || details.routedTier === "manual-free") {
        throttledLocalDecisionsCount += 1;
      }
    }
  }

  const clipRows = db.select().from(clips).orderBy(desc(clips.views)).all();
  const byClip: NetMarginLedgerClipRow[] = clipRows
    .map((clip) => {
      const rev = Number((revenueByClip.get(clip.id) || 0).toFixed(2));
      const sp = spendByClip.get(clip.id) || { computeUsd: 0, mediaUsd: 0 };
      const computeSpendUsd = Number(sp.computeUsd.toFixed(4));
      const paidMediaSpendUsd = Number(sp.mediaUsd.toFixed(4));
      const totalClipSpend = computeSpendUsd + paidMediaSpendUsd;
      const netProfitUsd = Number((rev - totalClipSpend).toFixed(2));
      return {
        clipId: clip.id,
        title: clip.title,
        niche: clip.niche,
        views: clip.views,
        realRevenueUsd: rev,
        computeSpendUsd,
        paidMediaSpendUsd,
        netProfitUsd,
        netMarginPct: computeMarginPct(rev, totalClipSpend),
      };
    })
    .sort((a, b) => {
      if (b.netProfitUsd !== a.netProfitUsd) return b.netProfitUsd - a.netProfitUsd;
      return b.views - a.views;
    })
    .slice(0, 25);

  const missionRows = db.select().from(missions).orderBy(desc(missions.createdAt)).limit(15).all();
  const byMission: NetMarginLedgerMissionRow[] = missionRows.map((m) => {
    const rev = Number((m.activeClipId ? revenueByClip.get(m.activeClipId) || 0 : 0).toFixed(2));
    const directSp = spendByMission.get(m.id) || { computeUsd: 0, mediaUsd: 0 };
    const clipSp = m.activeClipId ? spendByClip.get(m.activeClipId) : undefined;
    const computeSpendUsd = Number((directSp.computeUsd + (clipSp?.computeUsd || 0)).toFixed(4));
    const paidMediaSpendUsd = Number((directSp.mediaUsd + (clipSp?.mediaUsd || 0)).toFixed(4));
    const totalMissionSpend = computeSpendUsd + paidMediaSpendUsd;
    const netProfitUsd = Number((rev - totalMissionSpend).toFixed(2));
    return {
      missionId: m.id,
      prompt: m.prompt,
      activeClipId: m.activeClipId,
      status: m.status,
      realRevenueUsd: rev,
      computeSpendUsd,
      paidMediaSpendUsd,
      netProfitUsd,
      netMarginPct: computeMarginPct(rev, totalMissionSpend),
    };
  });

  const roundedRev = Number(totalRealRevenueUsd.toFixed(2));
  const roundedCompute = Number(totalComputeSpendUsd.toFixed(4));
  const roundedMedia = Number(totalPaidMediaSpendUsd.toFixed(4));
  const totalSpendUsd = Number((roundedCompute + roundedMedia).toFixed(4));
  const totalNetProfitUsd = Number((roundedRev - totalSpendUsd).toFixed(2));

  return {
    days,
    generatedAt: new Date().toISOString(),
    isRealSqliteData: true,
    summary: {
      totalRealRevenueUsd: roundedRev,
      totalComputeSpendUsd: roundedCompute,
      totalPaidMediaSpendUsd: roundedMedia,
      totalSpendUsd,
      totalNetProfitUsd,
      overallNetMarginPct: computeMarginPct(roundedRev, totalSpendUsd),
      roiThrottlerSavingsUsd: Number(roiThrottlerSavingsUsd.toFixed(4)),
      throttledLocalDecisionsCount,
      unattributedComputeSpendUsd: Number(unattributedComputeSpendUsd.toFixed(4)),
    },
    byClip,
    byMission,
  };
}
