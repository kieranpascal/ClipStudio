import { z } from "zod";
import { strictPublicUrlSchema } from "./revenue";

export const rivalXrayRequestSchema = z.object({
  signalId: z.string().trim().min(1).max(120).optional(),
  competitorHandle: z.string().trim().min(1).max(120),
  platform: z.string().trim().min(1).max(60).default("YouTube Shorts"),
  sourceUrl: strictPublicUrlSchema.optional().or(z.literal("")),
  transcriptOrNotes: z.string().trim().min(3).max(4000),
});

export const crossNicheTransferSchema = z.object({
  sourceSignalId: z.string().trim().min(1).max(120).optional(),
  sourceRuleId: z.string().trim().min(1).max(120).optional(),
  sourceBlueprintText: z.string().trim().min(3).max(2000).optional(),
  sourceNiche: z.string().trim().min(1).max(60).default("finance"),
  targetNiche: z.string().trim().min(1).max(60).default("tech-ai"),
  targetPlatform: z.string().trim().min(1).max(60).default("YouTube Shorts"),
  saveToPlaybook: z.boolean().optional().default(false),
  createClip: z.boolean().optional().default(false),
});

export const syncCausalCreditSchema = z.object({
  ruleIds: z.array(z.string().trim().min(1).max(120)).max(50).optional(),
});

export const redTeamPreMortemSchema = z
  .object({
    missionId: z.string().trim().min(1).max(120).optional(),
    clipId: z.string().trim().min(1).max(120).optional(),
    draftBrief: z.string().trim().min(3).max(2500).optional(),
    niche: z.string().trim().min(1).max(60).optional(),
    platform: z.string().trim().min(1).max(60).optional(),
  })
  .refine((v) => Boolean(v.missionId || v.clipId || v.draftBrief), {
    message: "Provide missionId, clipId, or draftBrief for Red-Team Pre-Mortem",
  });

export const playbookPackIdSchema = z.enum([
  "recurring_saas_affiliate",
  "clipping_bounties",
  "ugc_brand_deals",
]);

export const installPlaybookPackSchema = z.object({
  packId: playbookPackIdSchema,
});

export const psychoacousticScanRequestSchema = z.object({
  assetId: z.string().trim().min(1).max(120).optional(),
});

export const motionCardTemplateSchema = z.enum([
  "payout_receipt",
  "stat_counter",
  "imessage_bubble",
  "vs_comparison",
  "dashboard_kpi_pop",
  "comment_reply_card",
]);

export const generateMotionCardSchema = z.object({
  template: motionCardTemplateSchema.default("payout_receipt"),
  headline: z.string().trim().min(1).max(80),
  metricValue: z.string().trim().min(1).max(40).default("+$1,420.00"),
  subtitle: z.string().trim().min(1).max(140).default("Verified Recurring Payout"),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  clipId: z.string().trim().min(1).max(120).optional(),
  durationSec: z.number().min(2).max(8).optional().default(4),
});

export const matchBeatsRequestSchema = z.object({
  clipId: z.string().trim().min(1).max(120),
  scriptOverride: z.string().trim().max(4000).optional(),
  injectIntoClip: z.boolean().optional().default(false),
});
