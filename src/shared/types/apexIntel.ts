import type { PlaybookDomain, PlaybookRuleRecord } from "./brain";
import type { ClipMediaAssetRecord, ClipRecord } from "./clips";
import type { EvMatrixPlay } from "./revenue";
import type { BrollCue } from "./studio";

export type CapitalAllocationTag = "scale_up" | "hold" | "cut_dead_weight";
export type EvWindowStatus = "prime_window" | "closing_fast" | "expired_skip";

export interface PortfolioAllocationRow {
  niche: string;
  offerCount: number;
  clipsProduced: number;
  estProductionHours: number;
  realAttributedRevenueUsd: number;
  netDollarsPerHour: number;
  evPotentialPerHourUsd: number;
  allocationTag: CapitalAllocationTag;
  rationale: string;
}

export interface MorningBriefingResponse {
  headline: string;
  readTimeSec: number;
  pendingAskApprovalsCount: number;
  watchdogAlertsCount: number;
  watchdogFailoversCount: number;
  daemonSummary: string;
  daemonEnabled: boolean;
  topEvPlays: EvMatrixPlay[];
  actionBullets: string[];
  portfolioAllocations: PortfolioAllocationRow[];
  generatedAt: string;
}

export interface RivalMonetizationProfileRecord {
  id: string;
  signalId: string | null;
  competitorHandle: string;
  platform: string;
  monetizationChannels: string[];
  detectedDmKeywords: string[];
  sponsorBrands: string[];
  estRevenueModel: string;
  notes: string | null;
  createdAt: string;
}

export interface CrossNicheTransferResponse {
  sourceLabel: string;
  sourceNiche: string;
  targetNiche: string;
  targetPlatform: string;
  adaptedHookPattern: string;
  adaptedBeatCadence: string[];
  monetizationBridge: string;
  reusableRuleText: string;
  savedRule: PlaybookRuleRecord | null;
  createdClip: ClipRecord | null;
  provider: string;
}

export interface CausalRuleCreditItem {
  ruleId: string;
  domain: PlaybookDomain;
  niche: string | null;
  ruleText: string;
  currentConfidence: number;
  recommendedConfidence: number;
  presentCount: number;
  absentCount: number;
  meanValueWhenPresentUsd: number;
  meanValueWhenAbsentUsd: number;
  marginalLiftPct: number;
  shapleyCreditUsd: number;
  verdict: "true_driver" | "confounded_noise" | "neutral" | "negative_drag";
  explanation: string;
}

export interface CausalCreditReport {
  clipsAnalyzed: number;
  realAttributionEventsCount: number;
  rulesEvaluated: number;
  items: CausalRuleCreditItem[];
  topDrivers: CausalRuleCreditItem[];
  generatedAt: string;
}

export interface RedTeamFailureMode {
  id: string;
  category: "retention_cliff" | "weak_monetization_bridge" | "trend_decay_risk" | "compliance_hazard";
  severity: "amber" | "crimson";
  title: string;
  critique: string;
  preMortemFix: string;
  riskScore: number;
}

export interface RedTeamPreMortemResult {
  targetLabel: string;
  missionId: string | null;
  clipId: string | null;
  overallRiskScore: number;
  survivalVerdict: "ship_ready" | "fix_before_render" | "high_failure_risk";
  failureModes: RedTeamFailureMode[];
  topFixChecklist: string[];
  provider: string;
  analyzedAt: string;
}

export type PlaybookPackId = "recurring_saas_affiliate" | "clipping_bounties" | "ugc_brand_deals";

export interface PlaybookPackSpec {
  id: PlaybookPackId;
  name: string;
  description: string;
  ruleCount: number;
}

export interface InstallPlaybookPackResponse {
  packId: PlaybookPackId;
  packName: string;
  insertedRules: PlaybookRuleRecord[];
  skippedExistingCount: number;
  totalPackRules: number;
}

export interface SilenceZone {
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface DeadZoneCutItem {
  id: string;
  kind: "dead_air" | "flat_audio" | "static_visual";
  startSec: number;
  endSec: number;
  durationSec: number;
  severity: "amber" | "crimson";
  recommendation: string;
}

export interface FirstFrameAuditResult {
  contrastScore: number;
  legibilityVerdict: "scroll_stop_ready" | "needs_contrast_boost" | "muddy_or_dark_reframe";
  luminanceAvg: number;
  contrastSpread: number;
  saturationAvg: number;
  hookBannerWords: number;
  notes: string[];
}

export interface StudioTelemetryScanRecord {
  id: string;
  clipId: string;
  assetId: string | null;
  silenceZones: SilenceZone[];
  sceneCutTimestamps: number[];
  deadZoneCutList: DeadZoneCutItem[];
  firstFrameContrastScore: number;
  firstFrameLegibilityVerdict: FirstFrameAuditResult["legibilityVerdict"];
  pacingScore: number;
  scannedAt: string;
}

export interface PsychoacousticScanResponse {
  scan: StudioTelemetryScanRecord;
  firstFrameAudit: FirstFrameAuditResult;
  usedSyntheticProbe: boolean;
  ffmpegAvailable: boolean;
}

export type MotionCardTemplateId =
  | "payout_receipt"
  | "stat_counter"
  | "imessage_bubble"
  | "vs_comparison"
  | "dashboard_kpi_pop"
  | "comment_reply_card";

export interface GenerateMotionCardResponse {
  asset: ClipMediaAssetRecord;
  template: MotionCardTemplateId;
  streamUrl: string;
  previewSvgDataUri: string;
  posterThumbnailUrl?: string | null;
  accentColor?: string;
  width: number;
  height: number;
  durationSec: number;
  ffmpegRendered: boolean;
  providerCostUsd: number;
}

export type EmotionalPolarity = "tension" | "proof" | "curiosity" | "payoff";

export interface MatchedBeatCue {
  beatIndex: number;
  startSec: number;
  endSec: number;
  scriptExcerpt: string;
  polarity: EmotionalPolarity;
  polarityScore: number;
  matchedAssetId: string;
  matchedAssetTitle: string;
  matchedAssetLicense: string;
  recommendedEffect: BrollCue["effect"];
}

export interface MatchBeatsResponse {
  clipId: string;
  clipTitle: string;
  beats: MatchedBeatCue[];
  injectedCuesCount: number;
  clip: ClipRecord | null;
}
