import type { BackupManifestRecord } from "./system";
import type { ComputeTier } from "./copilot";

export interface ComputeRoutingSummary {
  defaultTier: ComputeTier;
  lmStudioEndpoint: string;
  lmStudioModel: string;
  monthlySpendCapUsd: number;
  monthlySpendUsd: number;
  remainingBudgetUsd: number;
  lmStudioReachable: boolean;
  lmStudioModels: string[];
  hasGeminiKey: boolean;
  spendLedger: Array<{
    id: string;
    action: string;
    provider: string;
    model: string;
    estCostUsd: number;
    createdAt: string;
  }>;
}

export type RemoteProviderId = "discord" | "telegram" | "whatsapp";

export interface RemoteCommandLogEntry {
  id: string;
  platform: RemoteProviderId;
  command: string;
  status: "executed" | "awaiting_approval" | "rejected" | "failed";
  summary: string;
  createdAt: string;
}

export interface RemoteBridgeState {
  discordEnabled: boolean;
  telegramEnabled: boolean;
  whatsappEnabled: boolean;
  discordChannelName: string;
  alertOnMissionSuccess: boolean;
  alertOnRevenueSurge: boolean;
  roiSurgeThresholdPct: number;
  alertOnApprovalGates: boolean;
  webhooksConfigured: Record<RemoteProviderId, boolean>;
  webhookPreviews: Record<RemoteProviderId, string | null>;
  commandHistory: RemoteCommandLogEntry[];
}

export interface BackupSnapshotResult {
  manifest: BackupManifestRecord;
  integrityCheck: string;
  prunedCount: number;
}

export interface BackupRestoreResult {
  status: "restored" | "awaiting_approval";
  restoredFromId?: string;
  safetySnapshotId?: string;
  approvalGate?: {
    id: string;
    toolName: string;
    previewSummary: string;
    status: string;
  };
}

export interface MarkdownExportResult {
  manifest: BackupManifestRecord;
  exportDir: string;
  zipPath: string;
  files: string[];
}

export interface GitOpsStatusSummary {
  branch: string;
  clean: boolean;
  statusLines: string[];
  recentCommits: Array<{
    hash: string;
    date: string;
    author: string;
    subject: string;
  }>;
  diffStat: string;
  graduationPack: Array<{
    path: string;
    exists: boolean;
    content: string;
  }>;
}
