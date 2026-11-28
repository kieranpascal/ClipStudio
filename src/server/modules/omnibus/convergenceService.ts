import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  ConvergenceBadge,
  NarrativeClusterRecord,
} from "../../../shared/types";
import { db } from "../../db/client";
import { narrativeClusters, researchSignals } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import type { IngestedRawItem } from "./starterPacks";

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "for", "to", "in", "on", "of", "with", "by", "vs", "how", "why",
]);

export function normalizeTopicKey(title: string): string {
  const tokens = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  const unique = Array.from(new Set(tokens)).slice(0, 8);
  return unique.join("-") || "general-creator-signal";
}

function resolveBadge(platformCount: number): ConvergenceBadge {
  if (platformCount >= 3) return "breakout_convergence";
  if (platformCount === 2) return "emerging_2x";
  return "single_source";
}

function mapClusterRow(row: typeof narrativeClusters.$inferSelect): NarrativeClusterRecord {
  return {
    id: row.id,
    title: row.title,
    normalizedTopicKey: row.normalizedTopicKey,
    sourceCount: row.sourceCount,
    platforms: Array.isArray(row.platformsJson) ? row.platformsJson : [],
    signalIds: Array.isArray(row.signalIdsJson) ? row.signalIdsJson : [],
    velocityScore: row.velocityScore,
    convergenceBadge: row.convergenceBadge as ConvergenceBadge,
    firstSeenAt: row.firstSeenAt,
    lastSeenAt: row.lastSeenAt,
  };
}

export function listNarrativeClusters(opts?: {
  badge?: ConvergenceBadge;
  limit?: number;
}): NarrativeClusterRecord[] {
  const rows = db
    .select()
    .from(narrativeClusters)
    .orderBy(desc(narrativeClusters.sourceCount), desc(narrativeClusters.velocityScore))
    .all();

  const filtered = opts?.badge
    ? rows.filter((r) => r.convergenceBadge === opts.badge)
    : rows;

  return filtered.slice(0, opts?.limit ?? 40).map(mapClusterRow);
}

export function clusterAndIngestItems(
  items: IngestedRawItem[],
  actor: AuditActor = "user",
  userId?: string
): {
  signalsCreated: number;
  clustersUpdated: number;
  breakoutCount: number;
} {
  const now = new Date().toISOString();
  const existingSignals = db.select().from(researchSignals).all();
  const seenUrls = new Set(existingSignals.map((s) => (s.sourceUrl || "").trim()).filter(Boolean));
  let signalsCreated = 0;
  let clustersUpdated = 0;

  for (const item of items) {
    const topicKey = normalizeTopicKey(item.title);
    const existingCluster = db
      .select()
      .from(narrativeClusters)
      .where(eq(narrativeClusters.normalizedTopicKey, topicKey))
      .get();

    let signalId: string | null = null;
    const canonicalUrl = item.url.trim();

    if (!seenUrls.has(canonicalUrl)) {
      seenUrls.add(canonicalUrl);
      signalId = `sig_obs_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
      const baseVelocity = Math.min(99, Math.max(40, item.velocityScore));

      db.insert(researchSignals)
        .values({
          id: signalId,
          signalType: item.connectorType === "platform_changelog" ? "industry_news" : "trend_pulse",
          niche: item.niche,
          title: item.title,
          sourceName: item.sourceName,
          sourceUrl: canonicalUrl,
          score: baseVelocity,
          estRpmUsd: item.estLtvUsd ? Number((item.estLtvUsd * 0.12).toFixed(2)) : 14.5,
          payloadJson: {
            sourceId: item.sourceId,
            connectorType: item.connectorType,
            topicKey,
            isLaunchCandidate: Boolean(item.isLaunchCandidate),
            estRecurringCommissionPct: item.estRecurringCommissionPct ?? null,
            estLtvUsd: item.estLtvUsd ?? null,
          },
          pinned: baseVelocity >= 88,
          status: "active",
          createdAt: now,
        })
        .run();
      signalsCreated += 1;
    } else {
      const matched = existingSignals.find((s) => (s.sourceUrl || "").trim() === canonicalUrl);
      signalId = matched?.id ?? null;
    }

    const platformTag = item.connectorType;
    if (existingCluster) {
      const prevPlatforms = Array.isArray(existingCluster.platformsJson)
        ? existingCluster.platformsJson
        : [];
      const nextPlatforms = Array.from(new Set([...prevPlatforms, platformTag]));
      const prevSignals = Array.isArray(existingCluster.signalIdsJson)
        ? existingCluster.signalIdsJson
        : [];
      const nextSignals = signalId
        ? Array.from(new Set([...prevSignals, signalId]))
        : prevSignals;
      const badge = resolveBadge(nextPlatforms.length);
      const nextVelocity = Math.min(
        99,
        Math.round(Math.max(existingCluster.velocityScore, item.velocityScore) + (nextPlatforms.length - 1) * 3)
      );

      db.update(narrativeClusters)
        .set({
          sourceCount: nextPlatforms.length,
          platformsJson: nextPlatforms,
          signalIdsJson: nextSignals,
          velocityScore: nextVelocity,
          convergenceBadge: badge,
          lastSeenAt: now,
        })
        .where(eq(narrativeClusters.id, existingCluster.id))
        .run();
      clustersUpdated += 1;
    } else {
      const clusterId = `nc_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
      db.insert(narrativeClusters)
        .values({
          id: clusterId,
          title: item.title,
          normalizedTopicKey: topicKey,
          sourceCount: 1,
          platformsJson: [platformTag],
          signalIdsJson: signalId ? [signalId] : [],
          velocityScore: item.velocityScore,
          convergenceBadge: "single_source",
          firstSeenAt: now,
          lastSeenAt: now,
        })
        .run();
      clustersUpdated += 1;
    }
  }

  const breakoutCount = db
    .select()
    .from(narrativeClusters)
    .where(eq(narrativeClusters.convergenceBadge, "breakout_convergence"))
    .all().length;

  writeAuditLog({
    actor,
    action: "narrative_convergence_updated",
    entityType: "narrative_cluster",
    entityId: "omnibus_bus",
    status: "executed",
    details: { signalsCreated, clustersUpdated, breakoutCount, userId: userId ?? null },
  });

  return { signalsCreated, clustersUpdated, breakoutCount };
}
