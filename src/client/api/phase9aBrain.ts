import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  PlaybookLineageResponse,
  PlaybookRollbackResponse,
  ReadyWinnersResponse,
} from "../../shared/types";
import { apiFetch } from "./client";

export function usePlaybookLineageQuery(ruleId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["brain", "playbook", "lineage", ruleId],
    enabled: Boolean(ruleId) && enabled,
    queryFn: () =>
      apiFetch<PlaybookLineageResponse>(
        `/api/brain/playbook/${encodeURIComponent(ruleId!)}/lineage`
      ),
  });
}

export function useRollbackPlaybookMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      ruleId,
      targetRuleId,
      rationale,
    }: {
      ruleId: string;
      targetRuleId: string;
      rationale?: string;
    }) =>
      apiFetch<PlaybookRollbackResponse>(
        `/api/brain/playbook/${encodeURIComponent(ruleId)}/rollback`,
        {
          method: "POST",
          body: JSON.stringify({ targetRuleId, rationale }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
      void qc.invalidateQueries({ queryKey: ["brain", "prompt-preview"] });
      void qc.invalidateQueries({ queryKey: ["system", "audit"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useReadyWinnersQuery(enabled = true) {
  return useQuery({
    queryKey: ["experiments", "ready-winners"],
    queryFn: () => apiFetch<ReadyWinnersResponse>("/api/experiments/ready-winners"),
    enabled,
    refetchInterval: 30_000,
  });
}
