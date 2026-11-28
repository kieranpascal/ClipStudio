import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  CausalCreditReport,
  CrossNicheTransferResponse,
  GenerateMotionCardResponse,
  InstallPlaybookPackResponse,
  MatchBeatsResponse,
  MorningBriefingResponse,
  MotionCardTemplateId,
  PlaybookPackId,
  PlaybookPackSpec,
  PlaybookRuleRecord,
  PsychoacousticScanResponse,
  RedTeamPreMortemResult,
  RivalMonetizationProfileRecord,
  StudioTelemetryScanRecord,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useMorningBriefingQuery() {
  return useQuery({
    queryKey: ["revenue", "briefing"],
    queryFn: () => apiFetch<MorningBriefingResponse>("/api/revenue/briefing"),
  });
}

export function useRivalXrayListQuery() {
  return useQuery({
    queryKey: ["research", "rival-xray"],
    queryFn: () =>
      apiFetch<{ profiles: RivalMonetizationProfileRecord[] }>("/api/research/rival-xray"),
  });
}

export function useRunRivalXrayMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      signalId?: string;
      competitorHandle: string;
      platform: string;
      sourceUrl?: string;
      transcriptOrNotes: string;
    }) =>
      apiFetch<{ profile: RivalMonetizationProfileRecord; provider: string }>(
        "/api/research/rival-xray",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["research", "rival-xray"] });
    },
  });
}

export function useCrossNicheTransferMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      sourceSignalId?: string;
      sourceRuleId?: string;
      sourceBlueprintText?: string;
      sourceNiche: string;
      targetNiche: string;
      targetPlatform: string;
      saveToPlaybook?: boolean;
      createClip?: boolean;
    }) =>
      apiFetch<CrossNicheTransferResponse>("/api/research/cross-niche-transfer", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useCausalCreditQuery() {
  return useQuery({
    queryKey: ["brain", "causal-credit"],
    queryFn: () => apiFetch<CausalCreditReport>("/api/brain/causal-credit"),
  });
}

export function useSyncCausalCreditMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ruleIds?: string[]) =>
      apiFetch<{ report: CausalCreditReport; updatedRules: PlaybookRuleRecord[] }>(
        "/api/brain/causal-credit/sync",
        {
          method: "POST",
          body: JSON.stringify({ ruleIds }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "causal-credit"] });
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
    },
  });
}

export function usePlaybookPacksQuery() {
  return useQuery({
    queryKey: ["brain", "playbook-packs"],
    queryFn: () => apiFetch<{ packs: PlaybookPackSpec[] }>("/api/brain/playbook/packs"),
  });
}

export function useInstallPlaybookPackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (packId: PlaybookPackId) =>
      apiFetch<InstallPlaybookPackResponse>("/api/brain/playbook/install-pack", {
        method: "POST",
        body: JSON.stringify({ packId }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["brain", "playbook"] });
      void qc.invalidateQueries({ queryKey: ["brain", "causal-credit"] });
    },
  });
}

export function useRedTeamPreMortemMutation() {
  return useMutation({
    mutationFn: (payload: {
      missionId?: string;
      clipId?: string;
      draftBrief?: string;
      niche?: string;
      platform?: string;
    }) =>
      apiFetch<{ preMortem: RedTeamPreMortemResult }>("/api/brain/red-team", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  });
}

export function useClipTelemetryQuery(clipId: string) {
  return useQuery({
    queryKey: ["studio", "telemetry", clipId],
    enabled: Boolean(clipId),
    queryFn: () =>
      apiFetch<{ scans: StudioTelemetryScanRecord[] }>(
        `/api/studio/clips/${encodeURIComponent(clipId)}/telemetry`
      ),
  });
}

export function useRunPsychoacousticScanMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clipId, assetId }: { clipId: string; assetId?: string }) =>
      apiFetch<PsychoacousticScanResponse>(
        `/api/studio/clips/${encodeURIComponent(clipId)}/psychoacoustic-scan`,
        {
          method: "POST",
          body: JSON.stringify(assetId ? { assetId } : {}),
        }
      ),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ["studio", "telemetry", vars.clipId] });
    },
  });
}

export function useSynthesizeMotionCardMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      template: MotionCardTemplateId;
      headline: string;
      metricValue: string;
      subtitle: string;
      accentColor?: string;
      clipId?: string;
      durationSec?: number;
    }) =>
      apiFetch<GenerateMotionCardResponse>("/api/ai-lab/motion-cards/generate", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["media-lab", "vault"] });
      void qc.invalidateQueries({ queryKey: ["studio"] });
    },
  });
}

export function useMatchBeatsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      clipId: string;
      scriptOverride?: string;
      injectIntoClip?: boolean;
    }) =>
      apiFetch<MatchBeatsResponse>("/api/assets/match-beats", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}
