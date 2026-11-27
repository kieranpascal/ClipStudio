import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AuditLogRecord,
  ClipRecord,
  JobRecord,
  JobType,
  SeedDemoResponse,
  SystemStats,
  WorkspaceConfigKey,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useSystemStats(enabled: boolean) {
  return useQuery({
    queryKey: ["system", "stats"],
    queryFn: () => apiFetch<SystemStats>("/api/system/stats"),
    enabled,
    refetchInterval: 15_000,
  });
}

export function useSystemConfig(enabled: boolean) {
  return useQuery({
    queryKey: ["system", "config"],
    queryFn: () =>
      apiFetch<{ config: Record<string, unknown> }>("/api/system/config"),
    enabled,
  });
}

export function useUpdateConfigMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      key: WorkspaceConfigKey;
      value: Record<string, unknown> | unknown[];
    }) =>
      apiFetch<{ key: string; value: unknown; updatedAt: string }>(
        `/api/system/config/${encodeURIComponent(input.key)}`,
        {
          method: "PUT",
          body: JSON.stringify({ value: input.value }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["system", "config"] });
      void qc.invalidateQueries({ queryKey: ["system", "audit"] });
    },
  });
}

export function useSystemJobs(enabled: boolean) {
  return useQuery({
    queryKey: ["system", "jobs"],
    queryFn: () => apiFetch<{ jobs: JobRecord[] }>("/api/system/jobs"),
    enabled,
    refetchInterval: 10_000,
  });
}

export function useEnqueueJobMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      jobType: JobType;
      payload?: Record<string, unknown>;
    }) =>
      apiFetch<{ job: JobRecord }>("/api/system/jobs", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["system", "jobs"] });
      void qc.invalidateQueries({ queryKey: ["system", "stats"] });
      void qc.invalidateQueries({ queryKey: ["system", "audit"] });
    },
  });
}

export function useSystemAudit(enabled: boolean) {
  return useQuery({
    queryKey: ["system", "audit"],
    queryFn: () => apiFetch<{ logs: AuditLogRecord[] }>("/api/system/audit"),
    enabled,
    refetchInterval: 15_000,
  });
}

export function useClipsList(enabled: boolean) {
  return useQuery({
    queryKey: ["clips", "list"],
    queryFn: () => apiFetch<{ clips: ClipRecord[]; total: number }>("/api/clips"),
    enabled,
  });
}

export function useSeedDemoMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<SeedDemoResponse>("/api/system/seed-demo", { method: "POST" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["brain"] });
      void qc.invalidateQueries({ queryKey: ["system"] });
    },
  });
}
