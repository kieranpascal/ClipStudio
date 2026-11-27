import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  BuyingIntentCommentRecord,
  CommentAnalysisResult,
  CounterClipResult,
  DeepScanResult,
  FormatDnaResult,
  FormatDnaSpec,
  GapScanResult,
  PlaybookDomain,
  PlaybookRuleRecord,
  ResearchSignalRecord,
  SaveFormatDnaResult,
  SignalsListResult,
} from "../../shared/types";
import { apiFetch } from "./client";

export * from "./researchFeeds";

export interface SignalFilters {
  type?: string;
  niche?: string;
  platform?: string;
  status?: string;
  q?: string;
  limit?: number;
}

export function useResearchSignals(enabled: boolean, filters: SignalFilters = {}) {
  return useQuery({
    queryKey: ["research", "signals", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters.type && filters.type !== "all") params.set("type", filters.type);
      if (filters.niche && filters.niche !== "all") params.set("niche", filters.niche);
      if (filters.platform && filters.platform !== "all") params.set("platform", filters.platform);
      if (filters.status && filters.status !== "all") params.set("status", filters.status);
      if (filters.q?.trim()) params.set("q", filters.q.trim());
      if (filters.limit) params.set("limit", String(filters.limit));
      const qs = params.toString() ? `?${params.toString()}` : "";
      return apiFetch<SignalsListResult>(`/api/research/signals${qs}`);
    },
    enabled,
  });
}

export function useDeepScanMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      query: string;
      niche?: string;
      platform?: string;
      autoPinTop?: boolean;
      maxResults?: number;
    }) =>
      apiFetch<DeepScanResult>("/api/research/deep-scan", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function usePatchSignalMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      id: string;
      status?: string;
      pinned?: boolean;
      notes?: string;
      assignedOfferId?: string | null;
      hookMechanic?: string;
    }) => {
      const { id, ...body } = input;
      return apiFetch<{ signal: ResearchSignalRecord }>(
        `/api/research/signals/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          body: JSON.stringify(body),
        }
      );
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function usePromoteSignalPlaybookMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      signalId: string;
      domain?: PlaybookDomain;
      ruleText?: string;
      rationale?: string;
    }) =>
      apiFetch<{ signal: ResearchSignalRecord; rule: PlaybookRuleRecord }>(
        `/api/research/signals/${encodeURIComponent(input.signalId)}/promote-playbook`,
        {
          method: "POST",
          body: JSON.stringify({
            domain: input.domain || "hook",
            ...(input.ruleText ? { ruleText: input.ruleText } : {}),
            ...(input.rationale ? { rationale: input.rationale } : {}),
          }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research"] });
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useCreateClipFromSignalMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (signalId: string) =>
      apiFetch<CounterClipResult>(
        `/api/research/signals/${encodeURIComponent(signalId)}/create-clip`,
        { method: "POST" }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useGapScanMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      niche?: string;
      freshness?: "24h" | "7d" | "30d";
      customQuery?: string;
      competitorChannels?: string[];
    }) =>
      apiFetch<GapScanResult>("/api/research/gaps", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useCounterClipMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      signalId?: string;
      rivalTitle: string;
      rivalTranscript?: string;
      rivalChannel?: string;
      niche?: string;
      platform?: string;
      hookMechanic?: string;
      counterHookBanner?: string;
      recommendedTemplate?: string;
      weaknessToExploit?: string;
    }) =>
      apiFetch<CounterClipResult>("/api/research/counter-clip", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useExtractFormatDnaMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      sourceUrl?: string;
      transcript?: string;
      notes?: string;
      title?: string;
      niche?: string;
      platform?: string;
    }) =>
      apiFetch<FormatDnaResult>("/api/research/format-dna", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research"] });
    },
  });
}

export function useSaveFormatDnaMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      signalId?: string;
      dna?: FormatDnaSpec;
      domain?: PlaybookDomain;
      saveToPlaybook?: boolean;
      saveToSwipeFile?: boolean;
      ruleText?: string;
      userNote?: string;
    }) =>
      apiFetch<SaveFormatDnaResult>("/api/research/format-dna/save-to-playbook", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research"] });
      void qc.invalidateQueries({ queryKey: ["brain"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useAnalyzeCommentsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      niche?: string;
      topicQuery?: string;
      platform?: string;
      rawComments?: string;
    }) =>
      apiFetch<CommentAnalysisResult>("/api/research/comments/analyze", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research"] });
    },
  });
}

export function useBuyingIntentInbox(enabled: boolean) {
  return useQuery({
    queryKey: ["research", "buying-intent"],
    queryFn: () =>
      apiFetch<{
        comments: BuyingIntentCommentRecord[];
        offers: Array<{ id: string; partnerName: string; niche: string | null; offerHook: string }>;
        slugs: Array<{ slug: string; label: string; kind: "go" | "lp" }>;
      }>("/api/research/comments/draft-reply"),
    enabled,
  });
}

export function useDraftReplyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      commentId?: string;
      commentText: string;
      authorHandle?: string;
      niche?: string;
      platform?: string;
      offerId?: string | null;
      action?: "draft" | "approve" | "copy" | "promote_idea";
      draftReply?: string;
    }) =>
      apiFetch<{
        comment: BuyingIntentCommentRecord;
        draftReply: string;
        matchedSlug: string;
        matchedOffer: string;
        promotedSignalId: string | null;
      }>("/api/research/comments/draft-reply", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research"] });
    },
  });
}
