import fs from "node:fs";
import { desc, eq } from "drizzle-orm";
import type {
  ApprovalGateRecord,
  GlobalSearchEntityType,
  GlobalSearchResponse,
  GlobalSearchResultItem,
  SystemDiagnosticsResponse,
} from "../../../shared/types";
import { checkLmStudioHealth, getComputeConfig } from "../../ai/router";
import { db, dbPath, isWalEnabled } from "../../db/client";
import {
  affiliateOffers,
  approvalGates,
  clips,
  cloakedLinks,
  experiments,
  jobs,
  landingPages,
  missions,
  playbookRules,
} from "../../db/schema";
import { probeFfmpegCapabilities } from "../../render/ffmpegProbe";
import { getEmailSettings } from "../funnels/emailTransport";

function matchesQuery(q: string, ...fields: Array<string | null | undefined>): boolean {
  if (!q) return true;
  const lower = q.toLowerCase();
  return fields.some((f) => (f || "").toLowerCase().includes(lower));
}

export function searchGlobalEntities(rawQuery: string, limit = 25): GlobalSearchResponse {
  const query = rawQuery.trim();
  const perTypeCap = query ? 6 : 3;
  const items: GlobalSearchResultItem[] = [];
  const counts: Record<GlobalSearchEntityType, number> = {
    clip: 0,
    offer: 0,
    cloaked_link: 0,
    landing_page: 0,
    experiment: 0,
    mission: 0,
    playbook_rule: 0,
  };

  const clipRows = db.select().from(clips).orderBy(desc(clips.updatedAt)).all();
  for (const c of clipRows) {
    if (!matchesQuery(query, c.title, c.niche, c.sourcePlatform, c.transcript)) continue;
    counts.clip += 1;
    if (counts.clip <= perTypeCap) {
      items.push({
        id: c.id,
        entityType: "clip",
        title: c.title,
        subtitle: `${c.sourcePlatform} · ${c.durationSec}s · ${c.qaStatus}`,
        badge: "CLIP",
        targetWorkspace: "studio",
        targetSubView: "cut-studio",
      });
    }
  }

  const offerRows = db.select().from(affiliateOffers).orderBy(desc(affiliateOffers.createdAt)).all();
  for (const o of offerRows) {
    if (!matchesQuery(query, o.partnerName, o.offerHook, o.niche, o.couponCode)) continue;
    counts.offer += 1;
    if (counts.offer <= perTypeCap) {
      items.push({
        id: o.id,
        entityType: "offer",
        title: o.partnerName,
        subtitle: `${o.track} · EPC $${o.estEpcUsd.toFixed(2)} · ${o.offerHook.slice(0, 48)}`,
        badge: "OFFER",
        targetWorkspace: "affiliates",
        targetSubView: "vault",
      });
    }
  }

  const linkRows = db.select().from(cloakedLinks).orderBy(desc(cloakedLinks.createdAt)).all();
  for (const l of linkRows) {
    if (!matchesQuery(query, l.slug, l.label)) continue;
    counts.cloaked_link += 1;
    if (counts.cloaked_link <= perTypeCap) {
      items.push({
        id: l.id,
        entityType: "cloaked_link",
        title: `/go/${l.slug}`,
        subtitle: `${l.label} · ${l.clickCount} clicks`,
        badge: "/GO LINK",
        targetWorkspace: "affiliates",
        targetSubView: "cloaker",
      });
    }
  }

  const lpRows = db.select().from(landingPages).orderBy(desc(landingPages.createdAt)).all();
  for (const p of lpRows) {
    if (!matchesQuery(query, p.slug, p.headline, p.leadMagnetTitle, p.niche)) continue;
    counts.landing_page += 1;
    if (counts.landing_page <= perTypeCap) {
      items.push({
        id: p.id,
        entityType: "landing_page",
        title: `/lp/${p.slug}`,
        subtitle: `${p.headline} · ${p.niche || "general"}`,
        badge: "/LP PAGE",
        targetWorkspace: "affiliates",
        targetSubView: "bridge",
      });
    }
  }

  const expRows = db.select().from(experiments).orderBy(desc(experiments.createdAt)).all();
  for (const e of expRows) {
    if (!matchesQuery(query, e.name, e.stage, e.strategy, e.niche)) continue;
    counts.experiment += 1;
    if (counts.experiment <= perTypeCap) {
      items.push({
        id: e.id,
        entityType: "experiment",
        title: e.name,
        subtitle: `${e.stage} · ${e.strategy} · ${e.status}`,
        badge: "EXPERIMENT",
        targetWorkspace: "experiments",
      });
    }
  }

  const missionRows = db.select().from(missions).orderBy(desc(missions.updatedAt)).all();
  for (const m of missionRows) {
    if (!matchesQuery(query, m.prompt, m.nicheFocus, m.status)) continue;
    counts.mission += 1;
    if (counts.mission <= perTypeCap) {
      items.push({
        id: m.id,
        entityType: "mission",
        title: m.prompt.slice(0, 68),
        subtitle: `Stage ${m.currentStageIndex}/12 · ${m.status} · ${m.nicheFocus || "general"}`,
        badge: "MISSION",
        targetWorkspace: "brain",
        targetSubView: "missions",
      });
    }
  }

  const ruleRows = db.select().from(playbookRules).orderBy(desc(playbookRules.updatedAt)).all();
  for (const r of ruleRows) {
    if (!matchesQuery(query, r.ruleText, r.domain, r.niche, r.platform)) continue;
    counts.playbook_rule += 1;
    if (counts.playbook_rule <= perTypeCap) {
      items.push({
        id: r.id,
        entityType: "playbook_rule",
        title: r.ruleText.slice(0, 72),
        subtitle: `${r.domain} · ${r.status} · conf ${Math.round(r.confidenceScore * 100)}%`,
        badge: "SELFMEM",
        targetWorkspace: "brain",
        targetSubView: "playbook",
      });
    }
  }

  return {
    query,
    items: items.slice(0, limit),
    counts,
  };
}

export async function getSystemDiagnostics(): Promise<SystemDiagnosticsResponse> {
  const computeCfg = getComputeConfig();
  const [renderProbe, lmHealth] = await Promise.all([
    probeFfmpegCapabilities(),
    checkLmStudioHealth(computeCfg.lmStudioEndpoint),
  ]);

  let dbSizeBytes = 0;
  try {
    if (dbPath !== ":memory:" && fs.existsSync(dbPath)) {
      dbSizeBytes = fs.statSync(dbPath).size;
      const walPath = `${dbPath}-wal`;
      if (fs.existsSync(walPath)) {
        dbSizeBytes += fs.statSync(walPath).size;
      }
    }
  } catch {
    dbSizeBytes = 0;
  }

  const emailSettings = getEmailSettings();
  const emailTransportMode: "SANDBOX" | "LIVE" =
    emailSettings.liveEmailSendingEnabled && emailSettings.provider !== "sandbox"
      ? "LIVE"
      : "SANDBOX";

  const jobRows = db.select().from(jobs).all();
  const activeJobsCount = jobRows.filter((j) => j.status === "running").length;
  const queuedJobsCount = jobRows.filter((j) => j.status === "queued").length;

  const pendingGateRows = db
    .select()
    .from(approvalGates)
    .where(eq(approvalGates.status, "pending"))
    .orderBy(desc(approvalGates.createdAt))
    .limit(10)
    .all();

  const pendingApprovals: ApprovalGateRecord[] = pendingGateRows.map((g) => ({
    id: g.id,
    missionId: g.missionId,
    copilotThreadId: g.copilotThreadId,
    toolName: g.toolName,
    toolArgs: g.toolArgsJson ?? {},
    previewSummary: g.previewSummary,
    estCostUsd: g.estCostUsd,
    status: g.status as ApprovalGateRecord["status"],
    resolvedAt: g.resolvedAt,
    createdAt: g.createdAt,
  }));

  return {
    sqliteWalMode: isWalEnabled(),
    dbSizeBytes,
    dbPath,
    activeEncoder: renderProbe.verifiedEncoder,
    isHardwareAccelerated: renderProbe.isHardwareAccelerated,
    ffmpegAvailable: renderProbe.ffmpegAvailable,
    lmStudioReachable: lmHealth.reachable,
    lmStudioEndpoint: computeCfg.lmStudioEndpoint,
    emailTransportMode,
    emailProvider: emailSettings.provider,
    activeJobsCount,
    queuedJobsCount,
    pendingApprovalsCount: pendingApprovals.length,
    pendingApprovals,
    timestamp: new Date().toISOString(),
  };
}
