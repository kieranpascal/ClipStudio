import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AssetAlignmentSegment,
  BrandPresetRecord,
  CarouselExportResult,
  CarouselPreset,
  CarouselSlide,
  ClipRecord,
  JobRecord,
  LoudnessPresetId,
  SlangCorrection,
  SubtitleCollisionReport,
  VoiceProfileId,
  VoiceoverMasterResult,
  WhisperTranscribeResponse,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useAssetAlignmentQuery(clipId: string | null) {
  return useQuery({
    queryKey: ["asset-alignment", clipId],
    enabled: Boolean(clipId),
    queryFn: () =>
      apiFetch<{ ma30Baseline: number; segments: AssetAlignmentSegment[] }>(
        `/api/studio/clips/${clipId}/asset-alignment`
      ),
  });
}

export function useSubtitleGuardMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      clipId,
      hasBakedSourceCaptions,
      autoShiftCollisionMargin,
    }: {
      clipId: string;
      hasBakedSourceCaptions?: boolean;
      autoShiftCollisionMargin?: boolean;
    }) =>
      apiFetch<{ clip: ClipRecord; report: SubtitleCollisionReport }>(
        `/api/studio/clips/${clipId}/subtitle-guard`,
        {
          method: "POST",
          body: JSON.stringify({ hasBakedSourceCaptions, autoShiftCollisionMargin }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useVoiceoverMasterMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      clipId,
      voiceName,
      presetId,
      script,
      highPassHz,
      voicePresenceEq,
    }: {
      clipId: string;
      voiceName: VoiceProfileId;
      presetId: LoudnessPresetId;
      script: string;
      highPassHz?: number;
      voicePresenceEq?: boolean;
    }) =>
      apiFetch<VoiceoverMasterResult>(`/api/studio/clips/${clipId}/voiceover`, {
        method: "POST",
        body: JSON.stringify({ voiceName, presetId, script, highPassHz, voicePresenceEq }),
      }),
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ["clip-assets", vars.clipId] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useWhisperTranscribeMutation() {
  return useMutation({
    mutationFn: (clipId: string) =>
      apiFetch<WhisperTranscribeResponse>(`/api/studio/clips/${clipId}/transcribe`, {
        method: "POST",
        body: JSON.stringify({}),
      }),
  });
}

export function useRenderVideoMutation() {
  return useMutation({
    mutationFn: ({
      clipId,
      aspectRatio = "9:16",
      renderProfileId,
      platformUniquenessProfile,
      durationSec,
      autoShiftCollisionMargin = true,
      includeDisclosureOverlay,
    }: {
      clipId: string;
      aspectRatio?: "9:16" | "16:9";
      renderProfileId?: string;
      platformUniquenessProfile?: string;
      durationSec?: number;
      autoShiftCollisionMargin?: boolean;
      includeDisclosureOverlay?: boolean;
    }) =>
      apiFetch<{ job: JobRecord }>(`/api/studio/clips/${clipId}/render`, {
        method: "POST",
        body: JSON.stringify({
          aspectRatio,
          ...(renderProfileId ? { renderProfileId } : {}),
          ...(platformUniquenessProfile ? { platformUniquenessProfile } : {}),
          durationSec,
          autoShiftCollisionMargin,
          includeDisclosureOverlay,
        }),
      }),
  });
}

export function useRenderJobQuery(jobId: string | null) {
  return useQuery({
    queryKey: ["render-job", jobId],
    enabled: Boolean(jobId),
    refetchInterval: (query) => {
      const status = query.state.data?.job?.status;
      return status === "completed" || status === "failed" ? false : 1000;
    },
    queryFn: () => apiFetch<{ job: JobRecord }>(`/api/studio/jobs/${jobId}`),
  });
}

export function useSaveSlangMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (entries: SlangCorrection[]) =>
      apiFetch<{ entries: SlangCorrection[] }>("/api/studio/slang-dictionary", {
        method: "PUT",
        body: JSON.stringify({ entries }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["studio-capabilities"] });
    },
  });
}

export function useApplySlangMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (clipId: string) =>
      apiFetch<{ clip: ClipRecord; replacements: number }>(
        `/api/studio/clips/${clipId}/apply-slang`,
        { method: "POST", body: JSON.stringify({}) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useAddReviewNoteMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      clipId,
      timeSec,
      author,
      text,
    }: {
      clipId: string;
      timeSec: number;
      author: string;
      text: string;
    }) =>
      apiFetch<{ clip: ClipRecord }>(`/api/studio/clips/${clipId}/review-notes`, {
        method: "POST",
        body: JSON.stringify({ timeSec, author, text }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useInjectAlignedDipsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (clipId: string) =>
      apiFetch<{ clip: ClipRecord; injectedCount: number }>(
        `/api/studio/clips/${clipId}/asset-alignment/inject`,
        { method: "POST", body: JSON.stringify({}) }
      ),
    onSuccess: (_d, clipId) => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["asset-alignment", clipId] });
    },
  });
}

export function useSaveBrandPresetMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (preset: Omit<BrandPresetRecord, "id">) =>
      apiFetch<{ presets: BrandPresetRecord[] }>("/api/studio/brand-presets", {
        method: "POST",
        body: JSON.stringify(preset),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["studio-capabilities"] });
    },
  });
}

export function useCarouselsQuery() {
  return useQuery({
    queryKey: ["carousels"],
    queryFn: () => apiFetch<{ carousels: ClipRecord[] }>("/api/studio/carousels"),
  });
}

export function useGenerateCarouselMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      topic: string;
      niche?: string;
      preset?: CarouselPreset;
      slideCount?: number;
      ctaText?: string;
    }) =>
      apiFetch<{ clip: ClipRecord; slides: CarouselSlide[]; provider: string }>(
        "/api/studio/carousels/generate",
        { method: "POST", body: JSON.stringify(input) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["carousels"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useUpdateCarouselMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      clipId,
      title,
      preset,
      slides,
    }: {
      clipId: string;
      title?: string;
      preset?: CarouselPreset;
      slides: CarouselSlide[];
    }) =>
      apiFetch<{ clip: ClipRecord }>(`/api/studio/carousels/${clipId}`, {
        method: "PATCH",
        body: JSON.stringify({ title, preset, slides }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["carousels"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useExportCarouselMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      clipId,
      preset,
      exportSlideshowMp4,
    }: {
      clipId: string;
      preset: CarouselPreset;
      exportSlideshowMp4?: boolean;
    }) =>
      apiFetch<CarouselExportResult>(`/api/studio/carousels/${clipId}/export`, {
        method: "POST",
        body: JSON.stringify({ preset, exportSlideshowMp4 }),
      }),
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: ["clip-assets", vars.clipId] });
    },
  });
}
