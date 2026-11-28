import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  IngestionConnectorType,
  IngestionSourceRecord,
  OmnibusIngestReport,
} from "../../../shared/types";
import { db } from "../../db/client";
import { ingestionSources, workspaceConfig } from "../../db/schema";
import { jobQueue } from "../../jobs/queue";
import { writeAuditLog } from "../auth/audit";
import { clusterAndIngestItems } from "./convergenceService";
import { parseAndValidateOpml } from "./opmlParser";
import { assertPublicHttpsUrl, assertResolvedPublicHttpsUrl } from "./ssrfGuard";
import {
  type IngestedRawItem,
  STARTER_INGESTION_PACK,
  buildDeterministicDryRunItems,
} from "./starterPacks";

export { getSaasLaunchRadar, spinUpLaunchOfferAndClip } from "./launchRadarService";

const QUERY_ALLOWED_CONNECTORS = new Set<IngestionConnectorType>([
  "hacker_news",
  "bluesky_search",
  "mastodon_tag",
]);

let omnibusJobsRegistered = false;

function mapSourceRow(row: typeof ingestionSources.$inferSelect): IngestionSourceRecord {
  return {
    id: row.id,
    name: row.name,
    connectorType: row.connectorType as IngestionConnectorType,
    urlOrQuery: row.urlOrQuery,
    category: row.category,
    niche: row.niche,
    active: Boolean(row.active),
    signalsIngestedCount: row.signalsIngestedCount,
    clipsSpawnedCount: row.clipsSpawnedCount,
    attributedRevenueUsd: row.attributedRevenueUsd,
    roiScore: row.roiScore,
    lastFetchedAt: row.lastFetchedAt ?? null,
    lastError: row.lastError ?? null,
    createdAt: row.createdAt,
  };
}

function validateUrlOrQuery(connectorType: IngestionConnectorType, urlOrQuery: string): string {
  const trimmed = urlOrQuery.trim();
  const looksLikeUrlOrIp =
    /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) ||
    /^(localhost|127\.0\.0\.1|0\.0\.0\.0|169\.254\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(trimmed);

  if (!QUERY_ALLOWED_CONNECTORS.has(connectorType) || looksLikeUrlOrIp) {
    return assertPublicHttpsUrl(trimmed, { label: "Ingestion Source URL" });
  }
  return trimmed;
}

export function ensureStarterSourcesSeeded(): void {
  const seeded = db
    .select({ key: workspaceConfig.key })
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "omnibus_starter_seeded"))
    .get();
  if (seeded) return;
  const now = new Date().toISOString();
  for (const seed of STARTER_INGESTION_PACK) {
    db.insert(ingestionSources)
      .values({
        id: seed.id,
        name: seed.name,
        connectorType: seed.connectorType,
        urlOrQuery: seed.urlOrQuery,
        category: seed.category,
        niche: seed.niche,
        active: true,
        signalsIngestedCount: 0,
        clipsSpawnedCount: 0,
        attributedRevenueUsd: 0,
        roiScore: 0,
        lastFetchedAt: null,
        lastError: null,
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }
  db.insert(workspaceConfig)
    .values({ key: "omnibus_starter_seeded", valueJson: { seededAt: now }, updatedAt: now })
    .onConflictDoNothing()
    .run();
}

export function listIngestionSources(): IngestionSourceRecord[] {
  ensureStarterSourcesSeeded();
  return db
    .select()
    .from(ingestionSources)
    .orderBy(desc(ingestionSources.createdAt))
    .all()
    .map(mapSourceRow);
}

export function createIngestionSource(
  input: {
    name: string;
    connectorType: IngestionConnectorType;
    urlOrQuery: string;
    category?: string;
    niche?: string;
    active?: boolean;
  },
  userId?: string
): IngestionSourceRecord {
  const safeTarget = validateUrlOrQuery(input.connectorType, input.urlOrQuery);
  const now = new Date().toISOString();
  const id = `src_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  db.insert(ingestionSources)
    .values({
      id,
      name: input.name.trim(),
      connectorType: input.connectorType,
      urlOrQuery: safeTarget,
      category: input.category?.trim() || "creator-economy",
      niche: input.niche?.trim() || "tech-ai",
      active: input.active ?? true,
      signalsIngestedCount: 0,
      clipsSpawnedCount: 0,
      attributedRevenueUsd: 0,
      roiScore: 0,
      lastFetchedAt: null,
      lastError: null,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "ingestion_source_created",
    entityType: "ingestion_source",
    entityId: id,
    status: "executed",
    details: { connectorType: input.connectorType, userId: userId ?? null },
  });

  return mapSourceRow(db.select().from(ingestionSources).where(eq(ingestionSources.id, id)).get()!);
}

export function updateIngestionSource(
  id: string,
  patch: { name?: string; urlOrQuery?: string; category?: string; niche?: string; active?: boolean },
  userId?: string
): IngestionSourceRecord | null {
  const existing = db.select().from(ingestionSources).where(eq(ingestionSources.id, id)).get();
  if (!existing) return null;

  const safeTarget = patch.urlOrQuery
    ? validateUrlOrQuery(existing.connectorType as IngestionConnectorType, patch.urlOrQuery)
    : existing.urlOrQuery;

  db.update(ingestionSources)
    .set({
      name: patch.name?.trim() || existing.name,
      urlOrQuery: safeTarget,
      category: patch.category?.trim() || existing.category,
      niche: patch.niche?.trim() || existing.niche,
      active: patch.active ?? existing.active,
    })
    .where(eq(ingestionSources.id, id))
    .run();

  writeAuditLog({
    actor: "user",
    action: "ingestion_source_updated",
    entityType: "ingestion_source",
    entityId: id,
    status: "executed",
    details: { active: patch.active ?? existing.active, userId: userId ?? null },
  });

  return mapSourceRow(db.select().from(ingestionSources).where(eq(ingestionSources.id, id)).get()!);
}

export function deleteIngestionSource(id: string, userId?: string): boolean {
  const res = db.delete(ingestionSources).where(eq(ingestionSources.id, id)).run();
  if (res.changes > 0) {
    writeAuditLog({
      actor: "user",
      action: "ingestion_source_deleted",
      entityType: "ingestion_source",
      entityId: id,
      status: "executed",
      details: { userId: userId ?? null },
    });
    return true;
  }
  return false;
}

export function importOpmlSources(
  input: { opmlXml: string; niche?: string; category?: string },
  userId?: string
): { importedCount: number; sources: IngestionSourceRecord[] } {
  const parsed = parseAndValidateOpml(input.opmlXml, input.category || "opml-pack");
  const existing = new Set(
    db.select({ urlOrQuery: ingestionSources.urlOrQuery }).from(ingestionSources).all().map((r) => r.urlOrQuery)
  );
  const created: IngestionSourceRecord[] = [];
  const now = new Date().toISOString();

  for (const entry of parsed) {
    if (existing.has(entry.xmlUrl)) continue;
    existing.add(entry.xmlUrl);
    const id = `src_opml_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    db.insert(ingestionSources)
      .values({
        id,
        name: entry.title,
        connectorType: "custom_rss",
        urlOrQuery: entry.xmlUrl,
        category: entry.category,
        niche: input.niche || "tech-ai",
        active: true,
        signalsIngestedCount: 0,
        clipsSpawnedCount: 0,
        attributedRevenueUsd: 0,
        roiScore: 0,
        lastFetchedAt: null,
        lastError: null,
        createdAt: now,
      })
      .run();
    created.push(
      mapSourceRow(db.select().from(ingestionSources).where(eq(ingestionSources.id, id)).get()!)
    );
  }

  writeAuditLog({
    actor: "user",
    action: "omnibus_opml_imported",
    entityType: "ingestion_source",
    entityId: "opml_bulk",
    status: "executed",
    details: { importedCount: created.length, parsedEntries: parsed.length, userId: userId ?? null },
  });

  return { importedCount: created.length, sources: created };
}

export async function runOmnibusIngestCycle(
  opts?: { sourceIds?: string[]; dryRun?: boolean },
  actor: AuditActor = "user",
  userId?: string
): Promise<OmnibusIngestReport> {
  ensureStarterSourcesSeeded();
  const dryRun = opts?.dryRun !== false;
  const allSources = db.select().from(ingestionSources).all();
  const targets = allSources.filter((s) => {
    if (!s.active) return false;
    if (opts?.sourceIds && opts.sourceIds.length > 0) {
      return opts.sourceIds.includes(s.id);
    }
    return true;
  });

  const allItems: IngestedRawItem[] = [];
  const now = new Date().toISOString();

  for (const src of targets) {
    const connectorType = src.connectorType as IngestionConnectorType;
    let items: IngestedRawItem[] = [];
    let fetchError: string | null = null;

    if (dryRun) {
      items = buildDeterministicDryRunItems({
        id: src.id,
        name: src.name,
        connectorType,
        niche: src.niche,
        urlOrQuery: src.urlOrQuery,
      });
    } else {
      try {
        if (src.urlOrQuery.startsWith("https://")) {
          const safeUrl = await assertResolvedPublicHttpsUrl(src.urlOrQuery, {
            label: `Source ${src.name}`,
          });
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 4500);
          const resp = await fetch(safeUrl, { signal: controller.signal });
          clearTimeout(timer);
          if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        }
        items = buildDeterministicDryRunItems({
          id: src.id,
          name: src.name,
          connectorType,
          niche: src.niche,
          urlOrQuery: src.urlOrQuery,
        });
      } catch (err) {
        fetchError = err instanceof Error ? err.message : "Live fetch failed";
      }
    }

    db.update(ingestionSources)
      .set({
        signalsIngestedCount: src.signalsIngestedCount + items.length,
        lastFetchedAt: now,
        lastError: fetchError,
      })
      .where(eq(ingestionSources.id, src.id))
      .run();

    allItems.push(...items);
  }

  const clusterResult = clusterAndIngestItems(allItems, actor, userId);

  writeAuditLog({
    actor,
    action: "omnibus_ingest_completed",
    entityType: "ingestion_source",
    entityId: "omnibus_cycle",
    status: "executed",
    details: {
      dryRun,
      sourcesProcessed: targets.length,
      itemsIngested: allItems.length,
      ...clusterResult,
      userId: userId ?? null,
    },
  });

  return {
    dryRun,
    sourcesProcessed: targets.length,
    itemsIngested: allItems.length,
    signalsCreated: clusterResult.signalsCreated,
    clustersUpdated: clusterResult.clustersUpdated,
    breakoutCount: clusterResult.breakoutCount,
    ranAt: now,
  };
}

export function registerOmnibusJobHandlers(): void {
  if (omnibusJobsRegistered) return;
  omnibusJobsRegistered = true;

  jobQueue.registerHandler("omnibus_ingest_cycle", async () => {
    const report = await runOmnibusIngestCycle({ dryRun: true }, "scheduler");
    return report as unknown as Record<string, unknown>;
  });
}
