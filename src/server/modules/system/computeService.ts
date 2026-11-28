import { desc, eq } from "drizzle-orm";
import type { AuditActor, ComputeRoutingSummary, ComputeTier } from "../../../shared/types";
import {
  checkLmStudioHealth,
  getComputeConfig,
  hasGeminiApiKey,
} from "../../ai/router";
import { db } from "../../db/client";
import { auditLogs, workspaceConfig } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { getPaidCloudSpendThisMonthUsd } from "../ai-lab/costGuard";

export async function getComputeRoutingSummary(): Promise<ComputeRoutingSummary> {
  const cfg = getComputeConfig();
  const lm = await checkLmStudioHealth(cfg.lmStudioEndpoint);
  const monthlySpendUsd = getPaidCloudSpendThisMonthUsd();
  const monthPrefix = new Date().toISOString().slice(0, 7);

  const ledgerRows = db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(200)
    .all()
    .filter(
      (r) =>
        (r.action === "ai_router_completion" || r.action === "ai_lab_paid_generation") &&
        r.createdAt.startsWith(monthPrefix)
    )
    .slice(0, 25)
    .map((r) => ({
      id: r.id,
      action: r.action,
      provider: String(r.detailsJson?.provider || r.detailsJson?.mediaType || "router"),
      model: String(r.detailsJson?.model || r.detailsJson?.mediaType || "clipstudio"),
      estCostUsd: Number(r.detailsJson?.estCostUsd || 0),
      createdAt: r.createdAt,
    }));

  return {
    defaultTier: cfg.defaultTier,
    lmStudioEndpoint: cfg.lmStudioEndpoint,
    lmStudioModel: cfg.lmStudioModel,
    monthlySpendCapUsd: cfg.monthlySpendCapUsd,
    monthlySpendUsd,
    remainingBudgetUsd: Number(Math.max(0, cfg.monthlySpendCapUsd - monthlySpendUsd).toFixed(4)),
    lmStudioReachable: lm.reachable,
    lmStudioModels: lm.models,
    hasGeminiKey: hasGeminiApiKey(),
    spendLedger: ledgerRows,
  };
}

export async function updateComputeRoutingConfig(
  patch: {
    defaultTier?: ComputeTier;
    lmStudioEndpoint?: string;
    lmStudioModel?: string;
    monthlySpendCapUsd?: number;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<ComputeRoutingSummary> {
  const current = getComputeConfig();
  const next = {
    defaultTier: patch.defaultTier ?? current.defaultTier,
    lmStudioEndpoint: (patch.lmStudioEndpoint ?? current.lmStudioEndpoint).replace(/\/+$/, ""),
    lmStudioModel: patch.lmStudioModel ?? current.lmStudioModel,
    monthlySpendCapUsd: patch.monthlySpendCapUsd ?? current.monthlySpendCapUsd,
  };
  const now = new Date().toISOString();

  db.insert(workspaceConfig)
    .values({ key: "compute_routing", valueJson: next, updatedAt: now })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: { valueJson: next, updatedAt: now },
    })
    .run();

  writeAuditLog({
    actor,
    action: "compute_routing_updated",
    entityType: "workspace_config",
    entityId: "compute_routing",
    status: "executed",
    details: { ...next, userId: userId ?? null },
  });

  return getComputeRoutingSummary();
}
