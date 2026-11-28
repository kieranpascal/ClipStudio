import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  BackupManifestRecord,
  BackupRestoreResult,
  BackupSnapshotResult,
  ComputeRoutingSummary,
  ComputeTier,
  GitOpsStatusSummary,
  MarkdownExportResult,
  RemoteBridgeState,
  RemoteCommandLogEntry,
  RemoteProviderId,
} from "../../shared/types";
import { apiFetch } from "./client";

export function useComputeRoutingQuery(enabled = true) {
  return useQuery({
    queryKey: ["system", "compute"],
    queryFn: () => apiFetch<ComputeRoutingSummary>("/api/system/compute"),
    enabled,
  });
}

export function useUpdateComputeRoutingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      defaultTier?: ComputeTier;
      lmStudioEndpoint?: string;
      lmStudioModel?: string;
      monthlySpendCapUsd?: number;
    }) =>
      apiFetch<ComputeRoutingSummary>("/api/system/compute", {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["system", "compute"] });
      void qc.invalidateQueries({ queryKey: ["ai-lab", "budget"] });
    },
  });
}

export function useRemoteBridgeQuery(enabled = true) {
  return useQuery({
    queryKey: ["system", "remote"],
    queryFn: () => apiFetch<RemoteBridgeState>("/api/system/remote"),
    enabled,
  });
}

export function useSaveRemoteWebhookMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { provider: RemoteProviderId; webhookUrl: string }) =>
      apiFetch<RemoteBridgeState>("/api/system/remote/webhook", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["system", "remote"] });
      void qc.invalidateQueries({ queryKey: ["auth", "vault"] });
    },
  });
}

export function useUpdateRemoteBridgeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      apiFetch<RemoteBridgeState>("/api/system/remote/config", {
        method: "PUT",
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["system", "remote"] });
    },
  });
}

export function useDispatchRemoteCommandMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { platform: RemoteProviderId; command: string }) =>
      apiFetch<{ entry: RemoteCommandLogEntry; data?: unknown; state: RemoteBridgeState }>(
        "/api/system/remote/command",
        { method: "POST", body: JSON.stringify(input) }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["system", "remote"] });
      void qc.invalidateQueries({ queryKey: ["system", "backups"] });
      void qc.invalidateQueries({ queryKey: ["brain", "approvals"] });
    },
  });
}

export function useDispatchRemoteAlertMutation() {
  return useMutation({
    mutationFn: (input: {
      provider: RemoteProviderId;
      alertType: "mission-success" | "roi-surge" | "approval-gate";
      customNote?: string;
      dryRun?: boolean;
    }) =>
      apiFetch<{ delivered: boolean; preview: string; note: string }>("/api/system/remote/alert", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  });
}

export function useBackupsManifestQuery(enabled = true) {
  return useQuery({
    queryKey: ["system", "backups"],
    queryFn: () => apiFetch<{ backups: BackupManifestRecord[] }>("/api/system/backups"),
    enabled,
  });
}

export function useCreateSnapshotMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (notes?: string) =>
      apiFetch<BackupSnapshotResult>("/api/system/backups/snapshot", {
        method: "POST",
        body: JSON.stringify({ notes }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["system", "backups"] });
      void qc.invalidateQueries({ queryKey: ["system", "audit"] });
    },
  });
}

export function useRestoreBackupMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { backupId: string; confirmRestore?: boolean }) =>
      apiFetch<BackupRestoreResult>(
        `/api/system/backups/${encodeURIComponent(input.backupId)}/restore`,
        {
          method: "POST",
          body: JSON.stringify({ confirmRestore: input.confirmRestore ?? true }),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["system", "backups"] });
      void qc.invalidateQueries({ queryKey: ["system", "audit"] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
    },
  });
}

export function useExportMarkdownMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<MarkdownExportResult>("/api/system/backups/export-markdown", {
        method: "POST",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["system", "backups"] });
      void qc.invalidateQueries({ queryKey: ["system", "audit"] });
    },
  });
}

export function useGitOpsStatusQuery(enabled = true) {
  return useQuery({
    queryKey: ["system", "gitops"],
    queryFn: () => apiFetch<GitOpsStatusSummary>("/api/system/gitops"),
    enabled,
  });
}

export function useMcpToolsCatalogQuery(enabled = true) {
  return useQuery({
    queryKey: ["brain", "mcp-tools"],
    queryFn: () =>
      apiFetch<{
        count: number;
        tools: Array<{
          name: string;
          description: string;
          gatePolicy: "AUTO" | "ASK";
          estCostUsd: number;
        }>;
      }>("/api/brain/mcp/tools"),
    enabled,
  });
}
