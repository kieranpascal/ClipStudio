import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ChannelSentinelScanReport,
  FleetAutomationStatusResponse,
  GeoFleetDeployResult,
  GeoFleetListResponse,
  GeoFleetLocale,
  NetMarginLedgerResponse,
  OpsDigestDispatchResponse,
  PocketCeoApprovalTokenRecord,
  PocketCeoResolveTokenResponse,
  WaveCascadeTickReport,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useGeoFleetDeploymentsQuery() {
  return useQuery({
    queryKey: ["distribution", "geo-fleet"],
    queryFn: () => apiFetch<GeoFleetListResponse>("/api/distribution/geo-fleet"),
  });
}

export function useDeployGeoFleetMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      sourceClipId: string;
      targetLocale: GeoFleetLocale;
      fleetChannelId?: string;
      trialPlatform?: string;
      livePublish?: boolean;
    }) =>
      apiFetch<GeoFleetDeployResult>("/api/distribution/geo-fleet/deploy", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "geo-fleet"] });
      void qc.invalidateQueries({ queryKey: ["distribution", "cascades"] });
      void qc.invalidateQueries({ queryKey: ["distribution", "fleet"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
    },
  });
}

export function useFleetAutomationStatusQuery() {
  return useQuery({
    queryKey: ["distribution", "automation-status"],
    queryFn: () =>
      apiFetch<FleetAutomationStatusResponse>("/api/distribution/automation/status"),
  });
}

export function useRunWaveCascadeTickMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload?: {
      cascadeId?: string;
      forceEvaluate?: boolean;
      requestLivePublish?: boolean;
      observedVelocityScore?: number;
    }) =>
      apiFetch<WaveCascadeTickReport>("/api/distribution/cascades/tick", {
        method: "POST",
        body: JSON.stringify(payload || { forceEvaluate: true, requestLivePublish: true }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "cascades"] });
      void qc.invalidateQueries({ queryKey: ["distribution", "automation-status"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
      void qc.invalidateQueries({ queryKey: ["system", "pocket-ceo-tokens"] });
    },
  });
}

export function useRunSentinelScanMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload?: { channelId?: string; simulatedLatestViews?: number }) =>
      apiFetch<ChannelSentinelScanReport>("/api/distribution/sentinel/scan", {
        method: "POST",
        body: JSON.stringify(payload || {}),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "sentinel"] });
      void qc.invalidateQueries({ queryKey: ["distribution", "fleet"] });
      void qc.invalidateQueries({ queryKey: ["distribution", "cascades"] });
      void qc.invalidateQueries({ queryKey: ["distribution", "automation-status"] });
    },
  });
}

export function usePocketCeoTokensQuery() {
  return useQuery({
    queryKey: ["system", "pocket-ceo-tokens"],
    queryFn: () =>
      apiFetch<{ tokens: PocketCeoApprovalTokenRecord[] }>(
        "/api/system/remote/pocket-ceo/tokens"
      ),
  });
}

export function useResolvePocketCeoTokenMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      tokenCode: string;
      decision: "approve" | "reject";
      note?: string;
    }) =>
      apiFetch<PocketCeoResolveTokenResponse>(
        "/api/system/remote/pocket-ceo/resolve-token",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["system", "pocket-ceo-tokens"] });
      void qc.invalidateQueries({ queryKey: ["system", "ops-digest"] });
      void qc.invalidateQueries({ queryKey: ["system", "remote"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
      void qc.invalidateQueries({ queryKey: ["distribution", "cascades"] });
    },
  });
}

export function useDispatchOpsDigestMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      provider?: "discord" | "telegram";
      dryRun?: boolean;
      customNote?: string;
    }) =>
      apiFetch<OpsDigestDispatchResponse>("/api/system/remote/ops-digest/dispatch", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["system", "pocket-ceo-tokens"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
    },
  });
}

export function useNetMarginLedgerQuery(days = 30) {
  return useQuery({
    queryKey: ["system", "net-margin-ledger", days],
    queryFn: () =>
      apiFetch<NetMarginLedgerResponse>(
        `/api/system/compute/net-margin-ledger?days=${encodeURIComponent(String(days))}`
      ),
  });
}
