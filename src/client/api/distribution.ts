import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ChannelFleetAccount,
  ClipRecord,
  ComplianceCheckResult,
  DistributionPlatformId,
  PlatformExpansionPack,
  PublishQueueItem,
  PublishReadinessResponse,
  SyndicationDryRunResult,
  SyndicationRuleV2,
} from "../../shared/types";
import { apiFetch } from "./client";

export function usePublishQueueQuery(enabled = true) {
  return useQuery({
    queryKey: ["distribution", "queue"],
    queryFn: () => apiFetch<{ items: PublishQueueItem[] }>("/api/distribution/queue"),
    enabled,
  });
}

export function useClipReadinessQuery(
  clipId: string | null,
  platform?: string,
  enabled = true
) {
  return useQuery({
    queryKey: ["distribution", "readiness", clipId, platform ?? "default"],
    queryFn: () => {
      const qs = platform ? `?platform=${encodeURIComponent(platform)}` : "";
      return apiFetch<PublishReadinessResponse>(
        `/api/distribution/queue/${encodeURIComponent(clipId!)}/readiness${qs}`
      );
    },
    enabled: Boolean(clipId) && enabled,
  });
}

export function useScheduleClipMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      clipId: string;
      scheduledFor: string;
      targetPlatform?: DistributionPlatformId;
      assignedChannelId?: string;
    }) =>
      apiFetch<{ clip: ClipRecord; compliance: ComplianceCheckResult }>(
        "/api/distribution/queue/schedule",
        { method: "POST", body: JSON.stringify(input) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "queue"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useReorderQueueMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderedClipIds: string[]) =>
      apiFetch<{ updatedCount: number }>("/api/distribution/queue/reorder", {
        method: "POST",
        body: JSON.stringify({ orderedClipIds }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "queue"] });
    },
  });
}

export function useTriggerPublishMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      clipId: string;
      targetPlatform?: DistributionPlatformId;
      live?: boolean;
      approvedGateId?: string;
    }) =>
      apiFetch<{
        status: "published" | "ready_draft" | "awaiting_approval";
        clip: ClipRecord;
        compliance: ComplianceCheckResult;
        approvalGate?: { id: string; toolName: string; previewSummary: string; status: string };
      }>(`/api/distribution/queue/${encodeURIComponent(input.clipId)}/publish`, {
        method: "POST",
        body: JSON.stringify({
          targetPlatform: input.targetPlatform ?? "YouTube Shorts",
          live: input.live ?? true,
          approvedGateId: input.approvedGateId,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "queue"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
    },
  });
}

export function useSyndicationRulesQuery(enabled = true) {
  return useQuery({
    queryKey: ["distribution", "syndication"],
    queryFn: () => apiFetch<{ rules: SyndicationRuleV2[] }>("/api/distribution/syndication"),
    enabled,
  });
}

export function useUpsertSyndicationRuleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      apiFetch<{ rule: SyndicationRuleV2 }>("/api/distribution/syndication", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "syndication"] });
    },
  });
}

export function useDeleteSyndicationRuleMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ruleId: string) =>
      apiFetch<{ deleted: boolean }>(`/api/distribution/syndication/${encodeURIComponent(ruleId)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "syndication"] });
    },
  });
}

export function useDryRunSyndicationMutation() {
  return useMutation({
    mutationFn: (ruleId: string) =>
      apiFetch<SyndicationDryRunResult>(
        `/api/distribution/syndication/${encodeURIComponent(ruleId)}/dry-run`,
        { method: "POST" }
      ),
  });
}

export function useGraduateTrialReelMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { clipId: string; ruleId: string; dryRun?: boolean; approvedGateId?: string }) =>
      apiFetch<{
        status: string;
        clipId: string;
        targetPlatforms: DistributionPlatformId[];
        approvalGate?: { id: string; previewSummary: string; status: string };
      }>("/api/distribution/syndication/graduate-trial", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "queue"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
    },
  });
}

export function useExpand12PlatformsMutation() {
  return useMutation({
    mutationFn: (input: {
      clipId?: string;
      title?: string;
      niche?: string;
      ctaSlug?: string;
      ctaType?: "go" | "lp";
      jurisdiction?: "UK" | "US" | "EU";
    }) =>
      apiFetch<{
        clipId: string | null;
        title: string;
        niche: string;
        ctaLink: string;
        disclosure: string;
        packs: PlatformExpansionPack[];
      }>("/api/distribution/expand", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  });
}

export function useChannelFleetQuery(enabled = true) {
  return useQuery({
    queryKey: ["distribution", "fleet"],
    queryFn: () => apiFetch<{ channels: ChannelFleetAccount[] }>("/api/distribution/fleet"),
    enabled,
  });
}

export function useCreateFleetChannelMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      apiFetch<{ channel: ChannelFleetAccount }>("/api/distribution/fleet", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "fleet"] });
    },
  });
}

export function useDeleteFleetChannelMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/distribution/fleet/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "fleet"] });
    },
  });
}
