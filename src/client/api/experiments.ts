import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AttributionSankeyResponse,
  ConversionHeatmapResponse,
  DataMode,
  ExperimentScope,
  ExperimentStatus,
  ExperimentStrategy,
  ExperimentTargetEntityType,
  ExperimentWithMetrics,
  PlaybookRuleRecord,
  SponsorHealthResponse,
  VelocityForecastResponse,
} from "../../shared/types";
import { apiFetch } from "./client";

export interface ExperimentsListResponse {
  experiments: ExperimentWithMetrics[];
  summary: {
    total: number;
    running: number;
    completed: number;
    promoted: number;
  };
}

export function useExperimentsQuery(filters?: { scope?: string; status?: string }) {
  const qs = new URLSearchParams();
  if (filters?.scope && filters.scope !== "all") qs.set("scope", filters.scope);
  if (filters?.status && filters.status !== "all") qs.set("status", filters.status);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  return useQuery({
    queryKey: ["experiments", "list", filters?.scope || "all", filters?.status || "all"],
    queryFn: () => apiFetch<ExperimentsListResponse>(`/api/experiments${suffix}`),
  });
}

export function useCreateExperimentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      name: string;
      scope: ExperimentScope;
      strategy: ExperimentStrategy;
      niche?: string | null;
      targetEntityType?: ExperimentTargetEntityType | null;
      targetEntityId?: string | null;
      minSampleSize?: number;
      minExplorationFloor?: number;
      arms: Array<{
        label: string;
        offerId?: string;
        destinationUrl?: string;
        headline?: string;
        ctaButtonText?: string;
        subjectLine?: string;
        hookText?: string;
        payload?: Record<string, unknown>;
      }>;
    }) =>
      apiFetch<{ experiment: ExperimentWithMetrics }>("/api/experiments", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["experiments"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["affiliates"] });
      void qc.invalidateQueries({ queryKey: ["funnels"] });
    },
  });
}

export function useUpdateExperimentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<{
        name: string;
        status: ExperimentStatus;
        strategy: ExperimentStrategy;
        minSampleSize: number;
        minExplorationFloor: number;
      }>;
    }) =>
      apiFetch<{ experiment: ExperimentWithMetrics }>(
        `/api/experiments/${encodeURIComponent(id)}`,
        { method: "PATCH", body: JSON.stringify(patch) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["experiments"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useRecordOutcomeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      experimentId,
      ...payload
    }: {
      experimentId: string;
      armId: string;
      exposures: number;
      conversions: number;
      revenueUsd?: number;
      logAttributionEvent?: boolean;
      platform?: string;
    }) =>
      apiFetch<{ experiment: ExperimentWithMetrics }>(
        `/api/experiments/${encodeURIComponent(experimentId)}/record-outcome`,
        { method: "POST", body: JSON.stringify(payload) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["experiments"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useRebalanceExperimentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (experimentId: string) =>
      apiFetch<{ experiment: ExperimentWithMetrics }>(
        `/api/experiments/${encodeURIComponent(experimentId)}/rebalance`,
        { method: "POST", body: JSON.stringify({}) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["experiments"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function usePromoteWinnerMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      experimentId,
      armId,
      ruleText,
      retireLosingPatterns,
    }: {
      experimentId: string;
      armId?: string;
      ruleText?: string;
      retireLosingPatterns?: boolean;
    }) =>
      apiFetch<{
        experiment: ExperimentWithMetrics;
        winnerArmId: string;
        ruleId: string;
        ruleText: string;
        promotedRule: PlaybookRuleRecord;
      }>(`/api/experiments/${encodeURIComponent(experimentId)}/promote-winner`, {
        method: "POST",
        body: JSON.stringify({ armId, ruleText, retireLosingPatterns }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["experiments"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["brain"] });
      void qc.invalidateQueries({ queryKey: ["system"] });
    },
  });
}

export function useAttributionSankeyQuery(mode: DataMode, days: number) {
  return useQuery({
    queryKey: ["experiments", "analytics", "sankey", mode, days],
    queryFn: () =>
      apiFetch<AttributionSankeyResponse>(
        `/api/experiments/analytics/sankey?mode=${encodeURIComponent(mode)}&days=${days}`
      ),
  });
}

export function useVelocityForecastQuery(mode: DataMode, days: number) {
  return useQuery({
    queryKey: ["experiments", "analytics", "velocity", mode, days],
    queryFn: () =>
      apiFetch<VelocityForecastResponse>(
        `/api/experiments/analytics/velocity?mode=${encodeURIComponent(mode)}&days=${days}`
      ),
  });
}

export function useConversionHeatmapQuery(mode: DataMode, days: number, platform = "all") {
  return useQuery({
    queryKey: ["experiments", "analytics", "heatmap", mode, days, platform],
    queryFn: () =>
      apiFetch<ConversionHeatmapResponse>(
        `/api/experiments/analytics/heatmap?mode=${encodeURIComponent(mode)}&days=${days}&platform=${encodeURIComponent(platform)}`
      ),
  });
}

export function usePromoteHeatmapSlotMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      dayOfWeek: number;
      hour: number;
      platform?: string;
      niche?: string;
      ruleText?: string;
      conversions?: number;
      revenueUsd?: number;
    }) =>
      apiFetch<{ rule: PlaybookRuleRecord }>("/api/experiments/analytics/heatmap/promote-slot", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["system"] });
    },
  });
}

export function useSponsorHealthQuery() {
  return useQuery({
    queryKey: ["experiments", "analytics", "sponsor-health"],
    queryFn: () =>
      apiFetch<SponsorHealthResponse>("/api/experiments/analytics/sponsor-health"),
  });
}
