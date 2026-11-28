import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  CrawlerFeedRecord,
  CrawlerFeedType,
  JobRecord,
} from "../../../shared/types";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import { jobs, researchSignals, workspaceConfig } from "../../db/schema";
import { jobQueue } from "../../jobs/queue";
import { jobScheduler } from "../../jobs/scheduler";
import { writeAuditLog } from "../auth/audit";
import { assertPublicHttpsUrl } from "../omnibus/ssrfGuard";
import { buildDefaultCrawlers, fetchRssEntries } from "./crawlerDefaults";
import { buildInitialSparkline, extractLooseJson } from "./helpers";

const CRAWLERS_CONFIG_KEY = "research_crawlers";

let handlerRegistered = false;

export function loadCrawlers(): CrawlerFeedRecord[] {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, CRAWLERS_CONFIG_KEY))
    .get();

  if (!row) {
    const now = new Date().toISOString();
    const defaults = buildDefaultCrawlers(now);
    saveCrawlers(defaults);
    return defaults;
  }

  const raw = row.valueJson as { feeds?: CrawlerFeedRecord[] };
  return Array.isArray(raw?.feeds) ? raw.feeds : [];
}

function saveCrawlers(feeds: CrawlerFeedRecord[]): void {
  const now = new Date().toISOString();
  db.insert(workspaceConfig)
    .values({
      key: CRAWLERS_CONFIG_KEY,
      valueJson: { feeds },
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: {
        valueJson: { feeds },
        updatedAt: now,
      },
    })
    .run();
}

export function syncCrawlerSchedule(): void {
  const active = loadCrawlers().filter((c) => c.active);
  if (active.length === 0) {
    jobScheduler.setJobInterval("knowledge_crawl", null);
    return;
  }
  const minHours = Math.min(...active.map((c) => Math.max(1, c.cadenceHours)));
  jobScheduler.setJobInterval("knowledge_crawl", minHours * 60 * 60 * 1000);
}

export function listCrawlersWithTelemetry(): {
  crawlers: CrawlerFeedRecord[];
  recentJobs: JobRecord[];
  scheduler: ReturnType<typeof jobScheduler.getStatus>;
} {
  const crawlers = loadCrawlers();
  const jobRows = db
    .select()
    .from(jobs)
    .where(eq(jobs.jobType, "knowledge_crawl"))
    .orderBy(desc(jobs.createdAt))
    .limit(15)
    .all();

  const recentJobs: JobRecord[] = jobRows.map((r) => ({
    id: r.id,
    jobType: "knowledge_crawl",
    payload: r.payloadJson ?? null,
    status: r.status as JobRecord["status"],
    attempts: r.attempts,
    maxAttempts: r.maxAttempts,
    runAfter: r.runAfter,
    result: r.resultJson ?? null,
    errorMessage: r.errorMessage ?? null,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));

  return { crawlers, recentJobs, scheduler: jobScheduler.getStatus() };
}

export function createCrawlerFeed(
  input: {
    name: string;
    feedType: CrawlerFeedType;
    targetUrlOrQuery: string;
    niche?: string;
    platform?: string;
    cadenceHours?: number;
    active?: boolean;
  },
  userId?: string
): CrawlerFeedRecord {
  const targetUrlOrQuery =
    input.feedType === "rss"
      ? assertPublicHttpsUrl(input.targetUrlOrQuery, { label: "Crawler RSS URL" })
      : input.targetUrlOrQuery;
  const now = new Date().toISOString();
  const feed: CrawlerFeedRecord = {
    id: `crawl_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
    name: input.name,
    feedType: input.feedType,
    targetUrlOrQuery,
    niche: input.niche || "tech-ai",
    platform: input.platform || "YouTube Shorts",
    cadenceHours: input.cadenceHours ?? 6,
    active: input.active ?? true,
    lastRunAt: null,
    lastJobId: null,
    lastStatus: "idle",
    lastInsertedCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  const existing = loadCrawlers();
  saveCrawlers([feed, ...existing]);
  syncCrawlerSchedule();

  writeAuditLog({
    actor: "user",
    action: "crawler_feed_created",
    entityType: "workspace_config",
    entityId: feed.id,
    status: "executed",
    details: { name: feed.name, feedType: feed.feedType, userId: userId ?? null },
  });
  return feed;
}

export function updateCrawlerFeed(
  id: string,
  patch: Partial<Pick<CrawlerFeedRecord, "name" | "targetUrlOrQuery" | "niche" | "platform" | "cadenceHours" | "active">>,
  userId?: string
): CrawlerFeedRecord | null {
  const feeds = loadCrawlers();
  const idx = feeds.findIndex((f) => f.id === id);
  if (idx < 0) return null;

  const safeTarget =
    patch.targetUrlOrQuery !== undefined && feeds[idx].feedType === "rss"
      ? assertPublicHttpsUrl(patch.targetUrlOrQuery, { label: "Crawler RSS URL" })
      : patch.targetUrlOrQuery;

  const updated: CrawlerFeedRecord = {
    ...feeds[idx],
    ...patch,
    ...(safeTarget !== undefined ? { targetUrlOrQuery: safeTarget } : {}),
    updatedAt: new Date().toISOString(),
  };
  feeds[idx] = updated;
  saveCrawlers(feeds);
  syncCrawlerSchedule();

  writeAuditLog({
    actor: "user",
    action: "crawler_feed_updated",
    entityType: "workspace_config",
    entityId: id,
    status: "executed",
    details: { patch, userId: userId ?? null },
  });
  return updated;
}

export function deleteCrawlerFeed(id: string, userId?: string): boolean {
  const feeds = loadCrawlers();
  const next = feeds.filter((f) => f.id !== id);
  if (next.length === feeds.length) return false;
  saveCrawlers(next);
  syncCrawlerSchedule();

  writeAuditLog({
    actor: "user",
    action: "crawler_feed_deleted",
    entityType: "workspace_config",
    entityId: id,
    status: "executed",
    details: { userId: userId ?? null },
  });
  return true;
}

export async function runKnowledgeCrawlJob(
  payload: Record<string, unknown>,
  job: JobRecord
): Promise<Record<string, unknown>> {
  const crawlerId = typeof payload.crawlerId === "string" ? payload.crawlerId : null;
  const feeds = loadCrawlers();
  const targets = crawlerId
    ? feeds.filter((f) => f.id === crawlerId)
    : feeds.filter((f) => f.active);

  if (targets.length === 0) {
    return { insertedCount: 0, signalIds: [], message: "No matching active crawlers." };
  }

  const now = new Date().toISOString();
  const insertedSignalIds: string[] = [];

  for (const feed of targets) {
    let entries: Array<{ title: string; link: string | null; hookMechanic: string; score: number }> = [];
    if (feed.feedType === "rss") {
      const rssItems = await fetchRssEntries(feed.targetUrlOrQuery);
      entries = rssItems.map((it, i) => ({
        title: it.title,
        link: it.link,
        hookMechanic: `Summarize RSS release "${it.title.slice(0, 60)}" in a 3-second cold open.`,
        score: 84 - i * 4,
      }));
    }

    if (entries.length === 0) {
      const completion = await generateCopilotCompletion({
        systemPrompt: `Generate 2 crisp creator intelligence signals in JSON { "items": [{ "title", "hookMechanic", "score" }] }.`,
        userPrompt: `Feed "${feed.name}" (${feed.feedType}): ${feed.targetUrlOrQuery} | Niche: ${feed.niche}`,
        fallbackText: JSON.stringify({
          items: [
            {
              title: `[${feed.name}] Fresh Signal: ${feed.targetUrlOrQuery.slice(0, 72)}`,
              hookMechanic: `Open with rapid visual proof referencing "${feed.name}" (${feed.niche}).`,
              score: 85,
            },
            {
              title: `[${feed.name}] Counter-Angle Opportunity (${feed.platform})`,
              hookMechanic: `Contrast top misconception in "${feed.targetUrlOrQuery.slice(0, 48)}" within 2.5s.`,
              score: 80,
            },
          ],
        }),
      });
      const parsed = extractLooseJson<{ items?: Array<Record<string, unknown>> }>(completion.text);
      const rawItems = parsed?.items?.length ? parsed.items.slice(0, 2) : [];
      if (rawItems.length > 0) {
        entries = rawItems.map((it, i) => ({
          title: String(it.title || `${feed.name} Signal #${i + 1}`).slice(0, 180),
          link: feed.feedType === "rss" ? feed.targetUrlOrQuery : null,
          hookMechanic: String(it.hookMechanic || `3-second proof hook for ${feed.niche}`),
          score: Math.max(50, Math.min(98, Number(it.score) || 82)),
        }));
      } else {
        entries = [
          {
            title: `[${feed.name}] Scheduled Crawl Insight (${now.slice(11, 16)} UTC)`,
            link: null,
            hookMechanic: `Proof-first 0-3s hook tailored to ${feed.targetUrlOrQuery.slice(0, 64)}.`,
            score: 83,
          },
        ];
      }
    }

    entries.forEach((entry, idx) => {
      const sigId = `sig_crawl_${Date.now().toString(36)}_${idx}_${crypto.randomBytes(2).toString("hex")}`;
      db.insert(researchSignals)
        .values({
          id: sigId,
          signalType: feed.feedType === "rss" ? "industry_news" : "deep_finding",
          niche: feed.niche,
          title: entry.title,
          sourceName: `Crawler: ${feed.name}`,
          sourceUrl: entry.link,
          score: entry.score,
          estRpmUsd: 9.8,
          payloadJson: {
            crawlerId: feed.id,
            crawlerName: feed.name,
            jobId: job.id,
            platform: feed.platform,
            velocityScore: entry.score,
            gapScore: Math.max(60, entry.score - 4),
            hookMechanic: entry.hookMechanic,
            monetizationFit: `Route ${feed.niche} audience to /lp or /go affiliate offer`,
            sparkline: buildInitialSparkline(entry.score, now),
          },
          pinned: false,
          status: "inbox",
          createdAt: now,
        })
        .run();
      insertedSignalIds.push(sigId);
    });

    feed.lastRunAt = now;
    feed.lastJobId = job.id;
    feed.lastStatus = "completed";
    feed.lastInsertedCount = entries.length;
    feed.updatedAt = now;
  }

  saveCrawlers(feeds);
  writeAuditLog({
    actor: "scheduler",
    action: "crawler_job_completed",
    entityType: "job",
    entityId: job.id,
    status: "executed",
    details: {
      crawlerId,
      insertedCount: insertedSignalIds.length,
      signalIds: insertedSignalIds,
    },
  });

  return {
    crawlerId,
    insertedCount: insertedSignalIds.length,
    signalIds: insertedSignalIds,
  };
}

export function registerResearchJobHandlers(): void {
  if (handlerRegistered) return;
  jobQueue.registerHandler("knowledge_crawl", (payload, job) =>
    runKnowledgeCrawlJob(payload, job)
  );
  handlerRegistered = true;
}

export async function triggerCrawlerRunJob(
  crawlerId: string,
  userId?: string
): Promise<{ job: JobRecord; crawler: CrawlerFeedRecord } | null> {
  registerResearchJobHandlers();
  const feeds = loadCrawlers();
  const target = feeds.find((f) => f.id === crawlerId);
  if (!target) return null;

  const enqueued = jobQueue.enqueue({
    jobType: "knowledge_crawl",
    payload: { crawlerId, trigger: "manual", userId: userId ?? null },
  });

  await jobQueue.pollOnce();

  // Wait briefly for in-process job completion so UI & API callers receive immediate SQLite results.
  const deadline = Date.now() + 4000;
  let latest = jobQueue.getJob(enqueued.id) || enqueued;
  while (
    (latest.status === "queued" || latest.status === "running") &&
    Date.now() < deadline
  ) {
    await new Promise((r) => setTimeout(r, 40));
    latest = jobQueue.getJob(enqueued.id) || latest;
  }

  const updatedCrawler = loadCrawlers().find((f) => f.id === crawlerId) || target;
  return { job: latest, crawler: updatedCrawler };
}
