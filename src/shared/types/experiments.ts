import type { DataMode } from "./common";

export type ExperimentStage =
  | "hook"
  | "trial_reel"
  | "cta_placement"
  | "landing_page"
  | "cloaked_link"
  | "email_subject";

export type ExperimentScope =
  | "video_hook_ab"
  | "landing_page_bandit"
  | "cloaked_link_bandit"
  | "email_subject_ab"
  | "cta_placement_ab";

export type ExperimentTargetEntityType =
  | "clip"
  | "landing_page"
  | "cloaked_link"
  | "email_step";

export type ExperimentStrategy = "classic_ab" | "thompson_bandit";

export type ExperimentStatus =
  | "running"
  | "paused"
  | "completed"
  | "winner_locked"
  | "archived";

export type AttributionEventType =
  | "video_stat_sync"
  | "link_click"
  | "lp_view"
  | "email_optin"
  | "email_click"
  | "conversion_initial"
  | "conversion_renewal"
  | "conversion_clawback"
  | "coupon_redeem"
  | "bounty_payout"
  | "commerce_tag_click"
  | "dm_trigger_matched"
  | "lm_view"
  | "lm_cta_click"
  | "upsell_triggered";

export interface ExperimentRecord {
  id: string;
  name: string;
  stage: ExperimentStage;
  strategy: ExperimentStrategy;
  niche: string | null;
  status: ExperimentStatus;
  winnerArmId: string | null;
  confidencePct: number | null;
  promotedRuleId: string | null;
  createdAt: string;
}

export interface ExperimentArmRecord {
  id: string;
  experimentId: string;
  label: string;
  payload: Record<string, unknown> | null;
  alpha: number;
  beta: number;
  trafficWeightPct: number;
  impressions: number;
  conversions: number;
  revenueUsd: number;
  retentionPct: number;
}

export interface ExperimentArmMetrics extends ExperimentArmRecord {
  exposures: number;
  conversionRatePct: number;
  winProbabilityPct: number;
  allocationWeight: number;
  liftPct: number;
  isControl: boolean;
  isLeading: boolean;
  isWinner: boolean;
}

export interface ExperimentWithMetrics extends ExperimentRecord {
  scope: ExperimentScope;
  targetEntityType: ExperimentTargetEntityType | null;
  targetEntityId: string | null;
  minSampleSize: number;
  minExplorationFloor: number;
  updatedAt: string;
  totalExposures: number;
  totalConversions: number;
  totalRevenueUsd: number;
  pValue: number | null;
  liftPct: number;
  leadingArmId: string | null;
  sampleProgressPct: number;
  arms: ExperimentArmMetrics[];
}

export interface AttributionEventRecord {
  id: string;
  eventType: AttributionEventType;
  clipId: string | null;
  offerId: string | null;
  linkId: string | null;
  lpId: string | null;
  experimentId: string | null;
  armId: string | null;
  subscriberId: string | null;
  platform: string | null;
  subIdRaw: string | null;
  amountUsd: number;
  isRecurring: boolean;
  isSimulated: boolean;
  metadata: Record<string, unknown> | null;
  occurredAt: string;
}

export interface SankeyNode {
  id: string;
  column: 0 | 1 | 2 | 3;
  label: string;
  sublabel: string;
  events: number;
  revenueUsd: number;
  isSimulated: boolean;
}

export interface SankeyLink {
  id: string;
  sourceId: string;
  targetId: string;
  events: number;
  revenueUsd: number;
  isSimulated: boolean;
}

export interface AttributionSankeyResponse {
  mode: DataMode;
  days: number;
  isSimulatedForecast: boolean;
  forecastDisclaimer: string | null;
  nodes: SankeyNode[];
  links: SankeyLink[];
  summary: {
    totalEvents: number;
    totalClicks: number;
    totalOptins: number;
    totalConversions: number;
    totalRevenueUsd: number;
    recurringRevenueUsd: number;
    cpaAndBountyUsd: number;
  };
}

export interface VelocityDailyPoint {
  date: string;
  label: string;
  dailyRevenueUsd: number;
  evergreenRevenueUsd: number;
  quickTrendRevenueUsd: number;
  ma30RevenueUsd: number;
  clicks: number;
  ma30Clicks: number;
  optins: number;
  conversions: number;
}

export interface Forecast90dPoint {
  dayOffset: number;
  dateLabel: string;
  evergreenCumulativeUsd: number;
  quickTrendCumulativeUsd: number;
  totalCumulativeUsd: number;
  isSimulated: true;
}

export interface VelocityForecastResponse {
  mode: DataMode;
  days: number;
  isSimulatedForecast: boolean;
  forecastDisclaimer: string | null;
  dailySeries: VelocityDailyPoint[];
  forecast90d: Forecast90dPoint[];
  summary: {
    windowRevenueUsd: number;
    latestMa30RevenueUsd: number;
    latestMa30Clicks: number;
    velocityDeltaPct: number;
    momentumStatus: "Accelerating" | "On Pace" | "Decelerating";
    evergreenSharePct: number;
    projected90dEvergreenUsd: number | null;
    projected90dQuickTrendUsd: number | null;
    signalDiagnosis: string;
  };
}

export interface HeatmapCell {
  dayOfWeek: number;
  dayLabel: string;
  hour: number;
  hourLabel: string;
  clicks: number;
  optins: number;
  conversions: number;
  revenueUsd: number;
  intensityScore: number;
  isSimulated: boolean;
}

export interface HeatmapPeakSlot {
  dayOfWeek: number;
  dayLabel: string;
  hour: number;
  hourLabel: string;
  clicks: number;
  optins: number;
  conversions: number;
  revenueUsd: number;
  intensityScore: number;
}

export interface ConversionHeatmapResponse {
  mode: DataMode;
  days: number;
  platform: string;
  isSimulatedForecast: boolean;
  forecastDisclaimer: string | null;
  cells: HeatmapCell[];
  topSlots: HeatmapPeakSlot[];
  totals: {
    clicks: number;
    optins: number;
    conversions: number;
    revenueUsd: number;
  };
}

export interface SponsorHealthItem {
  id: string;
  brand: string;
  niche: string | null;
  dealModel: string | null;
  status: string;
  spendUsd: number;
  estMonthlyUsd: number;
  avg30dRoiPct: number;
  deliverablesContracted: number;
  deliverablesCompleted: number;
  pacingPct: number;
  linkedViews: number;
  attributedClicks: number;
  attributedConversions: number;
  attributedRevenueUsd: number;
  effectiveCpmUsd: number;
  targetCpmUsd: number;
  burnRateCtrPer100Usd: number;
  healthStatus: "healthy" | "watch" | "burn_alert" | "renewal_due";
  alertReason: string | null;
}

export interface ClipRoiRow {
  clipId: string;
  title: string;
  platform: string;
  niche: string | null;
  publishStatus: string;
  views: number;
  clicks: number;
  optins: number;
  conversions: number;
  evergreenRevenueUsd: number;
  quickTrendRevenueUsd: number;
  totalRevenueUsd: number;
  epcUsd: number;
  rpmUsd: number;
  activeExperimentsCount: number;
}

export interface SponsorHealthResponse {
  sponsors: SponsorHealthItem[];
  clipRoiLedger: ClipRoiRow[];
  summary: {
    totalActiveDeals: number;
    burnAlertsCount: number;
    renewalAlertsCount: number;
    totalContractValueUsd: number;
    totalAttributedRevenueUsd: number;
  };
}
