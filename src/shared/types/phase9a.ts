import type { CloakedLinkRecord, LandingPageRecord } from "./affiliates";
import type { AuditLogRecord } from "./auth";
import type { ApprovalGateRecord, PlaybookRuleRecord } from "./brain";
import type { ClipRecord } from "./clips";
import type { DashboardLens, WorkspaceId } from "./common";
import type { ExperimentWithMetrics } from "./experiments";
import type { BrandPresetRecord, SlangCorrection } from "./studio";

export type GlobalSearchEntityType =
  | "clip"
  | "offer"
  | "cloaked_link"
  | "landing_page"
  | "experiment"
  | "mission"
  | "playbook_rule";

export interface GlobalSearchResultItem {
  id: string;
  entityType: GlobalSearchEntityType;
  title: string;
  subtitle: string;
  badge: string;
  targetWorkspace: WorkspaceId;
  targetSubView?: string;
  targetLens?: DashboardLens;
}

export interface GlobalSearchResponse {
  query: string;
  items: GlobalSearchResultItem[];
  counts: Record<GlobalSearchEntityType, number>;
}

export interface SystemDiagnosticsResponse {
  sqliteWalMode: boolean;
  dbSizeBytes: number;
  dbPath: string;
  activeEncoder: string;
  isHardwareAccelerated: boolean;
  ffmpegAvailable: boolean;
  lmStudioReachable: boolean;
  lmStudioEndpoint: string;
  emailTransportMode: "SANDBOX" | "LIVE";
  emailProvider: string;
  activeJobsCount: number;
  queuedJobsCount: number;
  pendingApprovalsCount: number;
  pendingApprovals: ApprovalGateRecord[];
  timestamp: string;
}

export type ClipBatchOperation =
  | "promote_qa"
  | "compliance_scan"
  | "hook_grade"
  | "assign_tags"
  | "delete";

export interface ClipBatchOperationItemResult {
  clipId: string;
  title: string;
  ok: boolean;
  summary: string;
}

export interface ClipBatchOperationResponse {
  operation: ClipBatchOperation;
  processedCount: number;
  succeededCount: number;
  failedCount: number;
  results: ClipBatchOperationItemResult[];
}

export interface ClipForkResponse {
  parentClip: ClipRecord;
  forkedClip: ClipRecord;
  experiment: ExperimentWithMetrics | null;
}

export type RenderProfileId =
  | "shorts_rapid_9x16"
  | "tiktok_rewards_9x16"
  | "longform_16x9"
  | "fast_draft_proxy";

export interface RenderProfileSpec {
  id: RenderProfileId;
  label: string;
  aspectRatio: "9:16" | "16:9";
  width: number;
  height: number;
  fps: number;
  recommendedDurationNote: string;
  isProxy: boolean;
}

export interface StudioComplianceDefaults {
  defaultJurisdiction: "UK" | "US" | "EU";
  autoShiftCollisionMargin: boolean;
  defaultDurationMode: "shorts_rapid_25_58" | "tiktok_rewards_65_90";
  disclosureTemplate: string;
}

export interface StudioPresetPack {
  version: string;
  exportedAt: string;
  slangDictionary: SlangCorrection[];
  brandPresets: BrandPresetRecord[];
  complianceDefaults: StudioComplianceDefaults;
}

export interface CloneFunnelStackResponse {
  sourceLandingPage: LandingPageRecord;
  clonedLandingPage: LandingPageRecord;
  sourceCloakedLink: CloakedLinkRecord | null;
  clonedCloakedLink: CloakedLinkRecord | null;
  experiment: ExperimentWithMetrics | null;
}

export interface AffiliateLeaderboardOfferEntry {
  offerId: string;
  partnerName: string;
  niche: string | null;
  track: string;
  payoutModel: string;
  status: string;
  realClicks: number;
  realConversions: number;
  renewalCount: number;
  realRevenueUsd: number;
  epcUsd: number;
  epcSource: "live" | "estimated";
  optInRatePct: number;
  conversionVelocityPerWeek: number;
  est12mLtvUsd: number;
  amazonAsin: string | null;
  tiktokShopSku: string | null;
  couponCode: string | null;
  linkedGoSlug: string | null;
  linkedLpSlug: string | null;
}

export interface AffiliateLeaderboardBountyEntry {
  bountyId: string;
  brandName: string;
  platform: string;
  status: string;
  cpmRateUsd: number;
  effectiveCpmUsd: number;
  verifiedViews: number;
  earnedUsd: number;
  remainingPoolUsd: number;
}

export interface AffiliateLeaderboardResponse {
  offers: AffiliateLeaderboardOfferEntry[];
  bounties: AffiliateLeaderboardBountyEntry[];
  generatedAt: string;
}

export interface SmartCtaInjectResponse {
  clip: ClipRecord;
  matchedOffer: {
    id: string;
    partnerName: string;
    epcUsd: number;
    est12mLtvUsd: number;
    amazonAsin: string | null;
    tiktokShopSku: string | null;
    couponCode: string | null;
  };
  cloakedLinkSlug: string | null;
  landingPageSlug: string | null;
  ctaCopy: string;
  pinnedCommentText: string;
  disclosureTag: string;
}

export type ExportableEntity =
  | "clips"
  | "offers"
  | "bounties"
  | "subscribers"
  | "attribution_events"
  | "audit_logs";

export interface PlaybookLineageResponse {
  rule: PlaybookRuleRecord;
  timeline: PlaybookRuleRecord[];
  linkedExperiments: Array<{
    id: string;
    name: string;
    stage: string;
    status: string;
    winnerArmId: string | null;
    confidencePct: number | null;
    promotedRuleId: string | null;
  }>;
  auditTrail: AuditLogRecord[];
}

export interface PlaybookRollbackResponse {
  restoredRule: PlaybookRuleRecord;
  retiredRule: PlaybookRuleRecord;
  rolledBackFromId: string;
  restoredSourceId: string;
}

export interface ReadyExperimentWinnerItem {
  experimentId: string;
  name: string;
  stage: string;
  scope: string;
  niche: string | null;
  strategy: string;
  leadingArmId: string;
  leadingArmLabel: string;
  confidencePct: number;
  winProbabilityPct: number;
  liftPct: number;
  totalExposures: number;
  minSampleSize: number;
}

export interface ReadyWinnersResponse {
  readyWinners: ReadyExperimentWinnerItem[];
  count: number;
}

export interface PublishReadinessCheck {
  id: string;
  label: string;
  status: "pass" | "warn" | "fail";
  detail: string;
}

export interface PublishRecommendedSlot {
  id: string;
  label: string;
  isoTimestamp: string;
  reason: string;
}

export interface PublishReadinessResponse {
  clipId: string;
  clipTitle: string;
  targetPlatform: string;
  overallStatus: "ready" | "needs_attention" | "blocked";
  score: number;
  checks: PublishReadinessCheck[];
  hasDisclosure: boolean;
  hasSmartCta: boolean;
  hasRenderedMp4: boolean;
  ctaSlug: string | null;
  recommendedSlots: PublishRecommendedSlot[];
}




