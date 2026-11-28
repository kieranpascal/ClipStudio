import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  ComputeTier,
  RoiComputePolicy,
  RoiComputeRoutePreview,
} from "../../../shared/types";
import { db } from "../../db/client";
import { attributionEvents, auditLogs, workspaceConfig } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

const ROI_POLICY_KEY = "roi_compute_policy";

const DEFAULT_ROI_POLICY: RoiComputePolicy = {
  roiThrottleEnabled: true,
  flagshipEvThresholdUsd: 75,
  marginFloorPct: 70,
  lowEvPinLocal: true,
  updatedAt: new Date(0).toISOString(),
};

const TIER_COST_USD: Record<ComputeTier, number> = {
  "manual-free": 0,
  "windows-pc-local": 0,
  "cloud-budget": 0.002,
  "cloud-standard": 0.012,
  "cloud-flagship": 0.045,
};

const TIER_MODEL_LABEL: Record<ComputeTier, string> = {
  "manual-free": "clipstudio-deterministic-v2",
  "windows-pc-local": "local-model",
  "cloud-budget": "gemini-2.5-flash-lite",
  "cloud-standard": "gemini-2.5-flash",
  "cloud-flagship": "gemini-2.5-pro",
};

export function getRoiComputePolicy(): RoiComputePolicy {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, ROI_POLICY_KEY))
    .get();
  const raw = (row?.valueJson || {}) as Partial<RoiComputePolicy>;
  return {
    roiThrottleEnabled:
      typeof raw.roiThrottleEnabled === "boolean"
        ? raw.roiThrottleEnabled
        : DEFAULT_ROI_POLICY.roiThrottleEnabled,
    flagshipEvThresholdUsd:
      typeof raw.flagshipEvThresholdUsd === "number" && raw.flagshipEvThresholdUsd >= 5
        ? raw.flagshipEvThresholdUsd
        : DEFAULT_ROI_POLICY.flagshipEvThresholdUsd,
    marginFloorPct:
      typeof raw.marginFloorPct === "number" && raw.marginFloorPct >= 10
        ? raw.marginFloorPct
        : DEFAULT_ROI_POLICY.marginFloorPct,
    lowEvPinLocal:
      typeof raw.lowEvPinLocal === "boolean"
        ? raw.lowEvPinLocal
        : DEFAULT_ROI_POLICY.lowEvPinLocal,
    updatedAt: row?.updatedAt || DEFAULT_ROI_POLICY.updatedAt,
  };
}

export function updateRoiComputePolicy(
  patch: Partial<Omit<RoiComputePolicy, "updatedAt">>,
  actor: AuditActor = "user",
  userId?: string
): RoiComputePolicy {
  const current = getRoiComputePolicy();
  const now = new Date().toISOString();
  const next: RoiComputePolicy = {
    roiThrottleEnabled: patch.roiThrottleEnabled ?? current.roiThrottleEnabled,
    flagshipEvThresholdUsd: patch.flagshipEvThresholdUsd ?? current.flagshipEvThresholdUsd,
    marginFloorPct: patch.marginFloorPct ?? current.marginFloorPct,
    lowEvPinLocal: patch.lowEvPinLocal ?? current.lowEvPinLocal,
    updatedAt: now,
  };

  db.insert(workspaceConfig)
    .values({ key: ROI_POLICY_KEY, valueJson: next, updatedAt: now })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: { valueJson: next, updatedAt: now },
    })
    .run();

  writeAuditLog({
    actor,
    action: "roi_compute_policy_updated",
    entityType: "workspace_config",
    entityId: ROI_POLICY_KEY,
    status: "executed",
    details: { ...next, userId: userId ?? null },
  });

  return next;
}

export function computeMonthlyMarginPct(): {
  revenueUsd: number;
  computeSpendUsd: number;
  marginPct: number;
} {
  const monthPrefix = new Date().toISOString().slice(0, 7);
  const events = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((e) => !e.isSimulated && e.occurredAt.startsWith(monthPrefix));
  const revenueUsd = events.reduce((s, e) => s + e.amountUsd, 0);

  const logs = db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(300)
    .all()
    .filter(
      (r) =>
        (r.action === "ai_router_completion" || r.action === "ai_lab_paid_generation") &&
        r.createdAt.startsWith(monthPrefix)
    );
  const computeSpendUsd = logs.reduce(
    (s, r) => s + (typeof r.detailsJson?.estCostUsd === "number" ? r.detailsJson.estCostUsd : 0),
    0
  );

  const marginPct =
    revenueUsd > 0
      ? Number(Math.max(0, ((revenueUsd - computeSpendUsd) / revenueUsd) * 100).toFixed(1))
      : computeSpendUsd > 0
        ? 0
        : 100;

  return {
    revenueUsd: Number(revenueUsd.toFixed(2)),
    computeSpendUsd: Number(computeSpendUsd.toFixed(4)),
    marginPct,
  };
}

export function resolveRoiAdjustedTier(
  requestedTier: ComputeTier,
  estimatedEvUsd?: number,
  taskKind: "flagship" | "standard" | "exploratory" = "standard"
): {
  routedTier: ComputeTier;
  throttledToLocal: boolean;
  estMarginSavedUsd: number;
  currentMarginPct: number;
  rationale: string;
} {
  const policy = getRoiComputePolicy();
  const { marginPct } = computeMonthlyMarginPct();
  const ev = typeof estimatedEvUsd === "number" ? estimatedEvUsd : policy.flagshipEvThresholdUsd;

  if (!policy.roiThrottleEnabled) {
    return {
      routedTier: requestedTier,
      throttledToLocal: false,
      estMarginSavedUsd: 0,
      currentMarginPct: marginPct,
      rationale: "ROI Compute Throttler disabled; honoring requested compute tier.",
    };
  }

  let routedTier = requestedTier;
  let rationale = `EV $${ev.toFixed(0)} meets routing criteria on ${requestedTier}.`;

  if (taskKind === "exploratory" && policy.lowEvPinLocal) {
    routedTier = "windows-pc-local";
    rationale = `Exploratory task pinned to $0 local LM Studio / deterministic tier by ROI policy.`;
  } else if (ev >= policy.flagshipEvThresholdUsd && marginPct >= policy.marginFloorPct) {
    if (requestedTier === "cloud-flagship" || taskKind === "flagship") {
      routedTier = "cloud-flagship";
      rationale = `High-EV flagship play ($${ev.toFixed(0)} >= $${policy.flagshipEvThresholdUsd}) cleared for Pro cloud tier (margin ${marginPct}%).`;
    }
  } else if (ev < policy.flagshipEvThresholdUsd * 0.45 && policy.lowEvPinLocal) {
    routedTier = "windows-pc-local";
    rationale = `Low-EV task ($${ev.toFixed(0)} < $${Math.round(policy.flagshipEvThresholdUsd * 0.45)}) pinned to $0 local compute.`;
  } else if (marginPct < policy.marginFloorPct && requestedTier !== "manual-free") {
    routedTier = policy.lowEvPinLocal ? "windows-pc-local" : "cloud-budget";
    rationale = `Monthly margin ${marginPct}% below ${policy.marginFloorPct}% floor — throttled to ${routedTier}.`;
  } else if (ev < policy.flagshipEvThresholdUsd && requestedTier === "cloud-flagship") {
    routedTier = "cloud-budget";
    rationale = `EV $${ev.toFixed(0)} below flagship threshold $${policy.flagshipEvThresholdUsd} — downshifted to cloud-budget.`;
  }

  const requestedCost = TIER_COST_USD[requestedTier] ?? 0;
  const routedCost = TIER_COST_USD[routedTier] ?? 0;
  const estMarginSavedUsd = Number(Math.max(0, requestedCost - routedCost).toFixed(4));

  return {
    routedTier,
    throttledToLocal: routedTier === "windows-pc-local" || routedTier === "manual-free",
    estMarginSavedUsd,
    currentMarginPct: marginPct,
    rationale,
  };
}

export { getNetMarginLedger } from "./netMarginLedgerService";

export function previewRoiComputeRoute(
  input: {
    requestedTier: ComputeTier;
    estimatedEvUsd: number;
    taskKind?: "flagship" | "standard" | "exploratory";
    logDecision?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): RoiComputeRoutePreview {
  const decision = resolveRoiAdjustedTier(
    input.requestedTier,
    input.estimatedEvUsd,
    input.taskKind || "standard"
  );

  if (input.logDecision) {
    writeAuditLog({
      actor,
      action: "roi_compute_route_decision",
      entityType: "compute_routing",
      entityId: decision.routedTier,
      status: "executed",
      details: {
        requestedTier: input.requestedTier,
        routedTier: decision.routedTier,
        estimatedEvUsd: input.estimatedEvUsd,
        estMarginSavedUsd: decision.estMarginSavedUsd,
        currentMarginPct: decision.currentMarginPct,
        userId: userId ?? null,
      },
    });
  }

  return {
    requestedTier: input.requestedTier,
    routedTier: decision.routedTier,
    routedModel: TIER_MODEL_LABEL[decision.routedTier],
    estimatedEvUsd: input.estimatedEvUsd,
    currentMarginPct: decision.currentMarginPct,
    estCloudCostUsd: TIER_COST_USD[decision.routedTier],
    estMarginSavedUsd: decision.estMarginSavedUsd,
    throttledToLocal: decision.throttledToLocal,
    rationale: decision.rationale,
  };
}
