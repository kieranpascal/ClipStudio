import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  DaemonRunRecord,
  DmPerformanceSummary,
  DmSimulationResult,
  DmTriggerRecord,
  EvExecuteResponse,
  EvMatrixResponse,
  LeadMagnetFormat,
  LeadMagnetRecord,
  MoneyDaemonConfig,
  ObjectionHealResult,
  PersonaPanelResult,
  ResurrectionCandidatesResponse,
  ResurrectionExecuteResponse,
  RevenueWizardId,
  RevenueWizardRunResult,
  RevenueWizardSpec,
  UgcPackRecord,
  WatchdogReport,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useEvMatrixQuery(params?: { niche?: string; track?: string; limit?: number }) {
  const qs = new URLSearchParams();
  if (params?.niche && params.niche !== "all") qs.set("niche", params.niche);
  if (params?.track && params.track !== "all") qs.set("track", params.track);
  if (params?.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return useQuery({
    queryKey: ["revenue", "ev-matrix", query],
    queryFn: () =>
      apiFetch<EvMatrixResponse>(`/api/revenue/ev-matrix${query ? `?${query}` : ""}`),
  });
}

export function useExecuteEvPlayMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      playId?: string;
      signalId?: string | null;
      offerId: string;
      bountyId?: string | null;
      buildFunnelStack?: boolean;
      startMission?: boolean;
    }) =>
      apiFetch<EvExecuteResponse>("/api/revenue/ev-matrix/execute", {
        method: "POST",
        body: JSON.stringify({
          ...payload,
          signalId: payload.signalId || undefined,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["affiliates"] });
      void qc.invalidateQueries({ queryKey: ["funnels"] });
      void qc.invalidateQueries({ queryKey: ["revenue"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useWizardsCatalogQuery() {
  return useQuery({
    queryKey: ["wizards", "catalog"],
    queryFn: () => apiFetch<{ wizards: RevenueWizardSpec[] }>("/api/wizards"),
  });
}

export function useRunWizardMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      wizardId: RevenueWizardId;
      mode: "guided_preview" | "auto_execute";
      offerId?: string;
      bountyId?: string;
      clipId?: string;
      keyword?: string;
      niche?: string;
      targetLanguages?: Array<"de" | "fr" | "es" | "ja" | "pt">;
      brandName?: string;
      productName?: string;
      baseRateUsd?: number;
    }) =>
      apiFetch<RevenueWizardRunResult>("/api/wizards/run", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["revenue"] });
      void qc.invalidateQueries({ queryKey: ["affiliates"] });
      void qc.invalidateQueries({ queryKey: ["funnels"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useDaemonConfigQuery() {
  return useQuery({
    queryKey: ["daemon", "config"],
    queryFn: () => apiFetch<{ config: MoneyDaemonConfig }>("/api/daemon/config"),
  });
}

export function useUpdateDaemonConfigMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Omit<MoneyDaemonConfig, "updatedAt">>) =>
      apiFetch<{ config: MoneyDaemonConfig }>("/api/daemon/config", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["daemon"] });
    },
  });
}

export function useRunDaemonNowMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload?: { forceThresholdOverride?: boolean; niche?: string }) =>
      apiFetch<{ run: DaemonRunRecord }>("/api/daemon/run-now", {
        method: "POST",
        body: JSON.stringify(payload || {}),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["daemon"] });
      void qc.invalidateQueries({ queryKey: ["revenue"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["system", "diagnostics"] });
    },
  });
}

export function useDaemonRunsQuery() {
  return useQuery({
    queryKey: ["daemon", "runs"],
    queryFn: () => apiFetch<{ runs: DaemonRunRecord[] }>("/api/daemon/runs?limit=20"),
  });
}

export function useDmTriggersQuery() {
  return useQuery({
    queryKey: ["revenue", "dm-triggers"],
    queryFn: () =>
      apiFetch<{ triggers: DmTriggerRecord[]; performance: DmPerformanceSummary }>(
        "/api/revenue/dm-triggers"
      ),
  });
}

export function useCreateDmTriggerMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      keyword: string;
      matchMode: "contains" | "exact";
      clipId?: string | null;
      linkedLandingPageId?: string | null;
      linkedOfferId?: string | null;
      dmOpeningMessage: string;
      dmFollowupMessage?: string | null;
    }) =>
      apiFetch<{ trigger: DmTriggerRecord }>("/api/revenue/dm-triggers", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["revenue", "dm-triggers"] });
    },
  });
}

export function useDeleteDmTriggerMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/revenue/dm-triggers/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["revenue", "dm-triggers"] });
    },
  });
}

export function useSimulateDmCommentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      commentText: string;
      authorHandle?: string;
      platform?: string;
      clipId?: string | null;
      geoCountry?: string;
      deviceType?: "mobile" | "desktop";
    }) =>
      apiFetch<DmSimulationResult>("/api/revenue/dm-triggers/simulate", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["revenue", "dm-triggers"] });
      void qc.invalidateQueries({ queryKey: ["affiliates", "attributions"] });
    },
  });
}

export function useLeadMagnetsQuery() {
  return useQuery({
    queryKey: ["revenue", "lead-magnets"],
    queryFn: () => apiFetch<{ leadMagnets: LeadMagnetRecord[] }>("/api/revenue/lead-magnets"),
  });
}

export function useGenerateLeadMagnetMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      title?: string;
      format: LeadMagnetFormat;
      niche?: string;
      linkedOfferId?: string | null;
      linkedClipId?: string | null;
      attachToLandingPageId?: string | null;
      ctaUrl?: string | null;
    }) =>
      apiFetch<{
        magnet: LeadMagnetRecord;
        attachedLandingPageSlug: string | null;
        provider: string;
      }>("/api/revenue/lead-magnets/generate", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["revenue", "lead-magnets"] });
      void qc.invalidateQueries({ queryKey: ["funnels"] });
    },
  });
}

export function useDeleteLeadMagnetMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/revenue/lead-magnets/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["revenue", "lead-magnets"] });
    },
  });
}

export function useWatchdogStatusQuery() {
  return useQuery({
    queryKey: ["revenue", "watchdog"],
    queryFn: () => apiFetch<{ report: WatchdogReport }>("/api/revenue/watchdog/status"),
  });
}

export function useRunWatchdogMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (autoFailover: boolean = true) =>
      apiFetch<{ report: WatchdogReport }>("/api/revenue/watchdog/run", {
        method: "POST",
        body: JSON.stringify({ autoFailover }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["revenue", "watchdog"] });
      void qc.invalidateQueries({ queryKey: ["affiliates", "links"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function usePersonaPanelMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clipId, autoFix = false }: { clipId: string; autoFix?: boolean }) =>
      apiFetch<{ panel: PersonaPanelResult }>(
        `/api/revenue/clips/${encodeURIComponent(clipId)}/persona-panel`,
        { method: "POST", body: JSON.stringify({ autoFix }) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useHealObjectionsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload?: {
      landingPageId?: string;
      sequenceId?: string;
      customComments?: string[];
      niche?: string;
    }) =>
      apiFetch<ObjectionHealResult>("/api/revenue/objections/heal", {
        method: "POST",
        body: JSON.stringify(payload || {}),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["funnels"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["system", "diagnostics"] });
    },
  });
}

export function useResurrectionCandidatesQuery() {
  return useQuery({
    queryKey: ["revenue", "resurrection"],
    queryFn: () =>
      apiFetch<ResurrectionCandidatesResponse>("/api/revenue/resurrection-candidates"),
  });
}

export function useExecuteResurrectionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      clipId: string;
      mode: "trial_reel_relaunch" | "geo_language_clone";
      locales?: Array<"de" | "fr" | "es" | "ja" | "pt">;
    }) =>
      apiFetch<ResurrectionExecuteResponse>("/api/revenue/resurrection/execute", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["revenue", "resurrection"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["affiliates", "links"] });
    },
  });
}

export function useUgcPacksQuery() {
  return useQuery({
    queryKey: ["revenue", "ugc-packs"],
    queryFn: () => apiFetch<{ packs: UgcPackRecord[] }>("/api/revenue/ugc-packs"),
  });
}
