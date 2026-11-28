import { useQuery } from "@tanstack/react-query";
import type { GlobalSearchResponse, SystemDiagnosticsResponse } from "../../shared/types";
import { apiFetch } from "./client";

export function useSystemSearchQuery(query: string, enabled: boolean) {
  return useQuery({
    queryKey: ["system", "search", query],
    queryFn: () => {
      const qs = new URLSearchParams({ q: query, limit: "25" }).toString();
      return apiFetch<GlobalSearchResponse>(`/api/system/search?${qs}`);
    },
    enabled,
    staleTime: 10_000,
  });
}

export function useSystemDiagnosticsQuery(enabled: boolean) {
  return useQuery({
    queryKey: ["system", "diagnostics"],
    queryFn: () => apiFetch<SystemDiagnosticsResponse>("/api/system/diagnostics"),
    enabled,
    refetchInterval: 30_000,
  });
}
