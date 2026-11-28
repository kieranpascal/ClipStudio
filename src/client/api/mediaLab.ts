import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AiLabBudgetSummary,
  AiLabChatResponse,
  AiLabMediaOutput,
  AiLabTranscribeOutput,
  AiLabVoiceCueResponse,
  BrollCue,
  ClipMediaAssetRecord,
  ClipRecord,
  ComputeTier,
  DiscoveredAsset,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useVaultAssetsQuery(enabled = true) {
  return useQuery({
    queryKey: ["assets", "vault"],
    queryFn: () => apiFetch<{ assets: ClipMediaAssetRecord[] }>("/api/assets"),
    enabled,
  });
}

export function useDiscoverAssetsMutation() {
  return useMutation({
    mutationFn: (input: {
      query: string;
      niche?: string;
      filter?: "all" | "stock-footage" | "meme-template";
    }) =>
      apiFetch<{ assets: DiscoveredAsset[]; provider: string; brief: string }>(
        "/api/assets/discover",
        { method: "POST", body: JSON.stringify(input) }
      ),
  });
}

export function useSaveVaultAssetMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (asset: Partial<DiscoveredAsset> & { title: string; sourceUrl: string }) =>
      apiFetch<{ asset: ClipMediaAssetRecord }>("/api/assets", {
        method: "POST",
        body: JSON.stringify(asset),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["assets"] });
    },
  });
}

export function useDeleteVaultAssetMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (assetId: string) =>
      apiFetch<{ deleted: boolean }>(`/api/assets/${encodeURIComponent(assetId)}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["assets"] });
    },
  });
}

export function useInjectVaultAssetMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      assetId: string;
      clipId: string;
      mode?: "single" | "auto-blend-pack";
    }) =>
      apiFetch<{ clip: ClipRecord; injectedCues: BrollCue[] }>(
        `/api/assets/${encodeURIComponent(input.assetId)}/inject`,
        {
          method: "POST",
          body: JSON.stringify({ clipId: input.clipId, mode: input.mode ?? "single" }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useAiLabBudgetQuery(enabled = true) {
  return useQuery({
    queryKey: ["ai-lab", "budget"],
    queryFn: () => apiFetch<AiLabBudgetSummary>("/api/ai-lab/budget"),
    enabled,
    refetchInterval: 20_000,
  });
}

export function useAiLabChatMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      message: string;
      useSearch?: boolean;
      niche?: string;
      clipId?: string;
      preferredTier?: ComputeTier;
    }) =>
      apiFetch<AiLabChatResponse>("/api/ai-lab/chat", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["ai-lab", "budget"] });
    },
  });
}

export function useVoiceProducerMutation() {
  return useMutation({
    mutationFn: (input: { prompt: string; voiceProfile?: string; clipId?: string }) =>
      apiFetch<AiLabVoiceCueResponse>("/api/ai-lab/voice-producer", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  });
}

export function useAiLabImageMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      prompt: string;
      title?: string;
      subtitle?: string;
      aspectRatio?: "9:16" | "16:9" | "1:1" | "4:5";
      quality?: "fast" | "pro";
      cloudPaid?: boolean;
      clipId?: string;
      approvedGateId?: string;
    }) =>
      apiFetch<AiLabMediaOutput>("/api/ai-lab/image", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["assets"] });
      void qc.invalidateQueries({ queryKey: ["ai-lab", "budget"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
    },
  });
}

export function useAiLabVideoMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      prompt: string;
      aspectRatio?: "9:16" | "16:9";
      durationSec?: number;
      motionStyle?: "ken-burns-in" | "pan-right" | "pulse-zoom";
      cloudPaid?: boolean;
      clipId?: string;
      approvedGateId?: string;
    }) =>
      apiFetch<AiLabMediaOutput>("/api/ai-lab/video", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["assets"] });
      void qc.invalidateQueries({ queryKey: ["ai-lab", "budget"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
    },
  });
}

export function useAiLabTranscribeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      clipId: string;
      spokenTranscript?: string;
      applyToClip?: boolean;
    }) =>
      apiFetch<AiLabTranscribeOutput>("/api/ai-lab/transcribe", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useAiLabMusicMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      prompt: string;
      style?: "phonk" | "lofi" | "tech-pulse" | "suspense";
      bpm?: number;
      durationSec?: number;
      cloudPaid?: boolean;
      clipId?: string;
      approvedGateId?: string;
    }) =>
      apiFetch<AiLabMediaOutput>("/api/ai-lab/music", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["assets"] });
      void qc.invalidateQueries({ queryKey: ["ai-lab", "budget"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
    },
  });
}
