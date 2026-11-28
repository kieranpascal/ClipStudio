import { z } from "zod";

export const createDmTriggerVariantSchema = z.object({
  label: z.string().trim().min(1).max(80),
  dmMessageBody: z.string().trim().min(2).max(600),
  ctaPath: z.string().trim().max(500).nullable().optional(),
  active: z.boolean().optional().default(true),
});

export const updateDmTriggerVariantSchema = createDmTriggerVariantSchema.partial();

export const recordDmVariantConversionSchema = z.object({
  revenueUsd: z.number().min(0).max(100_000).optional().default(0),
  platform: z.string().trim().max(60).optional(),
  geoCountry: z.string().trim().max(4).optional(),
  deviceType: z.enum(["mobile", "desktop"]).optional(),
});

export const updateLeadMagnetSplitTestSchema = z.object({
  headlineVariantB: z.string().trim().min(2).max(180).nullable().optional(),
  ctaVariantB: z.string().trim().min(2).max(180).nullable().optional(),
  experimentId: z.string().trim().min(1).max(120).nullable().optional(),
});

export const probeWatchdogSchema = z.object({
  entityType: z
    .enum(["cloaked_link", "affiliate_offer", "clipping_bounty", "ugc_pack"])
    .optional(),
  entityId: z.string().trim().min(1).max(120).optional(),
  customTargetUrl: z.string().trim().min(1).max(2000).optional(),
  dryRun: z.boolean().optional().default(false),
  simulateStatus: z.number().int().min(100).max(599).optional(),
});

export const autoHealWatchdogSchema = z.object({
  entityType: z.enum(["cloaked_link", "clipping_bounty", "affiliate_offer"]).optional(),
  confirmOwnerAction: z.boolean().optional().default(true),
  autonomous: z.boolean().optional().default(false),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});

export const triggerOfferLadderUpsellSchema = z.object({
  subscriberId: z.string().trim().min(1).max(120).optional(),
  subscriberEmail: z.string().trim().email().optional(),
  liveSend: z.boolean().optional().default(false),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});
