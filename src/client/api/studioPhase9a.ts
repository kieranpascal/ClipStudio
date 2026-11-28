import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ClipBatchOperation,
  ClipBatchOperationResponse,
  ClipForkResponse,
  ClipRecord,
  RenderProfileSpec,
  StudioPresetPack,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useClipBatchMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      clipIds: string[];
      operation: ClipBatchOperation;
      qaStatus?: "pending" | "approved" | "review" | "rejected";
      tags?: string[];
      confirmDelete?: boolean;
    }) =>
      apiFetch<ClipBatchOperationResponse>("/api/studio/clips/batch", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useForkClipMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      clipId,
      ...body
    }: {
      clipId: string;
      variantLabel?: string;
      hookBannerText?: string;
      transcript?: string;
      createExperiment?: boolean;
      experimentName?: string;
    }) =>
      apiFetch<ClipForkResponse>(`/api/studio/clips/${encodeURIComponent(clipId)}/fork`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["clip-variants", vars.clipId] });
      void qc.invalidateQueries({ queryKey: ["experiments"] });
    },
  });
}

export function useClipVariantsQuery(clipId: string | null, enabled = true) {
  return useQuery({
    queryKey: ["clip-variants", clipId],
    enabled: Boolean(clipId) && enabled,
    queryFn: () =>
      apiFetch<{ rootClipId: string; variants: ClipRecord[] }>(
        `/api/studio/clips/${encodeURIComponent(clipId!)}/variants`
      ),
  });
}

export function useRenderProfilesQuery() {
  return useQuery({
    queryKey: ["studio-render-profiles"],
    queryFn: () => apiFetch<{ profiles: RenderProfileSpec[] }>("/api/studio/render-profiles"),
    staleTime: 60_000,
  });
}

export function useExportPresetPackMutation() {
  return useMutation({
    mutationFn: () => apiFetch<StudioPresetPack>("/api/studio/presets/export"),
  });
}

export function useImportPresetPackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (pack: Record<string, unknown>) =>
      apiFetch<StudioPresetPack>("/api/studio/presets/import", {
        method: "POST",
        body: JSON.stringify(pack),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["studio-capabilities"] });
      void qc.invalidateQueries({ queryKey: ["system", "config"] });
    },
  });
}
