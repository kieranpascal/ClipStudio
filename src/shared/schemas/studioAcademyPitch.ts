import { z } from "zod";

export const autoJumpCutRequestSchema = z.object({
  assetId: z.string().trim().min(1).max(120).optional(),
  minSilenceSec: z.number().min(0.2).max(2.0).optional().default(0.4),
  breathPadSec: z.number().min(0.04).max(0.4).optional().default(0.18),
  alternatingPunchZoom: z.boolean().optional().default(true),
});

export const extractFilmstripRequestSchema = z.object({
  assetId: z.string().trim().min(1).max(120).optional(),
});

export const enhanceScrollStopRequestSchema = z.object({
  assetId: z.string().trim().min(1).max(120).optional(),
  bannerText: z.string().trim().min(1).max(80).optional(),
  contrastBoost: z.number().min(1.0).max(1.6).optional().default(1.18),
});

export const midClipCtaStyleSchema = z.enum([
  "lower_third_pill",
  "comment_keyword_callout",
  "native_product_tag",
]);

export const midClipCtaPlacementSchema = z.object({
  timestampPct: z.number().min(10).max(95).default(62),
  style: midClipCtaStyleSchema.default("comment_keyword_callout"),
  spokenBridgeCue: z.string().trim().min(2).max(200),
  linkedSlugOrKeyword: z.string().trim().min(1).max(100),
});

export const ugcSlotItemSchema = z.object({
  id: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(80),
  text: z.string().trim().min(2).max(500),
  angle: z.string().trim().max(80).optional(),
});

export const ugcClientStatusSchema = z.enum([
  "pending_review",
  "approved",
  "revision_requested",
  "expired",
]);

export const createUgcCreativePackSchema = z.object({
  clipId: z.string().trim().min(1).max(120).optional(),
  brandName: z.string().trim().min(1).max(120),
  targetPlatform: z.string().trim().min(1).max(60).default("TikTok"),
  usageRightsDays: z.union([z.literal(30), z.literal(90), z.literal(365), z.literal(0)]).default(90),
  whitelistingFeeUsd: z.number().min(0).max(50000).default(350),
  buyoutTotalUsd: z.number().min(50).max(250000).default(1500),
  hooks: z.array(ugcSlotItemSchema).min(1).max(5).optional(),
  bodies: z.array(ugcSlotItemSchema).min(1).max(4).optional(),
  ctas: z.array(ugcSlotItemSchema).min(1).max(4).optional(),
});

export const updateUgcCreativePackSchema = z.object({
  brandName: z.string().trim().min(1).max(120).optional(),
  targetPlatform: z.string().trim().min(1).max(60).optional(),
  usageRightsDays: z.union([z.literal(30), z.literal(90), z.literal(365), z.literal(0)]).optional(),
  whitelistingFeeUsd: z.number().min(0).max(50000).optional(),
  buyoutTotalUsd: z.number().min(50).max(250000).optional(),
  clientStatus: ugcClientStatusSchema.optional(),
  hooks: z.array(ugcSlotItemSchema).min(1).max(5).optional(),
  bodies: z.array(ugcSlotItemSchema).min(1).max(4).optional(),
  ctas: z.array(ugcSlotItemSchema).min(1).max(4).optional(),
});

export const toggleAcademyStepSchema = z.object({
  stepIndex: z.number().int().min(0).max(20),
  completed: z.boolean(),
});

export const updatePitchSlideSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  subtitle: z.string().trim().min(2).max(240).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  bodyMarkdown: z.string().trim().min(2).max(4000).optional(),
  visualKey: z.string().trim().min(1).max(80).optional(),
  sortOrder: z.number().int().min(0).max(100).optional(),
  enabled: z.boolean().optional(),
});
