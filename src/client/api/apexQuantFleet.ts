import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AcademyMoneySimulatorResponse,
  ChannelSentinelReport,
  CohortLtvReport,
  ComputeTier,
  ContextualBanditReport,
  DataMode,
  GoldenHourKitResult,
  OfferLadderEvaluateResult,
  OfferLadderRecord,
  OpsSentinelDigest,
  PocketCeoResponse,
  RemoteProviderId,
  RoiComputePolicy,
  RoiComputeRoutePreview,
  SponsorBuyoutInput,
  SponsorBuyoutResult,
  WaveCascadeActionResult,
  WaveCascadeRecord,
} from "../../shared/types";
import { apiFetch } from "./client";

// Workspace 5: Offer Ladders & Sponsor Buyout Calculator
export function useOfferLaddersQuery() {
  return useQuery({
    queryKey: ["funnels", "offer-ladders"],
    queryFn: () => apiFetch<{ ladders: OfferLadderRecord[] }>("/api/funnels/offer-ladders"),
  });
}

export function useCreateOfferLadderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      name: string;
      primaryOfferId: string;
      downsellOfferId: string;
      upsellOfferId?: string | null;
      linkedSequenceId?: string | null;
      noClickPivotDays?: number;
    }) =>
      apiFetch<{ ladder: OfferLadderRecord }>("/api/funnels/offer-ladders", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels", "offer-ladders"] });
    },
  });
}

export function useEvaluateOfferLadderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      ladderId,
      simulateDaysElapsed,
      liveSend,
    }: {
      ladderId: string;
      simulateDaysElapsed?: number;
      liveSend?: boolean;
    }) =>
      apiFetch<OfferLadderEvaluateResult>(
        `/api/funnels/offer-ladders/${encodeURIComponent(ladderId)}/evaluate`,
        {
          method: "POST",
          body: JSON.stringify({ simulateDaysElapsed, liveSend }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels", "offer-ladders"] });
      void qc.invalidateQueries({ queryKey: ["funnels", "sandbox-inbox"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
    },
  });
}

export function useDeleteOfferLadderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/funnels/offer-ladders/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels", "offer-ladders"] });
    },
  });
}

export function useSponsorBuyoutCalcMutation() {
  return useMutation({
    mutationFn: (payload: SponsorBuyoutInput) =>
      apiFetch<SponsorBuyoutResult>("/api/sponsors/buyout-calculator", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  });
}

// Workspace 6: Contextual Bandits & Cohort LTV / Kill-Switch
export function useContextualBanditSlicesQuery(experimentId: string) {
  return useQuery({
    queryKey: ["experiments", "contextual-slices", experimentId],
    enabled: Boolean(experimentId),
    queryFn: () =>
      apiFetch<ContextualBanditReport>(
        `/api/experiments/${encodeURIComponent(experimentId)}/contextual-slices`
      ),
  });
}

export function useCohortLtvQuery(mode: DataMode) {
  return useQuery({
    queryKey: ["experiments", "cohort-ltv", mode],
    queryFn: () =>
      apiFetch<CohortLtvReport>(
        `/api/experiments/analytics/cohort-ltv?mode=${encodeURIComponent(mode)}`
      ),
  });
}

// Workspace 7: Staggered Wave Cascade, Golden Hour Kit & Channel Sentinel
export function useWaveCascadesQuery() {
  return useQuery({
    queryKey: ["distribution", "cascades"],
    queryFn: () => apiFetch<{ cascades: WaveCascadeRecord[] }>("/api/distribution/cascades"),
  });
}

export function useCreateWaveCascadeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      clipId: string;
      trialPlatform?: string;
      evaluationHours?: number;
      velocityThresholdScore?: number;
      uniquenessMutatorEnabled?: boolean;
      livePublish?: boolean;
    }) =>
      apiFetch<WaveCascadeActionResult>("/api/distribution/cascades", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "cascades"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
    },
  });
}

export function useEvaluateWaveCascadeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      observedVelocityScore,
      liveDispatch,
    }: {
      id: string;
      observedVelocityScore?: number;
      liveDispatch?: boolean;
    }) =>
      apiFetch<WaveCascadeActionResult>(
        `/api/distribution/cascades/${encodeURIComponent(id)}/evaluate-advance`,
        {
          method: "POST",
          body: JSON.stringify({ observedVelocityScore, liveDispatch }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "cascades"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
    },
  });
}

export function useGoldenHourKitMutation() {
  return useMutation({
    mutationFn: (clipId: string) =>
      apiFetch<{ kit: GoldenHourKitResult }>(
        `/api/distribution/golden-hour/${encodeURIComponent(clipId)}`,
        { method: "POST" }
      ),
  });
}

export function useChannelSentinelQuery() {
  return useQuery({
    queryKey: ["distribution", "sentinel"],
    queryFn: () => apiFetch<ChannelSentinelReport>("/api/distribution/sentinel"),
  });
}

export function useRunChannelSentinelMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload?: { channelId?: string; simulatedLatestViews?: number }) =>
      apiFetch<ChannelSentinelReport>("/api/distribution/sentinel/check", {
        method: "POST",
        body: JSON.stringify(payload || {}),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["distribution", "sentinel"] });
      void qc.invalidateQueries({ queryKey: ["distribution", "fleet"] });
    },
  });
}

// Workspace 9: ROI Compute Throttler, Pocket CEO & Academy Money Simulator
export function useRoiComputePolicyQuery() {
  return useQuery({
    queryKey: ["system", "roi-compute-policy"],
    queryFn: () => apiFetch<{ policy: RoiComputePolicy }>("/api/system/compute/roi-policy"),
  });
}

export function useUpdateRoiComputePolicyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<Omit<RoiComputePolicy, "updatedAt">>) =>
      apiFetch<{ policy: RoiComputePolicy }>("/api/system/compute/roi-policy", {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["system", "roi-compute-policy"] });
    },
  });
}

export function useRoiRoutePreviewMutation() {
  return useMutation({
    mutationFn: (payload: {
      requestedTier: ComputeTier;
      estimatedEvUsd: number;
      taskKind?: "flagship" | "standard" | "exploratory";
      logDecision?: boolean;
    }) =>
      apiFetch<{ preview: RoiComputeRoutePreview }>("/api/system/compute/route-preview", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  });
}

export function useOpsSentinelDigestQuery() {
  return useQuery({
    queryKey: ["system", "ops-digest"],
    queryFn: () => apiFetch<{ digest: OpsSentinelDigest }>("/api/system/remote/ops-digest"),
  });
}

export function usePocketCeoCommandMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      instruction: string;
      platform?: RemoteProviderId;
      approveToken?: string;
      approvedGateId?: string;
    }) =>
      apiFetch<PocketCeoResponse>("/api/system/remote/pocket-ceo", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["system", "remote"] });
      void qc.invalidateQueries({ queryKey: ["system", "ops-digest"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
    },
  });
}

export function useAcademyMoneySimulatorQuery() {
  return useQuery({
    queryKey: ["system", "academy-money-simulator"],
    queryFn: () =>
      apiFetch<AcademyMoneySimulatorResponse>("/api/system/academy/money-simulator"),
  });
}
