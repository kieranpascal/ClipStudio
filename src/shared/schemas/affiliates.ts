import { z } from "zod";
import { deviceRoutingSchema, geoRoutingMapSchema, strictPublicUrlSchema } from "./revenue";

export const safeHttpUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .refine(
    (val) => {
      if (/[\s\r\n\0]|%0[da]|%00/i.test(val)) return false;
      if (!/^https?:\/\//i.test(val)) return false;
      try {
        const parsed = new URL(val);
        if (parsed.username || parsed.password) return false;
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "URL must be a valid http:// or https:// address without credentials or control characters" }
  );

export const offerTrackSchema = z.enum([
  "evergreen_recurring",
  "quick_trend",
  "clipping_bounty",
]);

export const payoutModelSchema = z.enum([
  "monthly_recurring",
  "yearly_recurring",
  "lifetime_revshare",
  "cpa_onetime",
  "cpm_bounty",
]);

export const offerStatusSchema = z.enum(["active", "testing", "paused", "expired"]);

export const commerceMetaSchema = z.object({
  productTagChecklist: z.object({
    ytShoppingTagged: z.boolean().default(false),
    tiktokShopTagged: z.boolean().default(false),
    pinnedCommentAdded: z.boolean().default(false),
  }),
  haloNotes: z.string().trim().max(500).optional(),
  monthlyChurnPct: z.number().min(0).max(100).optional(),
  clawbackWindowDays: z.number().int().min(0).max(365).optional(),
});

export const createAffiliateOfferSchema = z.object({
  partnerName: z.string().trim().min(1).max(120),
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  track: offerTrackSchema.default("evergreen_recurring"),
  payoutModel: payoutModelSchema.default("monthly_recurring"),
  offerHook: z.string().trim().min(1).max(280),
  destinationUrl: strictPublicUrlSchema,
  commissionPct: z.number().min(0).max(100).default(25),
  cookieDays: z.number().int().min(1).max(3650).default(30),
  estEpcUsd: z.number().min(0).max(1000).default(1.5),
  est12mLtvUsd: z.number().min(0).max(100000).default(0),
  estLifetimeLtvUsd: z.number().min(0).max(500000).default(0),
  trendDecayHours: z.number().int().min(1).max(720).nullable().optional(),
  couponCode: z.string().trim().max(64).nullable().optional(),
  amazonAsin: z.string().trim().max(32).nullable().optional(),
  tiktokShopSku: z.string().trim().max(64).nullable().optional(),
  commerceMeta: commerceMetaSchema.nullable().optional(),
  status: offerStatusSchema.optional().default("active"),
});

export const updateAffiliateOfferSchema = createAffiliateOfferSchema.partial();

export const clippingBountyStatusSchema = z.enum(["active", "paused", "paid_out", "expired"]);

export const createClippingBountySchema = z.object({
  brandName: z.string().trim().min(1).max(120),
  platform: z.string().trim().min(1).max(60).default("TikTok"),
  cpmRateUsd: z.number().min(0.05).max(500),
  totalBudgetUsd: z.number().min(1).max(10_000_000),
  maxPayoutPerClipUsd: z.number().min(1).max(1_000_000),
  requiredHashtagsOrLogo: z.string().trim().max(300).nullable().optional(),
  complianceRules: z.string().trim().max(1000).nullable().optional(),
  submittedClipUrls: z.array(safeHttpUrlSchema).max(200).optional().default([]),
  verifiedViews: z.number().int().min(0).max(1_000_000_000).optional().default(0),
  earnedUsd: z.number().min(0).max(10_000_000).optional().default(0),
  status: clippingBountyStatusSchema.optional().default("active"),
});

export const updateClippingBountySchema = createClippingBountySchema.partial();

export const recordBountyPayoutSchema = z.object({
  verifiedViews: z.number().int().min(0).max(1_000_000_000).optional(),
  amountUsd: z.number().min(0.01).max(1_000_000),
  clipUrl: safeHttpUrlSchema.optional(),
  notes: z.string().trim().max(300).optional(),
});

export const slugSchema = z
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

export const createCloakedLinkSchema = z.object({
  slug: slugSchema,
  label: z.string().trim().min(1).max(140),
  defaultOfferId: z.string().trim().min(1),
  defaultLpId: z.string().trim().min(1).nullable().optional(),
  experimentId: z.string().trim().min(1).nullable().optional(),
  subIdTemplate: z.string().trim().max(160).nullable().optional(),
  fallbackOfferId: z.string().trim().min(1).nullable().optional(),
  fallbackUrl: strictPublicUrlSchema.nullable().optional(),
  geoRouting: geoRoutingMapSchema.nullable().optional(),
  deviceRouting: deviceRoutingSchema.nullable().optional(),
  failoverActive: z.boolean().optional(),
  active: z.boolean().optional().default(true),
});

export const updateCloakedLinkSchema = createCloakedLinkSchema.partial();

export const couponAttributionSchema = z.object({
  offerId: z.string().trim().min(1),
  clipId: z.string().trim().min(1).nullable().optional(),
  couponCode: z.string().trim().min(1).max(64),
  amountUsd: z.number().min(0).max(1_000_000),
  platform: z.string().trim().max(60).optional().default("Direct"),
  externalTxId: z.string().trim().max(120).optional(),
  isRecurring: z.boolean().optional().default(false),
  notes: z.string().trim().max(300).optional(),
  subscriberId: z.string().trim().max(120).optional(),
  subscriberEmail: z.string().trim().email().optional(),
});

export const csvAttributionImportSchema = z.object({
  network: z.string().trim().min(1).max(60).default("partnerstack"),
  csvText: z.string().min(5).max(500_000),
  defaultOfferId: z.string().trim().min(1).optional(),
});

export const postbackPayloadSchema = z.object({
  eventType: z
    .enum(["conversion_initial", "conversion_renewal", "refund_clawback", "conversion_clawback"])
    .optional()
    .default("conversion_initial"),
  event_type: z
    .enum(["conversion_initial", "conversion_renewal", "refund_clawback", "conversion_clawback"])
    .optional(),
  amountUsd: z.number().min(0).max(1_000_000).optional(),
  amount_usd: z.number().min(0).max(1_000_000).optional(),
  amount: z.number().min(0).max(1_000_000).optional(),
  clickId: z.string().trim().max(160).optional(),
  click_id: z.string().trim().max(160).optional(),
  subid: z.string().trim().max(200).optional(),
  sub_id: z.string().trim().max(200).optional(),
  offerId: z.string().trim().max(120).optional(),
  offer_id: z.string().trim().max(120).optional(),
  clipId: z.string().trim().max(120).optional(),
  clip_id: z.string().trim().max(120).optional(),
  externalTxId: z.string().trim().max(160).optional(),
  transaction_id: z.string().trim().max(160).optional(),
  tx_id: z.string().trim().max(160).optional(),
  platform: z.string().trim().max(60).optional(),
  subscriberId: z.string().trim().max(120).optional(),
  subscriber_id: z.string().trim().max(120).optional(),
  subscriberEmail: z.string().trim().email().optional(),
  subscriber_email: z.string().trim().email().optional(),
});

export const testPostbackSchema = z.object({
  network: z.string().trim().min(1).max(60).default("partnerstack"),
  eventType: z
    .enum(["conversion_initial", "conversion_renewal", "refund_clawback"])
    .default("conversion_initial"),
  amountUsd: z.number().min(0.01).max(100_000).default(29),
  clickId: z.string().trim().max(160).optional(),
  subid: z.string().trim().max(200).optional(),
  offerId: z.string().trim().max(120).optional(),
  clipId: z.string().trim().max(120).optional(),
  externalTxId: z.string().trim().max(160).optional(),
  subscriberId: z.string().trim().max(120).optional(),
  subscriberEmail: z.string().trim().email().optional(),
});
