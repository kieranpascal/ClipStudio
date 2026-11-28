import type {
  ChannelSentinelReport,
  WaveCascadeRecord,
  WaveCascadeStatus,
} from "./apexQuantFleet";
import type { ApprovalGateRecord } from "./brain";
import type { CopilotToolExecution } from "./copilot";
import type { JobRecord, ScheduledJobInfo } from "./system";
import type { RemoteProviderId } from "./systemPhase8";

export type GeoFleetLocale = "DE" | "FR" | "ES" | "JP" | "BR" | "EN_GB" | "EN_US";

export type GeoFleetDeploymentStatus =
  | "queued"
  | "mutated"
  | "awaiting_approval"
  | "published";

export interface GeoFleetDeploymentRecord {
  id: string;
  sourceClipId: string;
  sourceClipTitle?: string;
  localizedClipId: string;
  localizedClipTitle?: string;
  targetLocale: GeoFleetLocale;
  fleetChannelId: string;
  fleetChannelName?: string;
  fleetChannelHandle?: string;
  fleetChannelPlatform?: string;
  localizedGoSlug: string | null;
  waveCascadeId: string | null;
  cascadeStatus?: WaveCascadeStatus | null;
  status: GeoFleetDeploymentStatus;
  estLocalCpmUsd: number;
  createdAt: string;
}

export interface GeoFleetDeployResult {
  status: "deployed" | "awaiting_approval";
  deployment: GeoFleetDeploymentRecord;
  cascade: WaveCascadeRecord;
  localizedClipId: string;
  updatedGoSlugs: string[];
  approvalGate?: {
    id: string;
    toolName: string;
    previewSummary: string;
    status: string;
  };
}

export interface GeoFleetListResponse {
  deployments: GeoFleetDeploymentRecord[];
  summary: {
    totalCount: number;
    awaitingApprovalCount: number;
    publishedCount: number;
    localesCount: number;
    avgEstLocalCpmUsd: number;
  };
}

export interface WaveCascadeTickItemResult {
  cascadeId: string;
  clipId: string;
  clipTitle: string;
  outcome:
    | "prepared_awaiting_approval"
    | "prepared"
    | "halted_low_velocity"
    | "paused_by_sentinel"
    | "window_not_elapsed"
    | "already_complete";
  velocityScore?: number;
  preparedWaveIndex?: number;
  uniquenessProfile?: string | null;
  recommendedSlotLabel?: string;
  approvalGateId?: string;
  reason: string;
}

export interface WaveCascadeTickReport {
  checkedCount: number;
  preparedCount: number;
  awaitingApprovalCount: number;
  pausedBySentinelCount: number;
  haltedCount: number;
  results: WaveCascadeTickItemResult[];
  executedAt: string;
}

export interface ChannelSentinelScanReport {
  report: ChannelSentinelReport;
  throttledChannelIds: string[];
  pausedCascadeIds: string[];
  resumedCascadeIds: string[];
  executedAt: string;
}

export interface FleetAutomationStatusResponse {
  schedulerRunning: boolean;
  schedules: ScheduledJobInfo[];
  recentJobs: JobRecord[];
  activeCascadesCount: number;
  throttledChannelsCount: number;
  sentinelPausedCascadesCount: number;
}

export type PocketCeoTokenStatus = "pending" | "approved" | "rejected" | "expired";

export interface PocketCeoApprovalTokenRecord {
  id: string;
  tokenCode: string;
  approvalGateId: string;
  commandText: string;
  status: PocketCeoTokenStatus;
  expiresAt: string;
  resolvedAt: string | null;
  createdAt: string;
  toolName?: string;
  previewSummary?: string;
  gateStatus?: string;
}

export interface PocketCeoResolveTokenResponse {
  token: PocketCeoApprovalTokenRecord;
  gate: ApprovalGateRecord;
  execution: CopilotToolExecution | null;
  summary: string;
}

export interface OpsDigestDispatchResponse {
  provider: RemoteProviderId;
  dryRun: boolean;
  delivered: boolean;
  status: "dry_run" | "delivered" | "awaiting_approval" | "failed";
  preview: string;
  note: string;
  approvalGate?: {
    id: string;
    toolName: string;
    previewSummary: string;
    status: string;
  };
  approveToken?: string;
}

export interface NetMarginLedgerClipRow {
  clipId: string;
  title: string;
  niche: string | null;
  views: number;
  realRevenueUsd: number;
  computeSpendUsd: number;
  paidMediaSpendUsd: number;
  netProfitUsd: number;
  netMarginPct: number;
}

export interface NetMarginLedgerMissionRow {
  missionId: string;
  prompt: string;
  activeClipId: string | null;
  status: string;
  realRevenueUsd: number;
  computeSpendUsd: number;
  paidMediaSpendUsd: number;
  netProfitUsd: number;
  netMarginPct: number;
}

export interface NetMarginLedgerResponse {
  days: number;
  generatedAt: string;
  isRealSqliteData: true;
  summary: {
    totalRealRevenueUsd: number;
    totalComputeSpendUsd: number;
    totalPaidMediaSpendUsd: number;
    totalSpendUsd: number;
    totalNetProfitUsd: number;
    overallNetMarginPct: number;
    roiThrottlerSavingsUsd: number;
    throttledLocalDecisionsCount: number;
    unattributedComputeSpendUsd: number;
  };
  byClip: NetMarginLedgerClipRow[];
  byMission: NetMarginLedgerMissionRow[];
}
