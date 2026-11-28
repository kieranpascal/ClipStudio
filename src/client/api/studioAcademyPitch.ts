import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AcademyCatalogResponse,
  AcademyStepProgressRecord,
  AutoJumpCutResponse,
  EnhanceScrollStopResponse,
  ExtractFilmstripResponse,
  LivingPitchDeckResponse,
  MidClipCtaStyle,
  MotionCardGalleryItem,
  UgcClientStatus,
  UgcCreativePackRecord,
  UgcCreativeSlotItem,
  UpdateMidClipCtaResponse,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useAutoJumpCutMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      clipId: string;
      assetId?: string;
      minSilenceSec?: number;
      breathPadSec?: number;
      alternatingPunchZoom?: boolean;
    }) =>
      apiFetch<AutoJumpCutResponse>(`/api/studio/clips/${vars.clipId}/auto-jumpcut`, {
        method: "POST",
        body: JSON.stringify({
          assetId: vars.assetId,
          minSilenceSec: vars.minSilenceSec ?? 0.4,
          breathPadSec: vars.breathPadSec ?? 0.18,
          alternatingPunchZoom: vars.alternatingPunchZoom ?? true,
        }),
      }),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ["studio", "assets", vars.clipId] });
      void qc.invalidateQueries({ queryKey: ["apex-intel", "telemetry", vars.clipId] });
    },
  });
}

export function useExtractFilmstripMutation() {
  return useMutation({
    mutationFn: (vars: { clipId: string; assetId?: string }) =>
      apiFetch<ExtractFilmstripResponse>(`/api/studio/clips/${vars.clipId}/extract-filmstrip`, {
        method: "POST",
        body: JSON.stringify({ assetId: vars.assetId }),
      }),
  });
}

export function useEnhanceScrollStopMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { clipId: string; bannerText?: string; contrastBoost?: number }) =>
      apiFetch<EnhanceScrollStopResponse>(
        `/api/studio/clips/${vars.clipId}/enhance-scroll-stop`,
        {
          method: "POST",
          body: JSON.stringify({
            bannerText: vars.bannerText,
            contrastBoost: vars.contrastBoost ?? 1.18,
          }),
        }
      ),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ["studio", "assets", vars.clipId] });
      void qc.invalidateQueries({ queryKey: ["apex-intel", "telemetry", vars.clipId] });
    },
  });
}

export function useUpdateMidClipCtaMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      clipId: string;
      timestampPct: number;
      style: MidClipCtaStyle;
      spokenBridgeCue: string;
      linkedSlugOrKeyword: string;
    }) =>
      apiFetch<UpdateMidClipCtaResponse>(`/api/studio/clips/${vars.clipId}/cta-placement`, {
        method: "PATCH",
        body: JSON.stringify({
          timestampPct: vars.timestampPct,
          style: vars.style,
          spokenBridgeCue: vars.spokenBridgeCue,
          linkedSlugOrKeyword: vars.linkedSlugOrKeyword,
        }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["studio", "clips"] });
    },
  });
}

export function useStudioUgcPacksQuery() {
  return useQuery({
    queryKey: ["studio", "ugc-packs"],
    queryFn: () => apiFetch<{ packs: UgcCreativePackRecord[] }>("/api/studio/ugc-packs"),
  });
}

export function useCreateStudioUgcPackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      clipId?: string;
      brandName: string;
      targetPlatform?: string;
      usageRightsDays?: 30 | 90 | 365 | 0;
      whitelistingFeeUsd?: number;
      buyoutTotalUsd?: number;
      hooks?: UgcCreativeSlotItem[];
      bodies?: UgcCreativeSlotItem[];
      ctas?: UgcCreativeSlotItem[];
    }) =>
      apiFetch<{ pack: UgcCreativePackRecord }>("/api/studio/ugc-packs", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["studio", "ugc-packs"] });
      void qc.invalidateQueries({ queryKey: ["revenue", "watchdog"] });
    },
  });
}

export function useUpdateStudioUgcPackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      packId: string;
      patch: { clientStatus?: UgcClientStatus; usageRightsDays?: 30 | 90 | 365 | 0; buyoutTotalUsd?: number };
    }) =>
      apiFetch<{ pack: UgcCreativePackRecord }>(`/api/studio/ugc-packs/${vars.packId}`, {
        method: "PATCH",
        body: JSON.stringify(vars.patch),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["studio", "ugc-packs"] });
    },
  });
}

export function useDeleteStudioUgcPackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (packId: string) =>
      apiFetch<{ deleted: boolean }>(`/api/studio/ugc-packs/${packId}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["studio", "ugc-packs"] });
    },
  });
}

export function useMotionCardGalleryQuery() {
  return useQuery({
    queryKey: ["ai-lab", "motion-cards"],
    queryFn: () => apiFetch<{ cards: MotionCardGalleryItem[] }>("/api/ai-lab/motion-cards"),
  });
}

export function useAcademyCatalogQuery() {
  return useQuery({
    queryKey: ["academy", "catalog"],
    queryFn: () => apiFetch<AcademyCatalogResponse>("/api/academy/catalog"),
  });
}

export function useToggleAcademyStepMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { featureId: string; stepIndex: number; completed: boolean }) =>
      apiFetch<{ progress: AcademyStepProgressRecord }>(
        `/api/academy/progress/${encodeURIComponent(vars.featureId)}/step`,
        {
          method: "POST",
          body: JSON.stringify({ stepIndex: vars.stepIndex, completed: vars.completed }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["academy", "catalog"] });
    },
  });
}

export function useLivingPitchDeckQuery() {
  return useQuery({
    queryKey: ["academy", "pitch-deck"],
    queryFn: () => apiFetch<LivingPitchDeckResponse>("/api/academy/pitch-deck"),
  });
}

export function useUpdatePitchSlideMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      slideKey: string;
      patch: { title?: string; subtitle?: string; bodyMarkdown?: string; enabled?: boolean };
    }) =>
      apiFetch<LivingPitchDeckResponse>(
        `/api/academy/pitch-deck/slides/${encodeURIComponent(vars.slideKey)}`,
        {
          method: "PATCH",
          body: JSON.stringify(vars.patch),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["academy", "pitch-deck"] });
    },
  });
}
