import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AffiliateLeaderboardResponse,
  CloneFunnelStackResponse,
  ExportableEntity,
  SmartCtaInjectResponse,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useFunnelCloneStackMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      sourceLandingPageId: string;
      newSlugBase?: string;
      cloneCloakedLink?: boolean;
      attachExperiment?: boolean;
      experimentScope?: "landing_page_bandit" | "cloaked_link_bandit";
    }) =>
      apiFetch<CloneFunnelStackResponse>("/api/funnels/clone-stack", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["funnels"] });
      void qc.invalidateQueries({ queryKey: ["affiliates"] });
      void qc.invalidateQueries({ queryKey: ["experiments"] });
    },
  });
}

export function useAffiliateLeaderboardQuery(enabled = true) {
  return useQuery({
    queryKey: ["affiliates", "leaderboard"],
    queryFn: () => apiFetch<AffiliateLeaderboardResponse>("/api/affiliates/leaderboard"),
    enabled,
  });
}

export function useSmartCtaMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      clipId: string;
      overrideOfferId?: string;
      preferredTrack?: "evergreen_recurring" | "quick_trend" | "clipping_bounty";
      applyToExpansionDefaults?: boolean;
    }) =>
      apiFetch<SmartCtaInjectResponse>("/api/affiliates/smart-cta", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export async function downloadEntityExport(
  entity: ExportableEntity,
  format: "csv" | "json"
): Promise<string> {
  const res = await fetch(
    `/api/system/export/${encodeURIComponent(entity)}?format=${encodeURIComponent(format)}`,
    { credentials: "include" }
  );
  if (!res.ok) {
    throw new Error(`Export failed (${res.status})`);
  }
  const blob = await res.blob();
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const filename = `clipstudio-${entity}-${stamp}.${format}`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return filename;
}
