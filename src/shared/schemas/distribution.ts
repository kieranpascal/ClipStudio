import { z } from "zod";

export const distributionPlatformSchema = z.enum([
  "YouTube Shorts",
  "TikTok",
  "Instagram Reels",
  "Instagram Carousels",
  "X/Twitter",
  "LinkedIn",
  "Threads",
  "Facebook Reels",
  "Snapchat Spotlight",
  "Pinterest Idea Pins",
  "Rumble",
  "Bluesky",
]);

export const scheduleClipSchema = z.object({
  clipId: z.string().trim().min(1).max(120),
  scheduledFor: z.string().trim().min(1).max(60),
  targetPlatform: distributionPlatformSchema.optional().default("YouTube Shorts"),
  assignedChannelId: z.string().trim().max(120).optional(),
});

export const reorderQueueSchema = z.object({
  orderedClipIds: z.array(z.string().trim().min(1).max(120)).min(1).max(200),
});

export const triggerPublishSchema = z.object({
  targetPlatform: distributionPlatformSchema.optional().default("YouTube Shorts"),
  live: z.boolean().optional().default(true),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});

export const upsertSyndicationRuleSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  name: z.string().trim().min(1).max(140),
  enabled: z.boolean().optional().default(true),
  flipDirection: z.boolean().optional().default(true),
  sourcePlatform: z
    .enum(["Instagram Reels", "YouTube Shorts", "TikTok"])
    .optional()
    .default("Instagram Reels"),
  trialReelGraduateMinHoldPct: z.number().min(20).max(95).optional().default(62),
  triggerNiche: z.string().trim().min(1).max(60).optional().default("all"),
  minQaStatus: z.enum(["pending", "approved"]).optional().default("approved"),
  stripWatermark: z.boolean().optional().default(true),
  targetPlatforms: z.array(distributionPlatformSchema).min(1).max(12),
  retryOnApiFail: z.boolean().optional().default(true),
});

export const graduateTrialReelSchema = z.object({
  clipId: z.string().trim().min(1).max(120),
  ruleId: z.string().trim().min(1).max(120),
  dryRun: z.boolean().optional().default(true),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});

export const expand12PlatformsSchema = z.object({
  clipId: z.string().trim().min(1).max(120).optional(),
  title: z.string().trim().min(1).max(220).optional(),
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  ctaSlug: z.string().trim().max(120).optional(),
  ctaType: z.enum(["go", "lp"]).optional().default("go"),
  jurisdiction: z.enum(["UK", "US", "EU"]).optional().default("UK"),
});

export const createChannelFleetSchema = z.object({
  name: z.string().trim().min(1).max(120),
  handle: z.string().trim().min(1).max(80),
  platform: distributionPlatformSchema.default("YouTube Shorts"),
  locale: z
    .enum(["en", "es", "pt", "fr", "de", "ja", "ko", "hi", "ar", "id", "tr", "it"])
    .default("en"),
  niche: z
    .enum(["gaming", "podcasts", "tech-ai", "finance", "sports-irl", "faceless-doc"])
    .default("tech-ai"),
  stage: z.enum(["warmup", "scaling", "monetized"]).optional().default("warmup"),
  dailyPostCap: z.number().int().min(1).max(24).optional().default(3),
  staggerJitterMin: z.number().int().min(0).max(180).optional().default(15),
  assumedRpmUsd: z.number().min(0.05).max(50).optional().default(0.85),
});

export const updateChannelFleetSchema = createChannelFleetSchema.partial().extend({
  active: z.boolean().optional(),
});
