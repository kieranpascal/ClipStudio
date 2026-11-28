import type { WorkspaceId } from "./common";
import type { ClipMediaAssetRecord, ClipRecord } from "./clips";
import type { FirstFrameAuditResult, MotionCardTemplateId, SilenceZone } from "./apexIntel";
import type { IntelligenceBriefingRecord, PolicyRadarAlertRecord } from "./omnibus";

export interface JumpCutKeepSegment {
  index: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  punchZoomApplied: boolean;
}

export interface AutoJumpCutResponse {
  assetId: string;
  asset: ClipMediaAssetRecord;
  streamUrl: string;
  beforeDurationSec: number;
  afterDurationSec: number;
  secondsTrimmed: number;
  cutsApplied: number;
  silenceZonesRemoved: SilenceZone[];
  keepSegments: JumpCutKeepSegment[];
  alternatingPunchZoom: boolean;
  usedSyntheticProbe: boolean;
}

export interface FilmstripFrameItem {
  frameName: string;
  label: string;
  timestampSec: number;
  url: string;
  sizeBytes: number;
}

export interface ExtractFilmstripResponse {
  clipId: string;
  frames: FilmstripFrameItem[];
  sourceDurationSec: number;
  usedSyntheticProbe: boolean;
}

export interface EnhanceScrollStopResponse {
  clipId: string;
  assetId: string;
  streamUrl: string;
  beforeAudit: FirstFrameAuditResult;
  afterAudit: FirstFrameAuditResult;
  frames: FilmstripFrameItem[];
}

export type MidClipCtaStyle =
  | "lower_third_pill"
  | "comment_keyword_callout"
  | "native_product_tag";

export interface MidClipCtaPlacement {
  timestampPct: number;
  timestampSec: number;
  style: MidClipCtaStyle;
  spokenBridgeCue: string;
  linkedSlugOrKeyword: string;
  updatedAt: string;
}

export interface UgcCreativeSlotItem {
  id: string;
  label: string;
  text: string;
  angle?: string;
}

export type UgcClientStatus =
  | "pending_review"
  | "approved"
  | "revision_requested"
  | "expired";

export interface UgcCreativePackRecord {
  id: string;
  clipId: string | null;
  brandName: string;
  targetPlatform: string;
  reviewToken: string;
  hooks: UgcCreativeSlotItem[];
  bodies: UgcCreativeSlotItem[];
  ctas: UgcCreativeSlotItem[];
  usageRightsDays: number;
  whitelistingFeeUsd: number;
  buyoutTotalUsd: number;
  expiresAt: string;
  clientStatus: UgcClientStatus;
  permutationsCount: number;
  daysUntilExpiry: number;
  expiryAlertLevel: "ok" | "expiring_soon" | "expired";
  reviewUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface MotionCardGalleryItem {
  assetId: string;
  clipId: string | null;
  template: MotionCardTemplateId;
  headline: string;
  metricValue: string;
  subtitle: string;
  accentColor: string;
  durationSec: number;
  width: number;
  height: number;
  streamUrl: string;
  posterThumbnailUrl: string | null;
  createdAt: string;
}

export interface AcademyStepProgressRecord {
  featureId: string;
  completedSteps: number[];
  status: "not_started" | "in_progress" | "completed";
  lastVisitedAt: string;
  updatedAt: string;
}

export interface WorkspaceMasteryItem {
  workspace: WorkspaceId;
  label: string;
  totalFeatures: number;
  completedFeatures: number;
  masteryPct: number;
}

export interface AiLearningFeedItem {
  ruleId: string;
  domain: string;
  niche: string | null;
  platform: string | null;
  ruleText: string;
  confidenceScore: number;
  sampleSize: number;
  liftPct: number | null;
  rationale: string | null;
  updatedAt: string;
}

export interface DaemonInsightFeedItem {
  runId: string;
  summary: string;
  personaScore: number | null;
  complianceScore: number | null;
  createdAt: string;
}

export interface AcademyCatalogResponse {
  liveToolCount: number;
  masteryPct: number;
  completedFeaturesCount: number;
  totalLiveFeaturesCount: number;
  totalPlannedFeaturesCount: number;
  workspaceMastery: WorkspaceMasteryItem[];
  progressByFeatureId: Record<string, AcademyStepProgressRecord>;
  aiLearningFeed: AiLearningFeedItem[];
  recentDaemonInsights: DaemonInsightFeedItem[];
  policyRadarAlerts: PolicyRadarAlertRecord[];
  latestBriefing: IntelligenceBriefingRecord | null;
  generatedAt: string;
}

export interface PitchDeckMetricPill {
  label: string;
  value: string;
  badge: "LIVE SQLITE DATA" | "ARCHITECTURE" | "FORECAST / TARGET";
}

export interface PitchDeckSlide {
  slideKey: string;
  slideNumber: number;
  title: string;
  subtitle: string;
  category: string;
  visualKey: string;
  bodyMarkdown: string;
  bullets: string[];
  metrics: PitchDeckMetricPill[];
  presenterNotes: string;
  enabled: boolean;
  isCustomized: boolean;
}

export interface LivingPitchDeckResponse {
  title: string;
  subtitle: string;
  generatedAt: string;
  liveFeaturesCount: number;
  plannedFeaturesCount: number;
  liveToolsCount: number;
  provenWinnersCount: number;
  slides: PitchDeckSlide[];
}

export interface UpdateMidClipCtaResponse {
  clip: ClipRecord;
  midClipCta: MidClipCtaPlacement;
}
