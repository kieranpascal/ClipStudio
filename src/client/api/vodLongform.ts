import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  ClipRecord,
  FacelessStyleId,
  LongFormBlueprintRecord,
  VodMoment,
  VodMontagePlan,
  VodSessionRecord,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useVodSessionsQuery() {
  return useQuery({
    queryKey: ["vod-sessions"],
    queryFn: () => apiFetch<{ sessions: VodSessionRecord[] }>("/api/vod/sessions"),
  });
}

export function useCreateVodSessionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      title: string;
      streamerName?: string;
      sourceUrl?: string;
      gameCategory?: string;
      durationSec?: number;
      transcript: string;
    }) =>
      apiFetch<{ session: VodSessionRecord }>("/api/vod/sessions", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["vod-sessions"] });
    },
  });
}

export function useVodSearchMutation() {
  return useMutation({
    mutationFn: ({
      vodId,
      query,
      padContextArc = true,
    }: {
      vodId: string;
      query: string;
      padContextArc?: boolean;
    }) =>
      apiFetch<{ moments: VodMoment[] }>(`/api/vod/sessions/${vodId}/search`, {
        method: "POST",
        body: JSON.stringify({ query, padContextArc }),
      }),
  });
}

export function useScrubVodFillersMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vodId: string) =>
      apiFetch<{ session: VodSessionRecord; removedCount: number }>(
        `/api/vod/sessions/${vodId}/scrub-fillers`,
        { method: "POST", body: JSON.stringify({}) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["vod-sessions"] });
    },
  });
}

export function usePromoteVodMomentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      vodId,
      ...body
    }: {
      vodId: string;
      title: string;
      startSec: number;
      endSec: number;
      hookBanner?: string;
      transcriptExcerpt?: string;
      niche?: string;
    }) =>
      apiFetch<{ clip: ClipRecord }>(`/api/vod/sessions/${vodId}/promote`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });
}

export function useBuildVodMontageMutation() {
  return useMutation({
    mutationFn: (input: { clipIds: string[]; queueRender?: boolean }) =>
      apiFetch<{ montage: VodMontagePlan }>("/api/vod/montage", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  });
}

export function useLongFormOverviewQuery() {
  return useQuery({
    queryKey: ["longform-blueprints"],
    queryFn: () =>
      apiFetch<{
        blueprints: LongFormBlueprintRecord[];
        offers: Array<{
          id: string;
          partnerName: string;
          track: string;
          est12mLtvUsd: number;
          estEpcUsd: number;
        }>;
        landingPages: Array<{
          id: string;
          slug: string;
          headline: string;
          linkedOfferId: string | null;
        }>;
      }>("/api/longform/blueprints"),
  });
}

export function useBuildFacelessShortMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      topic: string;
      niche?: string;
      facelessStyle: FacelessStyleId;
      sourceText?: string;
    }) =>
      apiFetch<{ clip: ClipRecord; provider: string }>("/api/longform/faceless", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useGraduateLongFormMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      clipId: string;
      targetDurationMin?: number;
      linkedOfferId?: string;
      linkedLpId?: string;
    }) =>
      apiFetch<{ blueprint: LongFormBlueprintRecord }>("/api/longform/graduate", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["longform-blueprints"] });
      void qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });
}

export function useUpdateLongFormMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) =>
      apiFetch<{ blueprint: LongFormBlueprintRecord }>(`/api/longform/blueprints/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["longform-blueprints"] });
    },
  });
}

export function useDeleteLongFormMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ deleted: boolean }>(`/api/longform/blueprints/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["longform-blueprints"] });
    },
  });
}
