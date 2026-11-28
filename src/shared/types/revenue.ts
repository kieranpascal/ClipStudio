export interface EvPlayMathBreakdown {
  pDistribution: number;
  estViews: number;
  adRpmUsd: number;
  directCtr: number;
  offerEpcUsd: number;
  dmOrLpOptInRate: number;
  est12mLtvUsd: number;
  cappedBountyCpmUsd: number;
  adRevenueComponentUsd: number;
  directCtaComponentUsd: number;
  ltvOptInComponentUsd: number;
  bountyComponentUsd: number;
  formulaSummary: string;
}

export interface EvMatrixPlay {
  playId: string;
  signalId: string | null;
  signalTitle: string;
  signalType: string;
  niche: string;
  offerId: string;
  partnerName: string;
  offerTrack: "evergreen_recurring" | "quick_trend" | "clipping_bounty";
  playCategory: "evergreen_recurring_ltv" | "quick_trend_cpa_bounty";
  bountyId: string | null;
  bountyBrandName: string | null;
  expectedValueUsd: number;
  rawExpectedValueUsd?: number;
  evPer1kViewsUsd: number;
  confidenceScore: number;
  decayHalfLifeHours?: number;
  peakWindowRemainingHours?: number;
  productionLeadHours?: number;
  decayPenaltyMultiplier?: number;
  windowStatus?: "prime_window" | "closing_fast" | "expired_skip";
  isHiddenGem: boolean;
  hiddenGemReason: string | null;
  suggestedHookAngle: string;
  math: EvPlayMathBreakdown;
}

export interface EvMatrixResponse {
  plays: EvMatrixPlay[];
  evergreenPlays: EvMatrixPlay[];
  quickTrendAndBountyPlays: EvMatrixPlay[];
  hiddenGems: EvMatrixPlay[];
  matrixDimensions: {
    signals: number;
    offers: number;
    bounties: number;
    totalPairings: number;
  };
  baselines: {
    medianClipViews: number;
    avgOptInRate: number;
    avgDirectCtr: number;
    liveOffersCount: number;
  };
  generatedAt: string;
}

export interface EvExecuteResponse {
  playId: string;
  clipId: string;
  clipTitle: string;
  smartCtaCopy: string;
  leadMagnetSlug: string | null;
  landingPageId: string | null;
  landingPageSlug: string | null;
  cloakedLinkSlug: string | null;
  missionId: string | null;
}

export type RevenueWizardId =
  | "affiliate_sprint"
  | "bounty_hunter"
  | "comment_to_dm"
  | "resurrection_geoclone"
  | "brand_ugc_pack";

export interface RevenueWizardSpec {
  id: RevenueWizardId;
  title: string;
  subtitle: string;
  outcome: string;
  workspacesTouched: string[];
  supportsAutoMode: boolean;
}

export interface RevenueWizardStepPreview {
  stepNumber: number;
  title: string;
  detail: string;
  gateMode: "AUTO" | "ASK";
}

export interface RevenueWizardRunResult {
  wizardId: RevenueWizardId;
  mode: "guided_preview" | "auto_execute";
  summary: string;
  steps: RevenueWizardStepPreview[];
  createdEntities: Record<string, unknown>;
  links: {
    leadMagnetUrl?: string | null;
    landingPageUrl?: string | null;
    cloakedGoUrl?: string | null;
    ugcPreviewUrl?: string | null;
  };
  pendingAskGateIds: string[];
}

export type MoneyDaemonCadence = "hourly" | "every_6h" | "daily";
export type MoneyDaemonAutonomyLevel = "draft_and_ask" | "auto_safe_stages";

export interface MoneyDaemonConfig {
  enabled: boolean;
  cadence: MoneyDaemonCadence;
  maxDailyRuns: number;
  dailyCloudSpendCapUsd: number;
  autonomyLevel: MoneyDaemonAutonomyLevel;
  targetNiches: string[];
  minEvThresholdUsd: number;
  updatedAt: string;
}

export interface DaemonRunRecord {
  id: string;
  triggerSource: "manual" | "scheduler" | "copilot" | "mcp";
  status: "completed" | "skipped_threshold" | "skipped_cap" | "failed";
  selectedPlay: Record<string, unknown> | null;
  createdEntities: Record<string, unknown> | null;
  personaScore: number | null;
  complianceScore: number | null;
  estCloudCostUsd: number;
  summary: string;
  createdAt: string;
}

export interface DmTriggerRecord {
  id: string;
  keyword: string;
  matchMode: "contains" | "exact";
  clipId: string | null;
  linkedLandingPageId: string | null;
  linkedOfferId: string | null;
  dmOpeningMessage: string;
  dmFollowupMessage: string | null;
  active: boolean;
  triggerCount: number;
  conversionCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DmPerformanceSummary {
  totalDmMatches: number;
  totalDmConversions: number;
  dmCtrPct: number;
  linkInBioClicks: number;
  linkInBioCtrPct: number;
  dmVsBioLiftPct: number;
}

export interface DmSimulationResult {
  matched: boolean;
  trigger: DmTriggerRecord | null;
  trackedUrl: string | null;
  personalizedDmReply: string | null;
  followupDmReply: string | null;
  attributionEventId: string | null;
  selectedVariant?: {
    id: string;
    label: string;
    exposures: number;
    conversions: number;
  } | null;
  contextKey?: string | null;
  fallbackState?: "active_slice" | "blended_prior" | "global_fallback" | null;
}

export type LeadMagnetFormat = "cheat_sheet" | "checklist" | "blueprint_7d";

export interface LeadMagnetSection {
  heading: string;
  bullets: string[];
}

export interface LeadMagnetRecord {
  id: string;
  slug: string;
  title: string;
  format: LeadMagnetFormat;
  niche: string | null;
  linkedOfferId: string | null;
  linkedClipId: string | null;
  summary: string;
  sections: LeadMagnetSection[];
  ctaHeadline: string;
  ctaUrl: string | null;
  disclosureText: string;
  viewsCount: number;
  experimentId?: string | null;
  headlineVariantB?: string | null;
  ctaVariantB?: string | null;
  ctaClicksCount?: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export type WatchdogAlertKind =
  | "broken_or_unsafe_link"
  | "paused_or_expired_offer"
  | "bounty_pool_exhausted"
  | "zero_click_stale_link"
  | "ugc_rights_expiring";

export interface WatchdogAlert {
  id: string;
  kind: WatchdogAlertKind;
  severity: "amber" | "crimson";
  entityType: "cloaked_link" | "affiliate_offer" | "clipping_bounty" | "ugc_pack";
  entityId: string;
  title: string;
  detail: string;
  autoActionTaken: string | null;
}

export interface WatchdogReport {
  checkedLinks: number;
  checkedOffers: number;
  checkedBounties: number;
  checkedUgcPacks: number;
  failoversTriggered: number;
  alerts: WatchdogAlert[];
  lastRunAt: string;
}

export interface PersonaFeedbackItem {
  personaId: string;
  personaName: string;
  archetype: string;
  holdScore: number;
  predictedSwipeAwaySec: number;
  verdict: string;
  fixSuggestion: string;
}

export interface EuAiActArt50Status {
  requiresAiLabel: boolean;
  compliant: boolean;
  detectedSyntheticSignals: string[];
  recommendedLabel: string;
}

export interface PersonaPanelResult {
  clipId: string;
  overallHoldScore: number;
  sendsPerReachScore: number;
  predictedAvgSwipeAwaySec: number;
  midClipCtaSec: number;
  midClipCtaLine: string;
  euAiActArt50: EuAiActArt50Status;
  personas: PersonaFeedbackItem[];
  autoFixApplied: boolean;
  reflectionScoreAfterFix: number | null;
  analyzedAt: string;
}

export interface ObjectionCluster {
  theme: string;
  count: number;
  sampleComments: string[];
  recommendedRebuttal: string;
}

export interface ObjectionHealResult {
  clusters: ObjectionCluster[];
  proposedFaqItems: Array<{ question: string; answer: string }>;
  landingPageGateId: string | null;
  sequenceId: string | null;
  step2EmailId: string | null;
  objectionClipId: string;
  summary: string;
}

export interface ResurrectionCandidate {
  clipId: string;
  title: string;
  niche: string | null;
  sourcePlatform: string;
  views: number;
  linkedOfferId: string | null;
  offerName: string | null;
  offerEpcUsd: number;
  candidateKind: "stalled_high_epc" | "geo_clone_winner";
  recommendedLocales: string[];
  reason: string;
}

export interface ResurrectionCandidatesResponse {
  stalledHighEpc: ResurrectionCandidate[];
  geoCloneWinners: ResurrectionCandidate[];
  generatedAt: string;
}

export interface ResurrectionExecuteResponse {
  clipId: string;
  mode: "trial_reel_relaunch" | "geo_language_clone";
  forkedClipIds: string[];
  localizedLocales: string[];
  updatedGoSlugs: string[];
  summary: string;
}

export interface UgcPackRecord {
  id: string;
  token: string;
  brandName: string;
  niche: string | null;
  productName: string;
  linkedOfferId: string | null;
  hooks: Array<{ id: string; label: string; angle: string; scriptFirst3s: string }>;
  bodies: Array<{ id: string; label: string; scriptBody: string }>;
  ctas: Array<{ id: string; label: string; scriptCta: string }>;
  baseRateUsd: number;
  usageRightsPct: number;
  exclusivityPct: number;
  buyoutUsd: number;
  usageRightsExpiresAt: string;
  status: "draft" | "shared" | "approved" | "expired";
  createdAt: string;
  updatedAt: string;
}

export type PlatformUniquenessProfile =
  | "tiktok_native"
  | "reels_native"
  | "shorts_native"
  | "fb_native";
