import { z } from "zod";

const revenueSlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .transform((v) =>
    v
      .replace(/^\/+|\/+$/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
  )
  .refine((v) => v.length >= 1, { message: "Slug must contain alphanumeric characters" });

function isStrictPublicUrlClient(val: string): boolean {
  if (/[\s\r\n\0]|%0[da]|%00/i.test(val)) return false;
  if (!/^https?:\/\//i.test(val)) return false;
  let parsed: URL;
  try {
    parsed = new URL(val);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa")
  ) {
    return false;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) {
    return false;
  }
  return host.includes(".");
}

export const strictPublicUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .refine(isStrictPublicUrlClient, {
    message:
      "URL must be a public http:// or https:// domain (no localhost, credentials, or IP literals)",
  });

export const geoRoutingMapSchema = z.record(
  z.string().trim().regex(/^[A-Za-z]{2}$/, "Use 2-letter ISO country code (e.g. US, GB, DE)"),
  strictPublicUrlSchema
);

export const deviceRoutingSchema = z.object({
  mobile: strictPublicUrlSchema.optional(),
  desktop: strictPublicUrlSchema.optional(),
});

export const evMatrixQuerySchema = z.object({
  niche: z.string().trim().max(60).optional(),
  track: z
    .enum(["all", "evergreen_recurring", "quick_trend", "clipping_bounty"])
    .optional()
    .default("all"),
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
});

export const evExecuteSchema = z.object({
  playId: z.string().trim().min(1).max(160).optional(),
  signalId: z.string().trim().min(1).max(120).optional(),
  offerId: z.string().trim().min(1).max(120),
  bountyId: z.string().trim().min(1).max(120).nullable().optional(),
  buildFunnelStack: z.boolean().optional().default(true),
  startMission: z.boolean().optional().default(false),
});

export const revenueWizardIdSchema = z.enum([
  "affiliate_sprint",
  "bounty_hunter",
  "comment_to_dm",
  "resurrection_geoclone",
  "brand_ugc_pack",
]);

export const runWizardSchema = z.object({
  wizardId: revenueWizardIdSchema,
  mode: z.enum(["guided_preview", "auto_execute"]).default("auto_execute"),
  offerId: z.string().trim().min(1).max(120).optional(),
  bountyId: z.string().trim().min(1).max(120).optional(),
  clipId: z.string().trim().min(1).max(120).optional(),
  keyword: z.string().trim().min(1).max(40).optional(),
  niche: z.string().trim().min(1).max(60).optional(),
  targetLanguages: z.array(z.enum(["de", "fr", "es", "ja", "pt"])).max(5).optional(),
  brandName: z.string().trim().min(1).max(120).optional(),
  productName: z.string().trim().min(1).max(160).optional(),
  baseRateUsd: z.number().min(50).max(100_000).optional(),
});

export const updateDaemonConfigSchema = z.object({
  enabled: z.boolean().optional(),
  cadence: z.enum(["hourly", "every_6h", "daily"]).optional(),
  maxDailyRuns: z.number().int().min(1).max(24).optional(),
  dailyCloudSpendCapUsd: z.number().min(0).max(500).optional(),
  autonomyLevel: z.enum(["draft_and_ask", "auto_safe_stages"]).optional(),
  targetNiches: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
  minEvThresholdUsd: z.number().min(0).max(100_000).optional(),
});

export const runDaemonNowSchema = z.object({
  forceThresholdOverride: z.boolean().optional().default(false),
  niche: z.string().trim().min(1).max(60).optional(),
  runPreMortem: z.boolean().optional().default(false),
});

export const createDmTriggerSchema = z.object({
  keyword: z.string().trim().min(1).max(40),
  matchMode: z.enum(["contains", "exact"]).default("contains"),
  clipId: z.string().trim().min(1).max(120).nullable().optional(),
  linkedLandingPageId: z.string().trim().min(1).max(120).nullable().optional(),
  linkedOfferId: z.string().trim().min(1).max(120).nullable().optional(),
  dmOpeningMessage: z.string().trim().min(1).max(600),
  dmFollowupMessage: z.string().trim().max(600).nullable().optional(),
  active: z.boolean().optional().default(true),
});

export const updateDmTriggerSchema = createDmTriggerSchema.partial();

export const simulateDmCommentSchema = z.object({
  commentText: z.string().trim().min(1).max(600),
  authorHandle: z.string().trim().min(1).max(80).optional().default("@creator_fan"),
  platform: z.string().trim().min(1).max(60).optional().default("Instagram Reels"),
  clipId: z.string().trim().min(1).max(120).nullable().optional(),
  geoCountry: z.string().trim().max(4).optional(),
  deviceType: z.enum(["mobile", "desktop"]).optional(),
});

export const generateLeadMagnetSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  format: z.enum(["cheat_sheet", "checklist", "blueprint_7d"]).default("cheat_sheet"),
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  linkedOfferId: z.string().trim().min(1).max(120).nullable().optional(),
  linkedClipId: z.string().trim().min(1).max(120).nullable().optional(),
  attachToLandingPageId: z.string().trim().min(1).max(120).nullable().optional(),
  slug: revenueSlugSchema.optional(),
  ctaUrl: strictPublicUrlSchema.nullable().optional(),
  headlineVariantB: z.string().trim().max(180).nullable().optional(),
  ctaVariantB: z.string().trim().max(180).nullable().optional(),
});

export const runWatchdogSchema = z.object({
  autoFailover: z.boolean().optional().default(true),
});

export const personaPanelRequestSchema = z.object({
  autoFix: z.boolean().optional().default(false),
});

export const healObjectionsSchema = z.object({
  landingPageId: z.string().trim().min(1).max(120).optional(),
  sequenceId: z.string().trim().min(1).max(120).optional(),
  customComments: z.array(z.string().trim().min(1).max(400)).max(20).optional(),
  niche: z.string().trim().min(1).max(60).optional(),
});

export const executeResurrectionSchema = z.object({
  clipId: z.string().trim().min(1).max(120),
  mode: z.enum(["trial_reel_relaunch", "geo_language_clone"]),
  locales: z.array(z.enum(["de", "fr", "es", "ja", "pt"])).min(1).max(5).optional(),
});
