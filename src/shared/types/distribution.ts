import type { ContentNiche, SupportedLocale } from "./common";
import type { ClipRecord } from "./clips";
import type { ComplianceCheckResult } from "./studio";

export type DistributionPlatformId =
  | "YouTube Shorts"
  | "TikTok"
  | "Instagram Reels"
  | "Instagram Carousels"
  | "X/Twitter"
  | "LinkedIn"
  | "Threads"
  | "Facebook Reels"
  | "Snapchat Spotlight"
  | "Pinterest Idea Pins"
  | "Rumble"
  | "Bluesky";

export interface PublishQueueItem {
  clip: ClipRecord;
  queueOrder: number;
  compliance: ComplianceCheckResult;
}

export interface SyndicationRuleV2 {
  id: string;
  name: string;
  enabled: boolean;
  flipDirection: boolean;
  sourcePlatform: "Instagram Reels" | "YouTube Shorts" | "TikTok";
  trialReelGraduateMinHoldPct: number;
  triggerNiche: ContentNiche | "all";
  minQaStatus: "pending" | "approved";
  stripWatermark: boolean;
  targetPlatforms: DistributionPlatformId[];
  retryOnApiFail: boolean;
  createdAt: string;
}

export interface SyndicationDryRunResult {
  ruleId: string;
  ruleName: string;
  flipDirection: boolean;
  passCount: number;
  warnCount: number;
  failCount: number;
  checks: Array<{
    clipId: string;
    title: string;
    status: "pass" | "warn" | "fail";
    detail: string;
  }>;
}

export interface PlatformExpansionPack {
  platform: DistributionPlatformId;
  aspectRatio: string;
  durationTarget: string;
  title: string;
  hook: string;
  caption: string;
  hashtags: string[];
  disclosure: string;
  ctaLink: string;
  complianceNote: string;
}

export interface ChannelFleetAccount {
  id: string;
  name: string;
  handle: string;
  platform: DistributionPlatformId;
  locale: SupportedLocale;
  niche: ContentNiche;
  stage: "warmup" | "scaling" | "monetized";
  dailyPostCap: number;
  staggerJitterMin: number;
  assumedRpmUsd: number;
  healthScore: number;
  localizedClipCount: number;
  active: boolean;
}
