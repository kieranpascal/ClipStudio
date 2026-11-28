import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ClipCreateInput,
  ClipHealthScore,
  ClipMediaAssetRecord,
  ClipRecord,
  ComplianceCheckResult,
  HookGradeResult,
  LocalizedTrack,
  StudioCapabilitiesResponse,
  SupportedLocale,
  TrialReelHookVariant,
} from "../../shared/types";
import { apiFetch } from "./client";

export * from "./studioMedia";

export function useClipsQuery(filters?: { format?: string; qaStatus?: string; search?: string }) {
  const params = new URLSearchParams();
  if (filters?.format && filters.format !== "all") params.set("format", filters.format);
  if (filters?.qaStatus && filters.qaStatus !== "all") params.set("qaStatus", filters.qaStatus);
  if (filters?.search?.trim()) params.set("search", filters.search.trim());
  const qs = params.toString();

  return useQuery({
    queryKey: ["clips", qs],
    queryFn: () =>
      apiFetch<{ clips: ClipRecord[]; total: number }>(`/api/clips${qs ? `?${qs}` : ""}`),
  });
}

export function useClipAssetsQuery(clipId: string | null) {
  return useQuery({
    queryKey: ["clip-assets", clipId],
    enabled: Boolean(clipId),
    queryFn: () =>
      apiFetch<{ assets: ClipMediaAssetRecord[] }>(`/api/studio/clips/${clipId}/assets`),
  });
}

export function useStudioCapabilitiesQuery() {
  return useQuery({
    queryKey: ["studio-capabilities"],
    queryFn: () => apiFetch<StudioCapabilitiesResponse>("/api/studio/capabilities"),
  });
}

export function useCreateClipMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ClipCreateInput) =>
      apiFetch<{ clip: ClipRecord }>("/api/clips", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });
}

export function useUpdateClipMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clipId, patch }: { clipId: string; patch: Record<string, unknown> }) =>
      apiFetch<{ clip: ClipRecord }>(`/api/clips/${clipId}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });
}

export function useDeleteClipMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (clipId: string) =>
      apiFetch<{ deleted: boolean }>(`/api/clips/${clipId}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useBatchTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiFetch<{ updatedCount: number; clips: ClipRecord[] }>("/api/clips/batch-template", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useGradeHookMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (clipId: string) =>
      apiFetch<{
        clip: ClipRecord;
        overallScore: number;
        score: number;
        grade: HookGradeResult;
        clipHealth: ClipHealthScore;
      }>(`/api/studio/clips/${clipId}/hook-grade`, { method: "POST", body: JSON.stringify({}) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useClipHealthMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (clipId: string) =>
      apiFetch<{ clip: ClipRecord; clipHealth: ClipHealthScore }>(
        `/api/studio/clips/${clipId}/health`,
        { method: "POST", body: JSON.stringify({}) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useClipQaMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (clipId: string) =>
      apiFetch<{ clip: ClipRecord; qaResult: Record<string, unknown> }>(
        `/api/studio/clips/${clipId}/qa`,
        { method: "POST", body: JSON.stringify({}) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useTrialReelHooksMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (clipId: string) =>
      apiFetch<{
        clip: ClipRecord;
        trialReelGroupId: string;
        variants: TrialReelHookVariant[];
      }>(`/api/studio/clips/${clipId}/trial-hooks`, { method: "POST", body: JSON.stringify({}) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useComplianceCheckMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      clipId,
      ...body
    }: {
      clipId: string;
      targetPlatform?: string;
      durationTargetMode?: "shorts_rapid_25_58" | "tiktok_rewards_65_90";
      audioRoyaltyFreeVerified?: boolean;
    }) =>
      apiFetch<{ clip: ClipRecord; compliance: ComplianceCheckResult }>(
        `/api/studio/clips/${clipId}/compliance-check`,
        { method: "POST", body: JSON.stringify(body) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useApplyDisclosureMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      clipId,
      jurisdiction = "UK",
    }: {
      clipId: string;
      jurisdiction?: "UK" | "US" | "EU";
    }) =>
      apiFetch<{ clip: ClipRecord; compliance: ComplianceCheckResult }>(
        `/api/studio/clips/${clipId}/compliance-disclosure`,
        { method: "POST", body: JSON.stringify({ jurisdiction }) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useLocalizeClipMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clipId, locale }: { clipId: string; locale: SupportedLocale }) =>
      apiFetch<{ clip: ClipRecord; track: LocalizedTrack; provider: string }>(
        `/api/studio/clips/${clipId}/localize`,
        { method: "POST", body: JSON.stringify({ locale }) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}
