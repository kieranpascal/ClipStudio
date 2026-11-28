import type { ApprovalGateRecord } from "./brain";

export type DistributionProviderType =
  | "postiz"
  | "upload_post"
  | "buffer"
  | "post_bridge"
  | "ayrshare"
  | "webhook"
  | "telegram_channel"
  | "discord_channel"
  | "bluesky"
  | "mastodon"
  | "wordpress"
  | "beehiiv";

export interface DistributionProviderRecord {
  id: string;
  providerType: DistributionProviderType;
  label: string;
  baseUrl: string;
  secretKeyRef: string | null;
  hasVaultToken: boolean;
  maskedTokenPreview: string | null;
  connectedChannels: string[];
  active: boolean;
  lastHealthCheckAt: string | null;
  lastStatus: string;
  createdAt: string;
}

export interface ProviderQuotaAdvisory {
  platform: string;
  severity: "info" | "warning";
  advisory: string;
}

export interface ProviderCatalogItem {
  providerType: DistributionProviderType;
  displayName: string;
  supportedChannelCount: number;
  defaultBaseUrl: string;
  defaultChannels: string[];
  authNote: string;
  requiresAppReview: boolean;
}

export interface ProviderTestResult {
  providerId: string;
  providerType: DistributionProviderType;
  reachable: boolean;
  dryRun: boolean;
  hasVaultToken: boolean;
  checkedAt: string;
  statusLabel: string;
  advisories: ProviderQuotaAdvisory[];
  message: string;
}

export interface ProviderDispatchResult {
  status: "dry_run_preview" | "awaiting_approval" | "dispatched";
  providerId: string;
  providerType: DistributionProviderType;
  dryRun: boolean;
  targetChannels: string[];
  advisories: ProviderQuotaAdvisory[];
  payloadPreview: Record<string, unknown>;
  approvalGate?: ApprovalGateRecord;
  approveToken?: string;
  httpStatus?: number;
  dispatchedAt: string;
}

export interface AtomizedShortVideoItem {
  platform: string;
  aspectRatio: string;
  title: string;
  hook: string;
  caption: string;
  hashtags: string[];
  ctaLink: string;
  complianceNote: string;
}

export interface AtomizedCarouselDeckItem {
  format: string;
  aspectRatio: string;
  coverHeadline: string;
  slides: string[];
  ctaSlide: string;
}

export interface AtomizedCommunityBroadcastItem {
  channel: string;
  subjectOrHeader: string;
  messageBody: string;
  ctaUrl: string;
}

export interface AtomizedClipPack {
  sourceId: string;
  sourceKind: "clip" | "long_form_blueprint";
  sourceTitle: string;
  niche: string;
  generatedAt: string;
  modalities: {
    shortFormVideo: AtomizedShortVideoItem[];
    carouselsAndDecks: AtomizedCarouselDeckItem[];
    communityBroadcasts: AtomizedCommunityBroadcastItem[];
    searchAndSeo: {
      seoBlogArticle: {
        title: string;
        slug: string;
        metaDescription: string;
        canonicalLpUrl: string;
        markdownBody: string;
        targetPlatforms: string[];
      };
      quoraRedditBrief: {
        questionAngle: string;
        valueAnswer: string;
        softCta: string;
      };
      googleBusinessProfileUpdate: {
        headline: string;
        summary: string;
        ctaType: string;
        ctaUrl: string;
      };
    };
    audioMicroPodcast: {
      episodeTitle: string;
      showNotes: string;
      chapters: string[];
      enclosureUrl: string;
      podcastFeedUrl: string;
      durationSec: number;
    };
  };
}

export type IngestionConnectorType =
  | "youtube_atom"
  | "google_news_rss"
  | "google_trends_rss"
  | "hacker_news"
  | "product_hunt_rss"
  | "github_releases"
  | "bluesky_search"
  | "mastodon_tag"
  | "wikipedia_spikes"
  | "arxiv_rss"
  | "substack_rss"
  | "platform_changelog"
  | "custom_rss";

export interface IngestionSourceRecord {
  id: string;
  name: string;
  connectorType: IngestionConnectorType;
  urlOrQuery: string;
  category: string;
  niche: string;
  active: boolean;
  signalsIngestedCount: number;
  clipsSpawnedCount: number;
  attributedRevenueUsd: number;
  roiScore: number;
  lastFetchedAt: string | null;
  lastError: string | null;
  createdAt: string;
}

export type ConvergenceBadge = "single_source" | "emerging_2x" | "breakout_convergence";

export interface NarrativeClusterRecord {
  id: string;
  title: string;
  normalizedTopicKey: string;
  sourceCount: number;
  platforms: string[];
  signalIds: string[];
  velocityScore: number;
  convergenceBadge: ConvergenceBadge;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface SaasLaunchRadarItem {
  launchId: string;
  title: string;
  sourceName: string;
  connectorType: IngestionConnectorType;
  sourceUrl: string;
  niche: string;
  estRecurringCommissionPct: number;
  estLtvUsd: number;
  velocityScore: number;
  recommendedOfferHook: string;
  detectedAt: string;
}

export interface SourceRoiRow {
  sourceId: string;
  name: string;
  connectorType: IngestionConnectorType;
  active: boolean;
  signalsIngestedCount: number;
  clipsSpawnedCount: number;
  attributedRevenueUsd: number;
  revenuePerSignalUsd: number;
  clipConversionRatePct: number;
  roiScore: number;
  isLowRoiNoisy: boolean;
}

export interface SourceRoiReport {
  generatedAt: string;
  totalSources: number;
  activeSources: number;
  lowRoiCount: number;
  rows: SourceRoiRow[];
}

export interface OmnibusIngestReport {
  dryRun: boolean;
  sourcesProcessed: number;
  itemsIngested: number;
  signalsCreated: number;
  clustersUpdated: number;
  breakoutCount: number;
  ranAt: string;
}

export type PolicyRadarSeverity = "info" | "warning" | "critical";
export type PolicyRadarStatus = "unread" | "acknowledged" | "applied_to_guard" | "dismissed";

export interface ProposedCompliancePatch {
  targetRuleKey: string;
  platform: string;
  complianceDefaultsPatch: Record<string, unknown>;
  playbookRuleText: string;
  domain: string;
  rationale: string;
}

export interface PolicyRadarAlertRecord {
  id: string;
  platform: string;
  title: string;
  summary: string;
  severity: PolicyRadarSeverity;
  sourceUrl: string;
  proposedCompliancePatch: ProposedCompliancePatch;
  status: PolicyRadarStatus;
  detectedAt: string;
}

export interface IntelligenceBriefingRecord {
  id: string;
  cadence: "daily" | "weekly";
  title: string;
  markdownContent: string;
  exportPath: string;
  audioAssetId: string | null;
  audioStreamUrl: string | null;
  highlights: Record<string, unknown>;
  createdAt: string;
}

export interface SkillGapStageMetric {
  stageKey: string;
  label: string;
  observedValue: string;
  benchmarkValue: string;
  scorePct: number;
  status: "healthy" | "watch" | "bottleneck";
}

export interface SkillGapDiagnosisResponse {
  generatedAt: string;
  bottleneckStageKey: string;
  bottleneckTitle: string;
  bottleneckSummary: string;
  stages: SkillGapStageMetric[];
  recommendedGuides: Array<{
    featureId: string;
    title: string;
    workspace: string;
    subView: string;
    reason: string;
  }>;
  swipeFileTeardowns: Array<{
    id: string;
    domain: string;
    contentText: string;
    userNote: string | null;
  }>;
  recommendedHypothesis: {
    domain: string;
    niche: string;
    platform: string;
    ruleText: string;
    rationale: string;
  };
}
