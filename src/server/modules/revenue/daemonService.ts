import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  DaemonRunRecord,
  MoneyDaemonCadence,
  MoneyDaemonConfig,
} from "../../../shared/types";
import { getMonthlySpendUsd } from "../../ai/router";
import { db } from "../../db/client";
import {
  approvalGates,
  daemonRuns,
  landingPages,
  workspaceConfig,
} from "../../db/schema";
import { jobQueue } from "../../jobs/queue";
import { jobScheduler } from "../../jobs/scheduler";
import { writeAuditLog } from "../auth/audit";
import { createClipRecord } from "../clips/service";
import { createLandingPage } from "../funnels/pagesService";
import {
  generateTrialReelHooks,
  runCompliancePreflight,
} from "../studio/studioAiService";
import { createDmTrigger } from "./dmTriggerService";
import { computeEvMatrix } from "./evMatrixService";
import { generateLeadMagnet } from "./leadMagnetService";
import { runPersonaPanel } from "./personaPanelService";
import { runRevenueWatchdog } from "./watchdogService";

const DEFAULT_DAEMON_CONFIG: MoneyDaemonConfig = {
  enabled: false,
  cadence: "daily",
  maxDailyRuns: 3,
  dailyCloudSpendCapUsd: 2.0,
  autonomyLevel: "draft_and_ask",
  targetNiches: [],
  minEvThresholdUsd: 15,
  updatedAt: new Date(0).toISOString(),
};

const CADENCE_INTERVAL_MS: Record<MoneyDaemonCadence, number> = {
  hourly: 60 * 60 * 1000,
  every_6h: 6 * 60 * 60 * 1000,
  daily: 24 * 60 * 60 * 1000,
};

function mapDaemonRunRow(row: typeof daemonRuns.$inferSelect): DaemonRunRecord {
  return {
    id: row.id,
    triggerSource: row.triggerSource as DaemonRunRecord["triggerSource"],
    status: row.status as DaemonRunRecord["status"],
    selectedPlay: row.selectedPlayJson ?? null,
    createdEntities: row.createdEntitiesJson ?? null,
    personaScore: row.personaScore ?? null,
    complianceScore: row.complianceScore ?? null,
    estCloudCostUsd: row.estCloudCostUsd,
    summary: row.summary,
    createdAt: row.createdAt,
  };
}

export function getDaemonConfig(): MoneyDaemonConfig {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "money_daemon_policy"))
    .get();
  const raw = (row?.valueJson || {}) as Partial<MoneyDaemonConfig>;
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_DAEMON_CONFIG.enabled,
    cadence:
      raw.cadence === "hourly" || raw.cadence === "every_6h" || raw.cadence === "daily"
        ? raw.cadence
        : DEFAULT_DAEMON_CONFIG.cadence,
    maxDailyRuns:
      typeof raw.maxDailyRuns === "number" ? raw.maxDailyRuns : DEFAULT_DAEMON_CONFIG.maxDailyRuns,
    dailyCloudSpendCapUsd:
      typeof raw.dailyCloudSpendCapUsd === "number"
        ? raw.dailyCloudSpendCapUsd
        : DEFAULT_DAEMON_CONFIG.dailyCloudSpendCapUsd,
    autonomyLevel:
      raw.autonomyLevel === "auto_safe_stages" || raw.autonomyLevel === "draft_and_ask"
        ? raw.autonomyLevel
        : DEFAULT_DAEMON_CONFIG.autonomyLevel,
    targetNiches: Array.isArray(raw.targetNiches) ? raw.targetNiches : [],
    minEvThresholdUsd:
      typeof raw.minEvThresholdUsd === "number"
        ? raw.minEvThresholdUsd
        : DEFAULT_DAEMON_CONFIG.minEvThresholdUsd,
    updatedAt: row?.updatedAt || DEFAULT_DAEMON_CONFIG.updatedAt,
  };
}

export function syncRevenueSchedules(): void {
  const cfg = getDaemonConfig();
  jobScheduler.setJobInterval(
    "money_daemon_cycle",
    cfg.enabled ? CADENCE_INTERVAL_MS[cfg.cadence] : null
  );
  jobScheduler.setJobInterval("revenue_watchdog", 6 * 60 * 60 * 1000);
}

export function updateDaemonConfig(
  patch: Partial<Omit<MoneyDaemonConfig, "updatedAt">>,
  userId?: string
): MoneyDaemonConfig {
  const current = getDaemonConfig();
  const next: MoneyDaemonConfig = {
    enabled: patch.enabled ?? current.enabled,
    cadence: patch.cadence ?? current.cadence,
    maxDailyRuns: patch.maxDailyRuns ?? current.maxDailyRuns,
    dailyCloudSpendCapUsd: patch.dailyCloudSpendCapUsd ?? current.dailyCloudSpendCapUsd,
    autonomyLevel: patch.autonomyLevel ?? current.autonomyLevel,
    targetNiches: patch.targetNiches ?? current.targetNiches,
    minEvThresholdUsd: patch.minEvThresholdUsd ?? current.minEvThresholdUsd,
    updatedAt: new Date().toISOString(),
  };

  db.insert(workspaceConfig)
    .values({
      key: "money_daemon_policy",
      valueJson: next as unknown as Record<string, unknown>,
      updatedAt: next.updatedAt,
    })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: {
        valueJson: next as unknown as Record<string, unknown>,
        updatedAt: next.updatedAt,
      },
    })
    .run();

  syncRevenueSchedules();

  writeAuditLog({
    actor: "user",
    action: "money_daemon_config_updated",
    entityType: "workspace_config",
    entityId: "money_daemon_policy",
    status: "executed",
    details: { ...next, userId: userId ?? null },
  });

  return next;
}

export function listDaemonRuns(limit = 20): DaemonRunRecord[] {
  return db
    .select()
    .from(daemonRuns)
    .orderBy(desc(daemonRuns.createdAt))
    .limit(limit)
    .all()
    .map(mapDaemonRunRow);
}

export async function runMoneyDaemonCycle(
  opts?: {
    triggerSource?: DaemonRunRecord["triggerSource"];
    forceThresholdOverride?: boolean;
    niche?: string;
    userId?: string;
  },
  actor: AuditActor = "scheduler"
): Promise<DaemonRunRecord> {
  const cfg = getDaemonConfig();
  const now = new Date();
  const nowIso = now.toISOString();
  const todayPrefix = nowIso.slice(0, 10);
  const runId = `drun_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const source = opts?.triggerSource || "manual";

  const todayRuns = db
    .select()
    .from(daemonRuns)
    .all()
    .filter((r) => r.createdAt.startsWith(todayPrefix) && r.status === "completed").length;

  const monthlySpend = getMonthlySpendUsd();
  if (!opts?.forceThresholdOverride && todayRuns >= cfg.maxDailyRuns) {
    const skipped: typeof daemonRuns.$inferInsert = {
      id: runId,
      triggerSource: source,
      status: "skipped_cap",
      selectedPlayJson: null,
      createdEntitiesJson: null,
      personaScore: null,
      complianceScore: null,
      estCloudCostUsd: 0,
      summary: `Skipped cycle: daily run cap reached (${todayRuns}/${cfg.maxDailyRuns}).`,
      createdAt: nowIso,
    };
    db.insert(daemonRuns).values(skipped).run();
    return mapDaemonRunRow(db.select().from(daemonRuns).where(eq(daemonRuns.id, runId)).get()!);
  }

  const targetNiche = opts?.niche || cfg.targetNiches[0];
  const matrix = computeEvMatrix({ niche: targetNiche, limit: 15 });
  const topPlay = matrix.plays[0];

  if (!topPlay || (!opts?.forceThresholdOverride && topPlay.expectedValueUsd < cfg.minEvThresholdUsd)) {
    const summary = topPlay
      ? `Skipped cycle: top EV play ($${topPlay.expectedValueUsd.toFixed(2)}) below threshold ($${cfg.minEvThresholdUsd.toFixed(2)}).`
      : "Skipped cycle: no active Signal × Offer plays available.";
    db.insert(daemonRuns)
      .values({
        id: runId,
        triggerSource: source,
        status: "skipped_threshold",
        selectedPlayJson: topPlay ? { playId: topPlay.playId, ev: topPlay.expectedValueUsd } : null,
        createdEntitiesJson: null,
        personaScore: null,
        complianceScore: null,
        estCloudCostUsd: 0,
        summary,
        createdAt: nowIso,
      })
      .run();
    return mapDaemonRunRow(db.select().from(daemonRuns).where(eq(daemonRuns.id, runId)).get()!);
  }

  // 1. Create Clip + 3 Trial Reel Hooks + DM Trigger + Lead Magnet + Draft /lp
  const clip = createClipRecord(
    {
      title: `[Autopilot] ${topPlay.signalTitle.slice(0, 52)} · ${topPlay.partnerName}`,
      niche: topPlay.niche,
      sourcePlatform: "YouTube Shorts",
      durationSec: 40,
      transcript: [
        `[0-3s Hook] ${topPlay.suggestedHookAngle}`,
        `[3-24s Proof] Verified workflow breakdown with ${topPlay.partnerName} ($${topPlay.math.offerEpcUsd.toFixed(2)} EPC baseline).`,
        `[24-40s Mid/End CTA] Comment "AUTO" or tap the link below to get our checklist (#ad).`,
      ].join("\n"),
      hookBannerText: topPlay.partnerName.toUpperCase().slice(0, 26),
    },
    opts?.userId
  );

  const trial = await generateTrialReelHooks(clip.id, actor, opts?.userId);
  const lm = await generateLeadMagnet(
    {
      title: `${topPlay.partnerName} Autopilot Blueprint`,
      format: "cheat_sheet",
      niche: topPlay.niche,
      linkedOfferId: topPlay.offerId,
      linkedClipId: clip.id,
    },
    actor,
    opts?.userId
  );

  const lpSlug = `auto-${topPlay.partnerName.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24)}-${Date.now().toString(36).slice(-4)}`;
  const existingLp = db
    .select()
    .from(landingPages)
    .where(eq(landingPages.linkedOfferId, topPlay.offerId))
    .get();
  const lp =
    existingLp ||
    createLandingPage(
      {
        slug: lpSlug,
        niche: topPlay.niche,
        headline: `Get ${topPlay.partnerName} Without Trial & Error`,
        leadMagnetTitle: lm.magnet.title,
        leadMagnetUrl: `/lm/${lm.magnet.slug}`,
        linkedOfferId: topPlay.offerId,
        active: false,
      },
      opts?.userId
    );

  const dmTrigger = createDmTrigger(
    {
      keyword: "AUTO",
      matchMode: "contains",
      clipId: clip.id,
      linkedLandingPageId: lp.id,
      linkedOfferId: topPlay.offerId,
      dmOpeningMessage: `Hey {handle}! Here is the ${topPlay.partnerName} blueprint`,
    },
    actor,
    opts?.userId
  );

  // 2. 5-Persona Stress Test & Compliance Pre-Flight
  const persona = await runPersonaPanel(clip.id, { autoFix: false }, actor, opts?.userId);
  const compliance = runCompliancePreflight(clip.id, { targetPlatform: "YouTube Shorts" }, actor, opts?.userId);

  // 3. Always create ASK approval gates for live publish / live LP activation
  const publishGateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  db.insert(approvalGates)
    .values({
      id: publishGateId,
      toolName: "schedule_clip_publish",
      toolArgsJson: { clipId: clip.id, platform: "YouTube Shorts" },
      previewSummary: `[Money Daemon] Publish Autopilot clip "${clip.title}" (EV $${topPlay.expectedValueUsd.toFixed(2)}, Persona ${persona.overallHoldScore}/100)`,
      estCostUsd: 0,
      status: "pending",
      createdAt: nowIso,
    })
    .run();

  const lpGateId = !lp.active
    ? `gate_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`
    : null;
  if (lpGateId) {
    db.insert(approvalGates)
      .values({
        id: lpGateId,
        toolName: "publish_landing_page",
        toolArgsJson: { pageId: lp.id, slug: lp.slug, active: true },
        previewSummary: `[Money Daemon] Activate draft /lp/${lp.slug} with /lm/${lm.magnet.slug}`,
        estCostUsd: 0,
        status: "pending",
        createdAt: nowIso,
      })
      .run();
  }

  const estCost = Number(Math.max(0, getMonthlySpendUsd() - monthlySpend).toFixed(4));
  const summary = `Selected EV play $${topPlay.expectedValueUsd.toFixed(2)} (${topPlay.partnerName}) -> built clip ${clip.id}, ${trial.variants.length} hooks, DM trigger "${dmTrigger.keyword}", /lm/${lm.magnet.slug}, persona ${persona.overallHoldScore}/100, compliance ${compliance.compliance.score}/100, queued ASK gate ${publishGateId}.`;

  db.insert(daemonRuns)
    .values({
      id: runId,
      triggerSource: source,
      status: "completed",
      selectedPlayJson: {
        playId: topPlay.playId,
        partnerName: topPlay.partnerName,
        signalTitle: topPlay.signalTitle,
        expectedValueUsd: topPlay.expectedValueUsd,
        isHiddenGem: topPlay.isHiddenGem,
      },
      createdEntitiesJson: {
        clipId: clip.id,
        dmTriggerId: dmTrigger.id,
        leadMagnetSlug: lm.magnet.slug,
        landingPageSlug: lp.slug,
        approvalGateIds: [publishGateId, ...(lpGateId ? [lpGateId] : [])],
      },
      personaScore: persona.overallHoldScore,
      complianceScore: compliance.compliance.score,
      estCloudCostUsd: estCost,
      summary,
      createdAt: nowIso,
    })
    .run();

  writeAuditLog({
    actor,
    action: "money_daemon_cycle_completed",
    entityType: "daemon_run",
    entityId: runId,
    status: "executed",
    details: {
      triggerSource: source,
      clipId: clip.id,
      expectedValueUsd: topPlay.expectedValueUsd,
      publishGateId,
      userId: opts?.userId ?? null,
    },
  });

  return mapDaemonRunRow(db.select().from(daemonRuns).where(eq(daemonRuns.id, runId)).get()!);
}

let revenueHandlersRegistered = false;

export function registerRevenueJobHandlers(): void {
  if (revenueHandlersRegistered) return;
  revenueHandlersRegistered = true;

  jobQueue.registerHandler("money_daemon_cycle", async () => {
    const cfg = getDaemonConfig();
    if (!cfg.enabled) {
      return { skipped: true, reason: "Money Daemon disabled" };
    }
    const run = await runMoneyDaemonCycle({ triggerSource: "scheduler" }, "scheduler");
    return { runId: run.id, status: run.status, summary: run.summary };
  });

  jobQueue.registerHandler("revenue_watchdog", async () => {
    const report = runRevenueWatchdog({ autoFailover: true }, "scheduler");
    return {
      checkedLinks: report.checkedLinks,
      failoversTriggered: report.failoversTriggered,
      alertsCount: report.alerts.length,
    };
  });
}
