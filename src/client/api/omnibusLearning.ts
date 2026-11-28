import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AtomizedClipPack,
  DistributionProviderRecord,
  DistributionProviderType,
  IngestionConnectorType,
  IngestionSourceRecord,
  IntelligenceBriefingRecord,
  NarrativeClusterRecord,
  OmnibusIngestReport,
  PolicyRadarAlertRecord,
  ProviderCatalogItem,
  ProviderDispatchResult,
  ProviderQuotaAdvisory,
  ProviderTestResult,
  SaasLaunchRadarItem,
  SkillGapDiagnosisResponse,
  SourceRoiReport,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useDistributionProvidersQuery(enabled = true) {
  return useQuery({
    queryKey: ["distribution", "providers"],
    queryFn: () =>
      apiFetch<{
        providers: DistributionProviderRecord[];
        catalog: ProviderCatalogItem[];
        advisories: ProviderQuotaAdvisory[];
      }>("/api/distribution/providers"),
    enabled,
  });
}

export function useCreateDistributionProviderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      providerType: DistributionProviderType;
      label: string;
      baseUrl: string;
      apiToken?: string;
      connectedChannels?: string[];
    }) =>
      apiFetch<{ provider: DistributionProviderRecord }>("/api/distribution/providers", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "providers"] });
    },
  });
}

export function useDeleteDistributionProviderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/distribution/providers/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "providers"] });
    },
  });
}

export function useTestDistributionProviderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; dryRun?: boolean }) =>
      apiFetch<ProviderTestResult>(`/api/distribution/providers/${vars.id}/test`, {
        method: "POST",
        body: JSON.stringify({ dryRun: vars.dryRun ?? true }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "providers"] });
    },
  });
}

export function useDispatchProviderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      id: string;
      clipId?: string;
      title?: string;
      caption?: string;
      targetChannels?: string[];
      dryRun?: boolean;
    }) =>
      apiFetch<ProviderDispatchResult>(`/api/distribution/providers/${vars.id}/dispatch`, {
        method: "POST",
        body: JSON.stringify({
          clipId: vars.clipId,
          title: vars.title,
          caption: vars.caption,
          targetChannels: vars.targetChannels,
          dryRun: vars.dryRun ?? true,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "providers"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
    },
  });
}

export function useAtomizeClipOmnibusMutation() {
  return useMutation({
    mutationFn: (vars: { clipId: string; goSlug?: string; lpSlug?: string; jurisdiction?: "UK" | "US" | "EU" }) =>
      apiFetch<{ pack: AtomizedClipPack }>(`/api/distribution/atomize/${vars.clipId}`, {
        method: "POST",
        body: JSON.stringify({
          goSlug: vars.goSlug,
          lpSlug: vars.lpSlug,
          jurisdiction: vars.jurisdiction ?? "UK",
        }),
      }),
  });
}

export function useOmnibusSourcesQuery(enabled = true) {
  return useQuery({
    queryKey: ["omnibus", "sources"],
    queryFn: () => apiFetch<{ sources: IngestionSourceRecord[] }>("/api/omnibus/sources"),
    enabled,
  });
}

export function useCreateOmnibusSourceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      name: string;
      connectorType: IngestionConnectorType;
      urlOrQuery: string;
      niche?: string;
      category?: string;
    }) =>
      apiFetch<{ source: IngestionSourceRecord }>("/api/omnibus/sources", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["omnibus"] });
    },
  });
}

export function useImportOpmlMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { opmlXml: string; niche?: string; category?: string }) =>
      apiFetch<{ importedCount: number; sources: IngestionSourceRecord[] }>(
        "/api/omnibus/sources/import-opml",
        { method: "POST", body: JSON.stringify(body) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["omnibus"] });
    },
  });
}

export function useRunOmnibusIngestMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { dryRun?: boolean; sourceIds?: string[] }) =>
      apiFetch<OmnibusIngestReport>("/api/omnibus/ingest", {
        method: "POST",
        body: JSON.stringify({ dryRun: body.dryRun ?? true, sourceIds: body.sourceIds }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["omnibus"] });
      void qc.invalidateQueries({ queryKey: ["research"] });
    },
  });
}

export function useNarrativeClustersQuery(enabled = true) {
  return useQuery({
    queryKey: ["omnibus", "clusters"],
    queryFn: () => apiFetch<{ clusters: NarrativeClusterRecord[] }>("/api/omnibus/clusters"),
    enabled,
  });
}

export function useLaunchRadarQuery(enabled = true) {
  return useQuery({
    queryKey: ["omnibus", "launch-radar"],
    queryFn: () => apiFetch<{ launches: SaasLaunchRadarItem[] }>("/api/omnibus/launch-radar"),
    enabled,
  });
}

export function useSpinUpLaunchMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (launchId: string) =>
      apiFetch<{ offerId: string; clipId: string; title: string }>(
        `/api/omnibus/launch-radar/${encodeURIComponent(launchId)}/spin-up`,
        { method: "POST", body: JSON.stringify({}) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["omnibus"] });
      void qc.invalidateQueries({ queryKey: ["affiliates"] });
      void qc.invalidateQueries({ queryKey: ["studio", "clips"] });
    },
  });
}

export function useSourceRoiQuery(enabled = true) {
  return useQuery({
    queryKey: ["omnibus", "source-roi"],
    queryFn: () => apiFetch<SourceRoiReport>("/api/omnibus/source-roi"),
    enabled,
  });
}

export function usePauseLowRoiSourcesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sourceIds?: string[]) =>
      apiFetch<{ pausedIds: string[]; report: SourceRoiReport }>(
        "/api/omnibus/source-roi/pause-low-roi",
        { method: "POST", body: JSON.stringify({ sourceIds }) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["omnibus"] });
    },
  });
}

export function usePolicyRadarQuery(enabled = true) {
  return useQuery({
    queryKey: ["learning", "policy-radar"],
    queryFn: () => apiFetch<{ alerts: PolicyRadarAlertRecord[] }>("/api/learning/policy-radar"),
    enabled,
  });
}

export function useScanPolicyRadarMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body?: { dryRun?: boolean; sourceUrl?: string }) =>
      apiFetch<{ scannedCount: number; newlyDetectedCount: number; alerts: PolicyRadarAlertRecord[] }>(
        "/api/learning/policy-radar/scan",
        { method: "POST", body: JSON.stringify(body ?? { dryRun: true }) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["learning", "policy-radar"] });
      void qc.invalidateQueries({ queryKey: ["academy"] });
    },
  });
}

export function useUpdatePolicyStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; status: "acknowledged" | "dismissed" }) =>
      apiFetch<{ alert: PolicyRadarAlertRecord }>(`/api/learning/policy-radar/${vars.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: vars.status }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["learning", "policy-radar"] });
      void qc.invalidateQueries({ queryKey: ["academy"] });
    },
  });
}

export function useApplyPolicyPatchMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; approvedGateId?: string }) =>
      apiFetch<{ status: string; approveToken?: string; alert: PolicyRadarAlertRecord }>(
        `/api/learning/policy-radar/${vars.id}/apply-patch`,
        { method: "POST", body: JSON.stringify({ approvedGateId: vars.approvedGateId }) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["learning", "policy-radar"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
      void qc.invalidateQueries({ queryKey: ["academy"] });
    },
  });
}

export function useIntelligenceBriefingsQuery(enabled = true) {
  return useQuery({
    queryKey: ["learning", "briefings"],
    queryFn: () => apiFetch<{ briefings: IntelligenceBriefingRecord[] }>("/api/learning/briefings"),
    enabled,
  });
}

export function useGenerateBriefingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { cadence: "daily" | "weekly"; includeAudioWav: boolean }) =>
      apiFetch<{ briefing: IntelligenceBriefingRecord }>("/api/learning/briefings/generate", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["learning", "briefings"] });
      void qc.invalidateQueries({ queryKey: ["academy"] });
    },
  });
}

export function usePushBriefingRemoteMutation() {
  return useMutation({
    mutationFn: (vars: { id: string; provider: "discord" | "telegram"; dryRun?: boolean }) =>
      apiFetch<{ status: string; previewText: string; approveToken?: string }>(
        `/api/learning/briefings/${vars.id}/push-remote`,
        { method: "POST", body: JSON.stringify({ provider: vars.provider, dryRun: vars.dryRun ?? true }) }
      ),
  });
}

export function useSkillGapsQuery(enabled = true) {
  return useQuery({
    queryKey: ["learning", "skill-gaps"],
    queryFn: () => apiFetch<SkillGapDiagnosisResponse>("/api/learning/skill-gaps"),
    enabled,
  });
}

export function useApplySkillGapHypothesisMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      domain: string;
      niche?: string;
      platform?: string;
      ruleText: string;
      rationale?: string;
    }) =>
      apiFetch<{ ruleId: string; status: string; ruleText: string }>(
        "/api/learning/skill-gaps/apply-hypothesis",
        { method: "POST", body: JSON.stringify(body) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["playbook"] });
    },
  });
}
