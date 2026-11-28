import type { ContentNiche, SupportedLocale } from "./common";

export type ContentFormat = "short_video" | "carousel_4x5" | "long_form";

export type QaStatus = "pending" | "approved" | "review" | "rejected";

export type PublishStatus = "draft" | "ready" | "scheduled" | "published";

export type ClipAssetRole =
  | "voiceover_wav"
  | "rendered_mp4"
  | "carousel_zip"
  | "vault_stock"
  | "vault_meme"
  | "ai_image"
  | "ai_video"
  | "ai_music";

export type LongFormStatus = "queued" | "scripting" | "in-production" | "published";

export interface ClipRecord {
  id: string;
  contentFormat: ContentFormat;
  sourcePlatform: string;
  sourceUrl: string | null;
  title: string;
  gameCategory: string | null;
  niche: ContentNiche | string | null;
  streamerName: string | null;
  streamerHandle: string | null;
  views: number;
  channelBaselineViews: number | null;
  outlierMultiplier: number | null;
  durationSec: number;
  duplicateCrossPosts: number;
  gameplayThumbnail: string | null;
  facecamThumbnail: string | null;
  transcript: string | null;
  isFaceless: boolean;
  facelessStyle: string | null;
  qaStatus: QaStatus;
  qaResult: Record<string, unknown> | null;
  clipHealth: Record<string, unknown> | null;
  hookGrade: Record<string, unknown> | null;
  layout: Record<string, unknown> | null;
  captions: unknown[] | null;
  carouselSlides: unknown[] | null;
  sfxCues: unknown[] | null;
  brollCues: unknown[] | null;
  hookVariants: unknown[] | null;
  localizations: Record<string, unknown> | null;
  activeLocale: SupportedLocale | string;
  reviewNotes: unknown[] | null;
  seo: Record<string, unknown> | null;
  complianceFlags: Record<string, unknown> | null;
  trialReelGroupId: string | null;
  parentClipId?: string | null;
  variantLabel?: string | null;
  tags?: string[] | null;
  assignedChannelId: string | null;
  publishStatus: PublishStatus;
  scheduledFor: string | null;
  publishedAt: string | null;
  publishedMetrics: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClipMediaAssetRecord {
  id: string;
  clipId: string | null;
  assetRole: ClipAssetRole;
  title: string;
  filePath: string | null;
  sourceUrl: string | null;
  license: string | null;
  niche: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface VodSessionRecord {
  id: string;
  title: string;
  streamerName: string | null;
  streamerHandle: string | null;
  sourceUrl: string | null;
  gameCategory: string | null;
  durationSec: number;
  transcript: string | null;
  energySeries: unknown[] | null;
  moments: unknown[] | null;
  createdAt: string;
}

export interface LongFormBlueprintRecord {
  id: string;
  sourceClipId: string | null;
  sourceShortTitle: string;
  niche: string | null;
  longFormTitle: string;
  targetDurationMin: number;
  estLongFormRpmUsd: number;
  chapters: string[] | null;
  fullScript: string | null;
  shotList: unknown[] | null;
  voiceoverAssetId: string | null;
  sponsorSlotNote: string | null;
  linkedOfferId: string | null;
  linkedLpId: string | null;
  status: LongFormStatus;
  createdAt: string;
  updatedAt: string;
}
