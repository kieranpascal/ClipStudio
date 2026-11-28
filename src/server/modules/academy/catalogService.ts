import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import {
  ROADMAP_PHASES,
  UNIFIED_FEATURE_REGISTRY,
  getFeatureById,
  getRegistryStats,
} from "../../../shared/registry";
import type {
  AcademyCatalogResponse,
  AcademyStepProgressRecord,
  AiLearningFeedItem,
  DaemonInsightFeedItem,
  WorkspaceId,
  WorkspaceMasteryItem,
} from "../../../shared/types";
import { listToolSpecs } from "../../ai/toolRegistry";
import { db } from "../../db/client";
import { academyGuideProgress, daemonRuns, playbookRules } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { listIntelligenceBriefings } from "../learning/briefingDigestService";
import { listPolicyRadarAlerts } from "../learning/policyRadarService";

const WORKSPACE_LABELS: Record<WorkspaceId, string> = {
  dashboard: "01 · Command Dashboard",
  research: "02 · Research & Intel",
  studio: "03 · Content Studio",
  "media-lab": "04 · Media & AI Lab",
  affiliates: "05 · Affiliates & Funnels",
  experiments: "06 · Split-Test & ROI Lab",
  publish: "07 · Publish & Fleet",
  brain: "08 · AI Brain & Training",
  system: "09 · System & Academy",
};

function mapProgressRow(row: typeof academyGuideProgress.$inferSelect): AcademyStepProgressRecord {
  const completedSteps = Array.isArray(row.completedStepsJson)
    ? row.completedStepsJson.filter((n) => typeof n === "number")
    : [];
  return {
    featureId: row.featureId,
    completedSteps,
    status: row.status as AcademyStepProgressRecord["status"],
    lastVisitedAt: row.lastVisitedAt,
    updatedAt: row.updatedAt,
  };
}

export function getUserAcademyProgress(userId: string): {
  progressByFeatureId: Record<string, AcademyStepProgressRecord>;
  masteryPct: number;
  completedFeaturesCount: number;
  workspaceMastery: WorkspaceMasteryItem[];
} {
  const rows = db
    .select()
    .from(academyGuideProgress)
    .where(eq(academyGuideProgress.userId, userId))
    .all();

  const progressByFeatureId: Record<string, AcademyStepProgressRecord> = {};
  for (const row of rows) {
    progressByFeatureId[row.featureId] = mapProgressRow(row);
  }

  const liveFeatures = UNIFIED_FEATURE_REGISTRY.filter((f) => f.status === "live");
  const completedFeaturesCount = liveFeatures.filter(
    (f) => progressByFeatureId[f.id]?.status === "completed"
  ).length;
  const masteryPct = liveFeatures.length
    ? Math.round((completedFeaturesCount / liveFeatures.length) * 100)
    : 0;

  const workspaceMastery: WorkspaceMasteryItem[] = (Object.keys(WORKSPACE_LABELS) as WorkspaceId[]).map(
    (ws) => {
      const wsFeatures = liveFeatures.filter((f) => f.workspace === ws);
      const wsDone = wsFeatures.filter(
        (f) => progressByFeatureId[f.id]?.status === "completed"
      ).length;
      return {
        workspace: ws,
        label: WORKSPACE_LABELS[ws],
        totalFeatures: wsFeatures.length,
        completedFeatures: wsDone,
        masteryPct: wsFeatures.length ? Math.round((wsDone / wsFeatures.length) * 100) : 0,
      };
    }
  );

  return {
    progressByFeatureId,
    masteryPct,
    completedFeaturesCount,
    workspaceMastery,
  };
}

export function getAcademyCatalog(userId: string): AcademyCatalogResponse {
  const stats = getRegistryStats();
  const progress = getUserAcademyProgress(userId);

  const winners = db
    .select()
    .from(playbookRules)
    .where(eq(playbookRules.status, "proven_winner"))
    .all()
    .sort(
      (a, b) =>
        b.confidenceScore * Math.log(b.sampleSize + 2) -
        a.confidenceScore * Math.log(a.sampleSize + 2)
    )
    .slice(0, 20);

  const aiLearningFeed: AiLearningFeedItem[] = winners.map((r) => ({
    ruleId: r.id,
    domain: r.domain,
    niche: r.niche ?? null,
    platform: r.platform ?? null,
    ruleText: r.ruleText,
    confidenceScore: r.confidenceScore,
    sampleSize: r.sampleSize,
    liftPct: r.liftPct ?? null,
    rationale: r.rationale ?? null,
    updatedAt: r.updatedAt,
  }));

  const recentRuns = db
    .select()
    .from(daemonRuns)
    .orderBy(desc(daemonRuns.createdAt))
    .limit(5)
    .all();

  const recentDaemonInsights: DaemonInsightFeedItem[] = recentRuns.map((d) => ({
    runId: d.id,
    summary: d.summary,
    personaScore: d.personaScore ?? null,
    complianceScore: d.complianceScore ?? null,
    createdAt: d.createdAt,
  }));

  const policyRadarAlerts = listPolicyRadarAlerts().slice(0, 6);
  const latestBriefing = listIntelligenceBriefings(1)[0] ?? null;

  return {
    liveToolCount: listToolSpecs().length,
    masteryPct: progress.masteryPct,
    completedFeaturesCount: progress.completedFeaturesCount,
    totalLiveFeaturesCount: stats.liveCount,
    totalPlannedFeaturesCount: stats.plannedCount,
    workspaceMastery: progress.workspaceMastery,
    progressByFeatureId: progress.progressByFeatureId,
    aiLearningFeed,
    recentDaemonInsights,
    policyRadarAlerts,
    latestBriefing,
    generatedAt: new Date().toISOString(),
  };
}

export function toggleAcademyStepProgress(
  userId: string,
  featureId: string,
  input: { stepIndex: number; completed: boolean }
): AcademyStepProgressRecord {
  const feature = getFeatureById(featureId);
  if (!feature && !featureId.startsWith("ai_rule_")) {
    throw new Error("FEATURE_NOT_FOUND");
  }

  const totalSteps = feature?.interactiveGuideSteps.length ?? 3;
  const now = new Date().toISOString();

  const existing = db
    .select()
    .from(academyGuideProgress)
    .where(
      and(
        eq(academyGuideProgress.userId, userId),
        eq(academyGuideProgress.featureId, featureId)
      )
    )
    .get();

  const currentSteps = new Set<number>(
    Array.isArray(existing?.completedStepsJson) ? existing!.completedStepsJson : []
  );
  if (input.completed) {
    currentSteps.add(input.stepIndex);
  } else {
    currentSteps.delete(input.stepIndex);
  }

  const nextSteps = Array.from(currentSteps).sort((a, b) => a - b);
  const status: AcademyStepProgressRecord["status"] =
    nextSteps.length >= totalSteps
      ? "completed"
      : nextSteps.length > 0
        ? "in_progress"
        : "not_started";

  if (existing) {
    db.update(academyGuideProgress)
      .set({
        completedStepsJson: nextSteps,
        status,
        lastVisitedAt: now,
        updatedAt: now,
      })
      .where(eq(academyGuideProgress.id, existing.id))
      .run();
  } else {
    db.insert(academyGuideProgress)
      .values({
        id: `agp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
        userId,
        featureId,
        completedStepsJson: nextSteps,
        status,
        lastVisitedAt: now,
        updatedAt: now,
      })
      .run();
  }

  writeAuditLog({
    actor: "user",
    action: "academy_step_toggled",
    entityType: "academy_guide_progress",
    entityId: featureId,
    status: "executed",
    details: { userId, stepIndex: input.stepIndex, completed: input.completed, status },
  });

  const saved = db
    .select()
    .from(academyGuideProgress)
    .where(
      and(
        eq(academyGuideProgress.userId, userId),
        eq(academyGuideProgress.featureId, featureId)
      )
    )
    .get()!;

  return mapProgressRow(saved);
}

export { ROADMAP_PHASES, UNIFIED_FEATURE_REGISTRY };
