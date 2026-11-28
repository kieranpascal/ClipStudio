import { CONVERSION_APEX_FEATURES } from "./conversionApexFeatures";
import { CORE_WORKSPACE_FEATURES } from "./coreWorkspaceFeatures";
import { FLEET_MARGIN_OPS_FEATURES } from "./fleetMarginOpsFeatures";
import { OMNIBUS_LEARNING_FEATURES } from "./omnibusLearningFeatures";
import { QUANT_FLEET_FEATURES } from "./quantFleetFeatures";
import { REVENUE_APEX_FEATURES } from "./revenueApexFeatures";
import { PLANNED_ROADMAP_FEATURES, ROADMAP_PHASES } from "./roadmapAndPlans";
import { SECURITY_HARDENING_FEATURES } from "./securityHardeningFeatures";
import type { FeatureRegistryEntry } from "./types";

export * from "./types";
export * from "./visualDiagrams";
export { ROADMAP_PHASES };

export const UNIFIED_FEATURE_REGISTRY: FeatureRegistryEntry[] = [
  ...CORE_WORKSPACE_FEATURES,
  ...REVENUE_APEX_FEATURES,
  ...QUANT_FLEET_FEATURES,
  ...CONVERSION_APEX_FEATURES,
  ...FLEET_MARGIN_OPS_FEATURES,
  ...OMNIBUS_LEARNING_FEATURES,
  ...SECURITY_HARDENING_FEATURES,
  ...PLANNED_ROADMAP_FEATURES,
];

export function getFeatureById(id: string): FeatureRegistryEntry | undefined {
  return UNIFIED_FEATURE_REGISTRY.find((f) => f.id === id);
}

export function getFeaturesByWorkspace(workspace: FeatureRegistryEntry["workspace"]): FeatureRegistryEntry[] {
  return UNIFIED_FEATURE_REGISTRY.filter((f) => f.workspace === workspace);
}

export function getRegistryStats() {
  const live = UNIFIED_FEATURE_REGISTRY.filter((f) => f.status === "live");
  const planned = UNIFIED_FEATURE_REGISTRY.filter((f) => f.status === "planned");
  return {
    totalFeatures: UNIFIED_FEATURE_REGISTRY.length,
    liveCount: live.length,
    plannedCount: planned.length,
    completedPhasesCount: ROADMAP_PHASES.filter((p) => p.status === "completed").length,
    plannedPhasesCount: ROADMAP_PHASES.filter((p) => p.status === "planned").length,
  };
}
