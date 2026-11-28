import { z } from "zod";
import { safeHttpUrlSchema, slugSchema } from "./affiliates";

export const postOptInSlotSchema = z.object({
  enabled: z.boolean().default(false),
  provider: z.enum(["beehiiv", "sparkloop", "upsell"]).default("beehiiv"),
  headline: z.string().trim().min(1).max(160),
  description: z.string().trim().max(320).default(""),
  ctaLabel: z.string().trim().min(1).max(60).default("Claim Partner Bonus"),
  targetUrl: safeHttpUrlSchema,
  estCpaUsd: z.number().min(0).max(500).default(2.5),
  badgeText: z.string().trim().max(40).optional(),
});

export const createLandingPageSchema = z.object({
  slug: slugSchema,
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  headline: z.string().trim().min(1).max(180),
  subheadline: z.string().trim().max(360).nullable().optional(),
  leadMagnetTitle: z.string().trim().min(1).max(180),
  leadMagnetUrl: z
    .union([
      safeHttpUrlSchema,
      z.string().trim().regex(/^\/lm\/[a-z0-9_-]+$/i, "Must be http(s) URL or /lm/:slug"),
    ])
    .nullable()
    .optional(),
  ctaButtonText: z.string().trim().min(1).max(60).default("Send Me The Kit"),
  linkedOfferId: z.string().trim().min(1).nullable().optional(),
  linkedSequenceId: z.string().trim().min(1).nullable().optional(),
  postOptinSlot: postOptInSlotSchema.nullable().optional(),
  experimentId: z.string().trim().min(1).nullable().optional(),
  disclosureText: z
    .string()
    .trim()
    .max(400)
    .nullable()
    .optional()
    .default("Affiliate Disclosure (#ad): We may earn a commission from partner links on this page."),
  active: z.boolean().optional().default(true),
});

export const updateLandingPageSchema = createLandingPageSchema.partial();

export const publicOptInSchema = z.object({
  slug: slugSchema.optional(),
  email: z.string().trim().email().max(240),
  firstName: z.string().trim().max(80).optional(),
  sourceClipId: z.string().trim().max(120).optional(),
  sourceLinkId: z.string().trim().max(120).optional(),
  experimentId: z.string().trim().max(120).optional(),
  armId: z.string().trim().max(120).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
});

export const createEmailSequenceSchema = z.object({
  name: z.string().trim().min(1).max(140),
  niche: z.string().trim().max(60).nullable().optional(),
  triggerLpId: z.string().trim().min(1).nullable().optional(),
  linkedOfferId: z.string().trim().min(1).nullable().optional(),
  active: z.boolean().optional().default(true),
});

export const updateEmailSequenceSchema = createEmailSequenceSchema.partial();

export const upsertEmailStepSchema = z.object({
  stepOrder: z.number().int().min(0).max(50).optional(),
  delayDays: z.number().min(0).max(365).optional(),
  delayHours: z.number().int().min(0).max(8760).optional(),
  subjectA: z.string().trim().min(1).max(200),
  subjectB: z.string().trim().max(200).nullable().optional(),
  bodyMarkdown: z.string().trim().min(1).max(20_000),
  ctaLinkId: z.string().trim().max(120).nullable().optional(),
  ctaLinkSlug: z.string().trim().max(80).nullable().optional(),
  experimentId: z.string().trim().max(120).nullable().optional(),
  active: z.boolean().optional().default(true),
});

export const updateEmailSettingsSchema = z.object({
  liveEmailSendingEnabled: z.boolean().default(false),
  provider: z.enum(["sandbox", "smtp", "resend", "brevo"]).default("sandbox"),
  fromName: z.string().trim().min(1).max(100).default("ClipStudio Creator Desk"),
  fromEmail: z.string().trim().email().max(200).default("studio@clipstudio.local"),
  replyTo: z.string().trim().email().max(200).nullable().optional(),
  smtpHost: z.string().trim().max(200).optional().default(""),
  smtpPort: z.number().int().min(1).max(65535).optional().default(587),
  smtpSecure: z.boolean().optional().default(false),
  smtpUser: z.string().trim().max(200).optional().default(""),
});

export const sendTestDripSchema = z.object({
  sequenceId: z.string().trim().min(1),
  stepId: z.string().trim().min(1).optional(),
  recipientEmail: z.string().trim().email().max(240).default("preview@clipstudio.local"),
  firstName: z.string().trim().max(80).optional().default("Creator"),
});

export const sponsorDealStatusSchema = z.enum([
  "prospect",
  "negotiating",
  "active",
  "completed",
  "paused",
]);

export const createSponsorDealSchema = z.object({
  brand: z.string().trim().min(1).max(140),
  niche: z.string().trim().max(60).nullable().optional(),
  dealModel: z
    .enum(["flat_fee", "cpm", "dynamic_yt_segment", "hybrid_retainer"])
    .default("flat_fee"),
  spendUsd: z.number().min(0).max(10_000_000).default(0),
  estMonthlyUsd: z.number().min(0).max(10_000_000).default(1500),
  avg30dRoiPct: z.number().min(-100).max(10000).default(120),
  ctaHook: z.string().trim().max(280).nullable().optional(),
  status: sponsorDealStatusSchema.optional().default("prospect"),
  deliverables: z.array(z.string().trim().min(1).max(160)).max(20).optional().default([]),
  invoiceStatus: z.enum(["draft", "sent", "paid", "overdue"]).optional().default("draft"),
  burnRateCtrPer100Usd: z.number().min(0).max(100).optional(),
  linkedClipIds: z.array(z.string().trim().min(1)).max(50).optional().default([]),
  notes: z.string().trim().max(600).optional(),
});

export const updateSponsorDealSchema = createSponsorDealSchema.partial();

export const updateMediaKitConfigSchema = z.object({
  creatorName: z.string().trim().min(1).max(120),
  handle: z.string().trim().min(1).max(80),
  tagline: z.string().trim().min(1).max(240),
  niche: z.string().trim().min(1).max(80),
  contactEmail: z.string().trim().email().max(200),
  basePostRateUsd: z.number().min(50).max(500_000),
  usageRightsPct: z.number().min(0).max(75),
  exclusivityPct: z.number().min(0).max(200),
  bundlePostsCount: z.number().int().min(2).max(20).default(5),
  bundleDiscountPct: z.number().min(0).max(50).default(15),
  featuredNiches: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
});
