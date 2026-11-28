import type { DataMode } from "./common";
import type { ComputeTier } from "./copilot";
import type { RemoteProviderId } from "./systemPhase8";

export interface OfferLadderRecord {
  id: string;
  name: string;
  primaryOfferId: string;
  downsellOfferId: string;
  upsellOfferId: string | null;
  linkedSequenceId: string | null;
  noClickPivotDays: number;
  active: boolean;
  pivotsTriggeredCount: number;
  recoveredRevenueUsd: number;
  createdAt: string;
}

export interface OfferLadderEvaluateResult {
  status: "evaluated" | "awaiting_approval";
  ladder: OfferLadderRecord;
  scannedSubscribersCount: number;
  eligibleNonClickersCount: number;
  queuedPivotDeliveriesCount: number;
  queuedDeliveryIds: string[];
  transportUsed: "sandbox" | "live";
  approvalGate?: {
    id: string;
    toolName: string;
    previewSummary: string;
    status: string;
  };
}

export interface SponsorBuyoutInput {
  brandName?: string;
  pricingBasis?: "flat_fee" | "cpm";
  baseFlatFeeUsd?: number;
  baseCpmUsd?: number;
  organicReachBaseline: number;
  whitelistingDays: 0 | 30 | 90 | 365;
  rawFootageBuyout: boolean;
  exclusivityDays: 0 | 30 | 90 | 180 | 365;
  bundleCount: number;
}

export interface SponsorBuyoutResult {
  lineItems: Array<{ label: string; amountUsd: number; detail: string }>;
  walkAwayFloorUsd: number;
  recommendedCounterUsd: number;
  anchorAskUsd: number;
  effectiveCpmUsd: number;
  bundleDiscountPct: number;
  brandVoiceUsed: string;
  negotiationScript: string;
  calculatedAt: string;
}

export interface ContextualBanditSliceRow {
  id: string;
  experimentId: string;
  armId: string;
  armLabel: string;
  contextKey: string;
  platform: string;
  geoCountry: string;
  deviceType: string;
  exposures: number;
  conversions: number;
  revenueUsd: number;
  conversionRatePct: number;
  winProbabilityPct: number;
  fallbackState: "active_slice" | "blended_prior" | "global_fallback";
  updatedAt: string;
}

export interface ContextualBanditSegmentSummary {
  contextKey: string;
  platform: string;
  geoCountry: string;
  deviceType: string;
  totalExposures: number;
  totalConversions: number;
  totalRevenueUsd: number;
  winningArmId: string | null;
  winningArmLabel: string | null;
  liftPctVsBaseline: number;
  fallbackState: "active_slice" | "blended_prior" | "global_fallback";
  arms: ContextualBanditSliceRow[];
}

export interface ContextualBanditReport {
  experimentId: string;
  experimentName: string;
  sliceThresholdExposures: number;
  totalSlices: number;
  segments: ContextualBanditSegmentSummary[];
}

export interface CohortLtvNetworkCurve {
  network: string;
  initialConversions: number;
  renewalConversions: number;
  refundClawbacksCount: number;
  initialRevenueUsd: number;
  recurringRenewalUsd: number;
  refundClawbackUsd: number;
  clawbackRatePct: number;
  netLtv30dUsd: number;
  netLtv90dUsd: number;
  netLtv365dUsd: number;
  paybackDays: number;
  isSimulatedCurve: boolean;
}

export interface KillSwitchAlert {
  id: string;
  severity: "crimson" | "amber";
  targetType: "experiment" | "offer" | "link";
  targetId: string;
  title: string;
  reason: string;
  netLossOrBurnUsd: number;
  recommendedAction: string;
  canPause: boolean;
  currentStatus: string;
}

export interface CohortLtvReport {
  mode: DataMode;
  isSimulatedForecast: boolean;
  forecastDisclaimer: string | null;
  summary: {
    realInitialRevenueUsd: number;
    realRenewalRevenueUsd: number;
    realRefundClawbackUsd: number;
    realNetCashflowUsd: number;
    avgClawbackRatePct: number;
    estimatedPaybackDays: number;
  };
  incrementality: {
    experimentsEvaluated: number;
    holdoutExposures: number;
    controlConvRatePct: number;
    variantConvRatePct: number;
    incrementalLiftPct: number;
    incrementalRevenueUsd: number;
  };
  networkCurves: CohortLtvNetworkCurve[];
  killSwitchAlerts: KillSwitchAlert[];
}

export type WaveCascadeStatus =
  | "draft"
  | "wave1_trial"
  | "evaluating"
  | "cascading"
  | "completed"
  | "halted";

export interface WaveCascadeWaveItem {
  waveIndex: number;
  label: string;
  platform: string;
  uniquenessProfile: string | null;
  recommendedSlotLabel: string;
  status: "pending" | "prepared" | "dispatched" | "halted";
  dispatchedAt: string | null;
}

export interface WaveCascadeRecord {
  id: string;
  clipId: string;
  clipTitle?: string;
  status: WaveCascadeStatus;
  trialPlatform: string;
  evaluationHours: number;
  velocityThresholdScore: number;
  currentWaveIndex: number;
  waves: WaveCascadeWaveItem[];
  uniquenessMutatorEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WaveCascadeActionResult {
  status: "created" | "advanced" | "halted" | "completed" | "awaiting_approval";
  velocityScore?: number;
  cascade: WaveCascadeRecord;
  approvalGate?: {
    id: string;
    toolName: string;
    previewSummary: string;
    status: string;
  };
}

export interface GoldenHourKitResult {
  clipId: string;
  clipTitle: string;
  pinnedCtaComment: string;
  seededComments: Array<{ angle: string; text: string }>;
  dmKeywordChecklist: Array<{
    triggerId: string;
    keyword: string;
    matchMode: string;
    active: boolean;
    destinationPreview: string;
  }>;
  milestones: Array<{ minuteMark: string; targetAction: string; goalMetric: string }>;
  generatedAt: string;
}

export type ChannelSentinelStatus = "healthy" | "watch" | "throttled_sentinel";

export interface ChannelHealthSnapshotRecord {
  id: string;
  channelId: string;
  channelName?: string;
  platform: string;
  rollingAvgViews: number;
  latestClipViews: number;
  floorDropPct: number;
  status: ChannelSentinelStatus;
  autoThrottleFactor: number;
  recommendedAction: string;
  checkedAt: string;
}

export interface ChannelSentinelReport {
  snapshots: ChannelHealthSnapshotRecord[];
  historyCount: number;
  summary: {
    healthyCount: number;
    watchCount: number;
    throttledCount: number;
  };
}

export interface RoiComputePolicy {
  roiThrottleEnabled: boolean;
  flagshipEvThresholdUsd: number;
  marginFloorPct: number;
  lowEvPinLocal: boolean;
  updatedAt: string;
}

export interface RoiComputeRoutePreview {
  requestedTier: ComputeTier;
  routedTier: ComputeTier;
  routedModel: string;
  estimatedEvUsd: number;
  currentMarginPct: number;
  estCloudCostUsd: number;
  estMarginSavedUsd: number;
  throttledToLocal: boolean;
  rationale: string;
}

export interface PocketCeoActionResult {
  toolName: string;
  status: string;
  gatePolicy: "AUTO" | "ASK";
  summary: string;
  approveToken?: string;
  approvalGateId?: string;
  output?: unknown;
}

export interface PocketCeoResponse {
  instruction: string;
  platform: RemoteProviderId;
  status: "executed" | "awaiting_approval" | "partial" | "failed";
  summary: string;
  actions: PocketCeoActionResult[];
  pendingApprovalsCount: number;
  executedAt: string;
}

export interface OpsSentinelDigest {
  generatedAt: string;
  pendingApprovalGatesCount: number;
  pendingGates: Array<{ id: string; toolName: string; previewSummary: string }>;
  watchdogAlertsCount: number;
  sentinelThrottledCount: number;
  activeCascadesCount: number;
  topEvPlay: { offerName: string; signalTitle: string; evUsd: number } | null;
  live7dRevenueUsd: number;
  monthlyComputeSpendUsd: number;
}

export interface AcademyMoneySimulatorResponse {
  isInteractiveSimulation: true;
  simulationDisclaimer: string;
  liveBaselines: {
    liveEpcUsd: number;
    liveOptInRatePct: number;
    live12mRecurringLtvUsd: number;
    liveBountyCpmUsd: number;
    activeOffersCount: number;
    activeLinksCount: number;
    liveClicksCount: number;
  };
  firstDollarChecklist: Array<{
    id: string;
    label: string;
    detail: string;
    completed: boolean;
    workspaceTarget: string;
  }>;
  checklistCompletionPct: number;
}
