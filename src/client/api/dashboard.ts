import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  DashboardSummaryResponse,
  DataMode,
  PublishStatus,
  QaStatus,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useDashboardSummary(mode: DataMode, enabled: boolean) {
  return useQuery({
    queryKey: ["dashboard", "summary", mode],
    queryFn: () =>
      apiFetch<DashboardSummaryResponse>(
        `/api/dashboard/summary?mode=${encodeURIComponent(mode)}`
      ),
    enabled,
    refetchInterval: 20_000,
  });
}

export function useQuickUpdateClipStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      clipId: string;
      publishStatus?: PublishStatus;
      qaStatus?: QaStatus;
      scheduledFor?: string | null;
    }) =>
      apiFetch<{
        clip: { id: string; publishStatus: string; qaStatus: string; updatedAt: string };
      }>(`/api/dashboard/clips/${encodeURIComponent(input.clipId)}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          publishStatus: input.publishStatus,
          qaStatus: input.qaStatus,
          scheduledFor: input.scheduledFor,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["system", "audit"] });
    },
  });
}

export function usePromoteExperimentWinnerMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { experimentId: string; armId?: string; ruleText?: string }) =>
      apiFetch<{
        experimentId: string;
        winnerArmId: string;
        ruleId: string;
        ruleText: string;
      }>(`/api/dashboard/experiments/${encodeURIComponent(input.experimentId)}/promote`, {
        method: "POST",
        body: JSON.stringify({
          armId: input.armId,
          ruleText: input.ruleText,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["system"] });
    },
  });
}
