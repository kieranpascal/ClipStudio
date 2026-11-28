import { z } from "zod";

export const layoutTemplateSchema = z.enum([
  "split-stack",
  "fullscreen-pip",
  "blurred-backdrop",
  "reaction-focus",
  "dual-cam",
  "hud-zoom",
]);

export const captionStyleSchema = z.enum([
  "kinetic-highlight",
  "bold-clean",
  "minimal-lower",
  "broadcast-lower",
  "arcade-pop",
  "comic-impact",
]);

export const captionFontSchema = z.enum(["jakarta", "oswald", "playfair", "mono"]);

export const hookBannerPositionSchema = z.enum(["top", "upper-third", "center", "lower"]);

export const supportedLocaleSchema = z.enum([
  "en",
  "es",
  "pt",
  "fr",
  "de",
  "ja",
  "ko",
  "hi",
  "ar",
  "id",
  "tr",
  "it",
]);

export const cropRectSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().min(0.05).max(1),
  h: z.number().min(0.05).max(1),
});

export const captionSegmentSchema = z.object({
  id: z.string().min(1).max(80),
  startSec: z.number().min(0).max(7200),
  endSec: z.number().min(0.1).max(7200),
  text: z.string().min(1).max(400),
  emphasisWord: z.string().max(80).optional(),
});

export const sfxCueSchema = z.object({
  id: z.string().min(1).max(80),
  timeSec: z.number().min(0).max(7200),
  kind: z.enum(["riser", "bass-drop", "whoosh", "camera-click", "glitch-cut"]),
  gainDb: z.number().min(-40).max(12),
});

export const brollCueSchema = z.object({
  id: z.string().min(1).max(80),
  timeSec: z.number().min(0).max(7200),
  durationSec: z.number().min(0.3).max(60),
  effect: z.enum(["zoom-punch", "slow-mo", "freeze-flash", "meme-cutaway", "hud-callout"]),
  label: z.string().min(1).max(160),
  promptNote: z.string().max(400).default(""),
  assetUrl: z.string().max(600).optional(),
  license: z.string().max(120).optional(),
  sourceName: z.string().max(120).optional(),
});

export const createClipSchema = z.object({
  title: z.string().trim().min(1).max(200),
  contentFormat: z.enum(["short_video", "carousel_4x5", "long_form"]).optional().default("short_video"),
  sourcePlatform: z.string().trim().min(1).max(60).optional().default("YouTube Shorts"),
  sourceUrl: z.string().trim().max(600).optional(),
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  gameCategory: z.string().trim().max(120).optional(),
  streamerName: z.string().trim().max(120).optional(),
  streamerHandle: z.string().trim().max(120).optional(),
  durationSec: z.number().min(5).max(3600).optional().default(36),
  transcript: z.string().max(20000).optional(),
  hookBannerText: z.string().trim().max(120).optional(),
  template: layoutTemplateSchema.optional(),
});

export const updateClipSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  sourcePlatform: z.string().trim().min(1).max(60).optional(),
  niche: z.string().trim().min(1).max(60).optional(),
  durationSec: z.number().min(5).max(3600).optional(),
  transcript: z.string().max(20000).optional(),
  qaStatus: z.enum(["pending", "approved", "review", "rejected"]).optional(),
  publishStatus: z.enum(["draft", "ready", "scheduled", "published"]).optional(),
  activeLocale: supportedLocaleSchema.optional(),
  layout: z.record(z.string(), z.unknown()).optional(),
  captions: z.array(captionSegmentSchema).optional(),
  sfxCues: z.array(sfxCueSchema).optional(),
  brollCues: z.array(brollCueSchema).optional(),
  carouselSlides: z.array(z.record(z.string(), z.unknown())).optional(),
  reviewNotes: z.array(z.record(z.string(), z.unknown())).optional(),
  seo: z.record(z.string(), z.unknown()).optional(),
});

export const batchTemplateSchema = z.object({
  clipIds: z.array(z.string().min(1)).min(1).max(50),
  template: layoutTemplateSchema,
  captionStyle: captionStyleSchema,
  captionFont: captionFontSchema.optional().default("jakarta"),
  captionHighlightColor: z.string().min(4).max(24).optional().default("#E1392B"),
  captionAutoEmoji: z.boolean().optional().default(false),
  hookBannerPosition: hookBannerPositionSchema.optional().default("top"),
  watermarkHandle: z.string().max(80).optional(),
});

export const localizeClipSchema = z.object({
  locale: supportedLocaleSchema,
});

export const complianceCheckSchema = z.object({
  targetPlatform: z.string().trim().min(1).max(60).optional(),
  durationTargetMode: z
    .enum(["shorts_rapid_25_58", "tiktok_rewards_65_90"])
    .optional(),
  audioRoyaltyFreeVerified: z.boolean().optional(),
});

export const applyDisclosureSchema = z.object({
  jurisdiction: z.enum(["UK", "US", "EU"]).optional().default("UK"),
  disclosureText: z.string().trim().min(2).max(160).optional(),
});

export const voiceoverMasterSchema = z.object({
  voiceName: z.enum(["Puck", "Charon", "Kore", "Fenrir", "Zephyr"]).optional().default("Kore"),
  style: z.string().trim().max(200).optional().default("Crisp broadcast narrator"),
  script: z.string().trim().min(1).max(6000).optional(),
  presetId: z.enum(["youtube_tiktok", "shorts_punch", "podcast_longform"]).optional().default("youtube_tiktok"),
  duckOriginalDb: z.number().min(-30).max(0).optional().default(-12),
  highPassHz: z.number().min(40).max(200).optional().default(80),
  voicePresenceEq: z.boolean().optional().default(true),
  paceMultiplier: z.number().min(0.75).max(1.35).optional().default(1.0),
});

export const renderVideoRequestSchema = z.object({
  aspectRatio: z.enum(["9:16", "16:9"]).optional().default("9:16"),
  renderProfileId: z
    .enum(["shorts_rapid_9x16", "tiktok_rewards_9x16", "longform_16x9", "fast_draft_proxy"])
    .optional(),
  platformUniquenessProfile: z
    .enum(["tiktok_native", "reels_native", "shorts_native", "fb_native"])
    .optional(),
  durationSec: z.number().min(3).max(1800).optional(),
  engineId: z.string().trim().min(1).max(60).optional().default("ffmpeg-local"),
  autoShiftCollisionMargin: z.boolean().optional().default(true),
  includeDisclosureOverlay: z.boolean().optional(),
  sourceVideoPath: z.string().trim().max(500).optional(),
  includeVoiceover: z.boolean().optional().default(true),
});

export const subtitleGuardSchema = z.object({
  hasBakedSourceCaptions: z.boolean().optional(),
  autoShiftCollisionMargin: z.boolean().optional().default(true),
});

export const reviewNoteCreateSchema = z.object({
  timeSec: z.number().min(0).max(7200),
  author: z.string().trim().min(1).max(60).optional().default("Producer"),
  text: z.string().trim().min(1).max(600),
});

export const slangDictionaryPutSchema = z.object({
  entries: z.array(
    z.object({
      wrong: z.string().trim().min(1).max(100),
      right: z.string().trim().min(1).max(100),
    })
  ).max(200),
});

export const brandPresetCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  template: layoutTemplateSchema,
  captionStyle: captionStyleSchema,
  captionFont: captionFontSchema.optional().default("jakarta"),
  hookBannerPosition: hookBannerPositionSchema.optional().default("top"),
  watermarkHandle: z.string().trim().max(80).optional().default("@clipstudio.gg"),
  watermarkOpacity: z.number().min(0).max(1).optional().default(0.65),
  endCardCta: z.string().trim().max(120).optional().default("Follow for daily drops"),
  targetLufs: z.number().min(-24).max(-8).optional().default(-14),
});

export const carouselGenerateSchema = z.object({
  topic: z.string().trim().min(2).max(240),
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  preset: z.enum(["tweet", "imessage", "notebook", "data_card", "checklist"]).optional().default("data_card"),
  slideCount: z.number().int().min(5).max(10).optional().default(6),
  ctaText: z.string().trim().min(2).max(200).optional().default("Save this post & check the link in bio (#ad)"),
  handle: z.string().trim().max(60).optional().default("@clipstudio"),
});

export const carouselUpdateSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  preset: z.enum(["tweet", "imessage", "notebook", "data_card", "checklist"]).optional(),
  slides: z.array(
    z.object({
      id: z.string().min(1),
      index: z.number().int().min(1).max(15),
      eyebrow: z.string().max(80).optional(),
      headline: z.string().min(1).max(180),
      body: z.string().min(1).max(500),
      footerNote: z.string().max(120).optional(),
      accentColor: z.string().max(24).optional(),
      isCtaSlide: z.boolean().optional(),
    })
  ).min(5).max(10),
});

export const carouselExportSchema = z.object({
  preset: z.enum(["tweet", "imessage", "notebook", "data_card", "checklist"]).optional().default("data_card"),
  exportSlideshowMp4: z.boolean().optional().default(false),
  secondsPerSlide: z.number().min(1.5).max(8).optional().default(2.5),
});

export const vodSessionCreateSchema = z.object({
  title: z.string().trim().min(2).max(200),
  streamerName: z.string().trim().max(120).optional().default("Creator"),
  streamerHandle: z.string().trim().max(120).optional().default("@creator"),
  sourceUrl: z.string().trim().max(600).optional(),
  gameCategory: z.string().trim().max(120).optional().default("Tech & Gaming"),
  durationSec: z.number().min(30).max(43200).optional().default(3600),
  transcript: z.string().trim().min(10).max(50000),
});

export const vodPromptSearchSchema = z.object({
  query: z.string().trim().min(2).max(300),
  padContextArc: z.boolean().optional().default(true),
});

export const vodPromoteMomentSchema = z.object({
  title: z.string().trim().min(1).max(200),
  startSec: z.number().min(0),
  endSec: z.number().min(1),
  hookBanner: z.string().trim().max(120).optional(),
  transcriptExcerpt: z.string().trim().max(5000).optional(),
  niche: z.string().trim().max(60).optional().default("gaming"),
});

export const vodMontageSchema = z.object({
  clipIds: z.array(z.string().min(1)).min(2).max(12),
  title: z.string().trim().max(160).optional(),
  queueRender: z.boolean().optional().default(false),
});

export const facelessCreateSchema = z.object({
  topic: z.string().trim().min(2).max(240),
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  facelessStyle: z.enum(["authority-tech", "reddit-debate", "mystery-doc", "split-loop"]).optional().default("authority-tech"),
  sourceText: z.string().trim().max(8000).optional().default(""),
});

export const longFormGraduateSchema = z.object({
  clipId: z.string().trim().min(1),
  targetDurationMin: z.number().int().min(10).max(45).optional().default(12),
  linkedOfferId: z.string().trim().min(1).optional(),
  linkedLpId: z.string().trim().min(1).optional(),
});

export const longFormUpdateSchema = z.object({
  longFormTitle: z.string().trim().min(1).max(240).optional(),
  status: z.enum(["queued", "scripting", "in-production", "published"]).optional(),
  targetDurationMin: z.number().int().min(8).max(60).optional(),
  estLongFormRpmUsd: z.number().min(0).max(250).optional(),
  chapters: z.array(z.string().min(1)).optional(),
  fullScript: z.string().max(40000).optional(),
  sponsorSlotNote: z.string().max(2000).optional(),
  linkedOfferId: z.string().nullable().optional(),
  linkedLpId: z.string().nullable().optional(),
});
