import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  BrainPolicyConfig,
  CompiledPromptBlock,
  LearningCycleReport,
  PlaybookDomain,
  PlaybookRuleRecord,
  PlaybookRuleStatus,
  ReflectionTrace,
  SwipeFileEntry,
  TrainingFeedbackRecord,
} from "../../shared/types";
import { apiFetch } from "./client";

export function usePlaybookRules(
  enabled: boolean,
  filters?: { domain?: PlaybookDomain | ""; status?: PlaybookRuleStatus | ""; niche?: string; q?: string }
) {
  return useQuery({
    queryKey: ["brain", "playbook", filters || {}],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.domain) params.set("domain", filters.domain);
      if (filters?.status) params.set("status", filters.status);
      if (filters?.niche) params.set("niche", filters.niche);
      if (filters?.q) params.set("q", filters.q);
      const qs = params.toString() ? `?${params.toString()}` : "";
      return apiFetch<{ rules: PlaybookRuleRecord[] }>(`/api/brain/playbook${qs}`);
    },
    enabled,
  });
}

export function useCreatePlaybookRuleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      domain: PlaybookDomain;
      niche?: string | null;
      platform?: string | null;
      ruleText: string;
      isAntiPattern?: boolean;
      confidenceScore?: number;
      sampleSize?: number;
      status?: PlaybookRuleStatus;
      rationale?: string | null;
    }) =>
      apiFetch<{ rule: PlaybookRuleRecord }>("/api/brain/playbook", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
      void qc.invalidateQueries({ queryKey: ["brain", "prompt-preview"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function usePatchPlaybookRuleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      id: string;
      action: "update" | "promote" | "demote" | "retire" | "replace";
      ruleText?: string;
      status?: PlaybookRuleStatus;
      isAntiPattern?: boolean;
      rationale?: string;
    }) => {
      const { id, ...body } = input;
      return apiFetch<{ rule: PlaybookRuleRecord }>(`/api/brain/playbook/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
      void qc.invalidateQueries({ queryKey: ["brain", "prompt-preview"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useMergePlaybookRulesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      sourceRuleIds: string[];
      mergedRuleText: string;
      domain?: PlaybookDomain;
      rationale?: string;
    }) =>
      apiFetch<{ merged: PlaybookRuleRecord; retiredIds: string[] }>("/api/brain/playbook/merge", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
      void qc.invalidateQueries({ queryKey: ["brain", "prompt-preview"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useDeletePlaybookRuleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/brain/playbook/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
      void qc.invalidateQueries({ queryKey: ["brain", "prompt-preview"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function usePromptPreview(
  enabled: boolean,
  input: { domain: PlaybookDomain; niche?: string; platform?: string }
) {
  return useQuery({
    queryKey: ["brain", "prompt-preview", input],
    queryFn: () => {
      const params = new URLSearchParams({ domain: input.domain });
      if (input.niche) params.set("niche", input.niche);
      if (input.platform) params.set("platform", input.platform);
      return apiFetch<{ compiled: CompiledPromptBlock }>(
        `/api/brain/prompt-preview?${params.toString()}`
      );
    },
    enabled,
  });
}

export function useReflectDraftMutation() {
  return useMutation({
    mutationFn: (input: {
      domain: PlaybookDomain;
      niche?: string;
      platform?: string;
      topic: string;
      draft?: string;
      maxPasses?: number;
    }) =>
      apiFetch<{ trace: ReflectionTrace }>("/api/brain/reflect", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  });
}

export function useBrainFeedback(enabled: boolean) {
  return useQuery({
    queryKey: ["brain", "feedback"],
    queryFn: () => apiFetch<{ feedback: TrainingFeedbackRecord[] }>("/api/brain/feedback"),
    enabled,
  });
}

export function usePromoteFeedbackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { feedbackId: string; domain?: PlaybookDomain; ruleText?: string }) =>
      apiFetch<{ feedback: TrainingFeedbackRecord; rule: PlaybookRuleRecord }>(
        `/api/brain/feedback/${encodeURIComponent(input.feedbackId)}/promote`,
        {
          method: "POST",
          body: JSON.stringify({
            ...(input.domain ? { domain: input.domain } : {}),
            ...(input.ruleText ? { ruleText: input.ruleText } : {}),
          }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "feedback"] });
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useSwipeFile(
  enabled: boolean,
  filters?: { domain?: string; niche?: string; q?: string }
) {
  return useQuery({
    queryKey: ["brain", "swipe-file", filters || {}],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.domain) params.set("domain", filters.domain);
      if (filters?.niche) params.set("niche", filters.niche);
      if (filters?.q) params.set("q", filters.q);
      const qs = params.toString() ? `?${params.toString()}` : "";
      return apiFetch<{ entries: SwipeFileEntry[] }>(`/api/brain/swipe-file${qs}`);
    },
    enabled,
  });
}

export function useCreateSwipeEntryMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      domain: PlaybookDomain;
      niche?: string;
      platform?: string;
      contentText: string;
      userNote?: string;
      sourceUrl?: string;
    }) =>
      apiFetch<{ entry: SwipeFileEntry }>("/api/brain/swipe-file", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "swipe-file"] });
      void qc.invalidateQueries({ queryKey: ["brain", "feedback"] });
      void qc.invalidateQueries({ queryKey: ["brain", "prompt-preview"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useDeleteSwipeEntryMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/brain/swipe-file/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "swipe-file"] });
      void qc.invalidateQueries({ queryKey: ["brain", "feedback"] });
      void qc.invalidateQueries({ queryKey: ["brain", "prompt-preview"] });
    },
  });
}

export function useBrainPolicy(enabled: boolean) {
  return useQuery({
    queryKey: ["brain", "policy"],
    queryFn: () => apiFetch<{ policy: BrainPolicyConfig }>("/api/brain/policy"),
    enabled,
  });
}

export function usePatchBrainPolicyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<BrainPolicyConfig>) =>
      apiFetch<{ policy: BrainPolicyConfig }>("/api/brain/policy", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "policy"] });
      void qc.invalidateQueries({ queryKey: ["brain", "prompt-preview"] });
      void qc.invalidateQueries({ queryKey: ["system", "stats"] });
    },
  });
}

export function useRunLearningCycleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<{ report: LearningCycleReport; policy: BrainPolicyConfig }>(
        "/api/brain/learning/run-now",
        { method: "POST" }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
      void qc.invalidateQueries({ queryKey: ["brain", "policy"] });
      void qc.invalidateQueries({ queryKey: ["brain", "feedback"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
