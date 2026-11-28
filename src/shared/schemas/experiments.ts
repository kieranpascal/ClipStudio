import { z } from "zod";

export const experimentScopeSchema = z.enum([
  "video_hook_ab",
  "landing_page_bandit",
  "cloaked_link_bandit",
  "email_subject_ab",
  "cta_placement_ab",
]);

export const experimentStageSchema = z.enum([
  "hook",
  "trial_reel",
  "cta_placement",
  "landing_page",
  "cloaked_link",
  "email_subject",
]);

export const experimentStrategySchema = z.enum(["classic_ab", "thompson_bandit"]);

export const experimentStatusSchema = z.enum([
  "running",
  "paused",
  "completed",
  "winner_locked",
  "archived",
]);

export const experimentTargetEntityTypeSchema = z.enum([
  "clip",
  "landing_page",
  "cloaked_link",
  "email_step",
]);

export const createExperimentArmSchema = z.object({
  label: z.string().trim().min(1).max(140),
  payload: z.record(z.string(), z.unknown()).optional(),
  initialWeightPct: z.number().min(0).max(100).optional(),
  offerId: z.string().trim().min(1).max(120).optional(),
  destinationUrl: z.string().trim().min(1).max(500).optional(),
  headline: z.string().trim().min(1).max(180).optional(),
  subheadline: z.string().trim().max(360).optional(),
  ctaButtonText: z.string().trim().min(1).max(60).optional(),
  leadMagnetTitle: z.string().trim().min(1).max(180).optional(),
  subjectLine: z.string().trim().min(1).max(200).optional(),
  hookText: z.string().trim().min(1).max(300).optional(),
});

export const createExperimentSchema = z.object({
  name: z.string().trim().min(1).max(160),
  scope: experimentScopeSchema.optional(),
  stage: experimentStageSchema.optional(),
  strategy: experimentStrategySchema.optional(),
  mode: experimentStrategySchema.optional(),
  niche: z.string().trim().max(60).nullable().optional(),
  targetEntityType: experimentTargetEntityTypeSchema.nullable().optional(),
  targetEntityId: z.string().trim().min(1).max(120).nullable().optional(),
  linkedLinkId: z.string().trim().min(1).max(120).optional(),
  linkedLpId: z.string().trim().min(1).max(120).optional(),
  linkedClipId: z.string().trim().min(1).max(120).optional(),
  linkedEmailStepId: z.string().trim().min(1).max(120).optional(),
  minSampleSize: z.number().int().min(1).max(100_000).optional().default(30),
  minExplorationFloor: z.number().min(0).max(30).optional().default(5),
  arms: z.array(createExperimentArmSchema).min(2).max(5),
});

export const updateExperimentSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  status: experimentStatusSchema.optional(),
  strategy: experimentStrategySchema.optional(),
  mode: experimentStrategySchema.optional(),
  minSampleSize: z.number().int().min(1).max(100_000).optional(),
  minExplorationFloor: z.number().min(0).max(30).optional(),
  niche: z.string().trim().max(60).nullable().optional(),
  targetEntityType: experimentTargetEntityTypeSchema.nullable().optional(),
  targetEntityId: z.string().trim().min(1).max(120).nullable().optional(),
});

export const recordExperimentOutcomeSchema = z.object({
  armId: z.string().trim().min(1).max(120),
  exposures: z.number().int().min(0).max(1_000_000).optional().default(0),
  conversions: z.number().int().min(0).max(1_000_000).optional().default(0),
  revenueUsd: z.number().min(0).max(10_000_000).optional().default(0),
  retentionPct: z.number().min(0).max(100).optional(),
  logAttributionEvent: z.boolean().optional().default(false),
  eventType: z
    .enum([
      "link_click",
      "lp_view",
      "email_optin",
      "email_click",
      "conversion_initial",
      "conversion_renewal",
      "coupon_redeem",
      "bounty_payout",
      "video_stat_sync",
    ])
    .optional(),
  platform: z.string().trim().max(40).optional(),
  geoCountry: z.string().trim().min(2).max(2).optional(),
  deviceType: z.enum(["mobile", "desktop"]).optional(),
  clipId: z.string().trim().min(1).max(120).optional(),
  offerId: z.string().trim().min(1).max(120).optional(),
  linkId: z.string().trim().min(1).max(120).optional(),
  lpId: z.string().trim().min(1).max(120).optional(),
});

export const promoteExperimentWinnerV2Schema = z.object({
  armId: z.string().trim().min(1).max(120).optional(),
  ruleText: z.string().trim().min(4).max(400).optional(),
  rationale: z.string().trim().max(400).optional(),
  retireLosingPatterns: z.boolean().optional().default(false),
  platform: z.string().trim().max(60).optional(),
});

export const analyticsQuerySchema = z.object({
  mode: z.enum(["live", "forecast"]).optional().default("live"),
  days: z.coerce.number().int().min(7).max(180).optional().default(30),
  platform: z.string().trim().max(60).optional(),
});

export const promoteHeatmapSlotSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  hour: z.number().int().min(0).max(23),
  platform: z.string().trim().max(60).optional(),
  niche: z.string().trim().max(60).optional(),
  ruleText: z.string().trim().min(4).max(400).optional(),
  conversions: z.number().int().min(0).optional(),
  revenueUsd: z.number().min(0).optional(),
});
