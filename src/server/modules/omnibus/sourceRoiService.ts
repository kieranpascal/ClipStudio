import { desc, eq } from "drizzle-orm";
import type {
  IngestionConnectorType,
  SourceRoiReport,
  SourceRoiRow,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  attributionEvents,
  clips,
  ingestionSources,
  researchSignals,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { ensureStarterSourcesSeeded } from "./connectorsService";

export function computeSourceRoiReport(): SourceRoiReport {
  ensureStarterSourcesSeeded();
  const sources = db.select().from(ingestionSources).orderBy(desc(ingestionSources.createdAt)).all();
  const signals = db.select().from(researchSignals).all();
  const clipRows = db.select().from(clips).all();
  const realEvents = db
    .select()
    .from(attributionEvents)
    .where(eq(attributionEvents.isSimulated, false))
    .all();

  const revByClip = new Map<string, number>();
  for (const ev of realEvents) {
    if (ev.clipId) {
      revByClip.set(ev.clipId, (revByClip.get(ev.clipId) || 0) + Number(ev.amountUsd || 0));
    }
  }

  const signalsBySource = new Map<string, typeof signals>();
  for (const sig of signals) {
    const srcId = (sig.payloadJson as Record<string, unknown> | undefined)?.sourceId;
    if (typeof srcId === "string") {
      const list = signalsBySource.get(srcId) || [];
      list.push(sig);
      signalsBySource.set(srcId, list);
    }
  }

  const rows: SourceRoiRow[] = sources.map((src) => {
    const srcSignals = signalsBySource.get(src.id) || [];
    const sigIds = new Set(srcSignals.map((s) => s.id));
    const matchedClips = clipRows.filter((c) => {
      const tags = Array.isArray(c.tagsJson) ? c.tagsJson : [];
      return tags.some((t) => sigIds.has(String(t))) || (c.sourceUrl && srcSignals.some((s) => s.sourceUrl === c.sourceUrl));
    });
    const spawnedCount = Math.max(src.clipsSpawnedCount, matchedClips.length);
    const clipRevenue = matchedClips.reduce((sum, c) => sum + (revByClip.get(c.id) || 0), 0);
    const attributedRevenueUsd = Number(Math.max(src.attributedRevenueUsd, clipRevenue).toFixed(2));
    const signalsCount = Math.max(src.signalsIngestedCount, srcSignals.length);

    const revenuePerSignalUsd =
      signalsCount > 0 ? Number((attributedRevenueUsd / signalsCount).toFixed(2)) : 0;
    const clipConversionRatePct =
      signalsCount > 0 ? Number(((spawnedCount / signalsCount) * 100).toFixed(1)) : 0;
    const roiScore = Number(
      (revenuePerSignalUsd * 10 + clipConversionRatePct * 0.5 + (spawnedCount > 0 ? 15 : 0)).toFixed(1)
    );
    const isLowRoiNoisy =
      signalsCount >= 1 && spawnedCount === 0 && attributedRevenueUsd === 0;

    if (
      spawnedCount !== src.clipsSpawnedCount ||
      attributedRevenueUsd !== src.attributedRevenueUsd ||
      roiScore !== src.roiScore
    ) {
      db.update(ingestionSources)
        .set({
          clipsSpawnedCount: spawnedCount,
          attributedRevenueUsd,
          roiScore,
        })
        .where(eq(ingestionSources.id, src.id))
        .run();
    }

    return {
      sourceId: src.id,
      name: src.name,
      connectorType: src.connectorType as IngestionConnectorType,
      active: Boolean(src.active),
      signalsIngestedCount: signalsCount,
      clipsSpawnedCount: spawnedCount,
      attributedRevenueUsd,
      revenuePerSignalUsd,
      clipConversionRatePct,
      roiScore,
      isLowRoiNoisy,
    };
  });

  rows.sort((a, b) => b.roiScore - a.roiScore);

  return {
    generatedAt: new Date().toISOString(),
    totalSources: rows.length,
    activeSources: rows.filter((r) => r.active).length,
    lowRoiCount: rows.filter((r) => r.isLowRoiNoisy && r.active).length,
    rows,
  };
}

export function pauseLowRoiSources(
  opts?: { sourceIds?: string[] },
  userId?: string
): { pausedIds: string[]; report: SourceRoiReport } {
  const before = computeSourceRoiReport();
  const candidates = before.rows.filter((r) => {
    if (!r.active) return false;
    if (opts?.sourceIds && opts.sourceIds.length > 0) {
      return opts.sourceIds.includes(r.sourceId);
    }
    return r.isLowRoiNoisy;
  });

  const pausedIds: string[] = [];
  for (const cand of candidates) {
    db.update(ingestionSources)
      .set({ active: false })
      .where(eq(ingestionSources.id, cand.sourceId))
      .run();
    pausedIds.push(cand.sourceId);
  }

  writeAuditLog({
    actor: "user",
    action: "omnibus_low_roi_sources_paused",
    entityType: "ingestion_source",
    entityId: "source_roi_pruner",
    status: "executed",
    details: { pausedCount: pausedIds.length, pausedIds, userId: userId ?? null },
  });

  return {
    pausedIds,
    report: computeSourceRoiReport(),
  };
}
