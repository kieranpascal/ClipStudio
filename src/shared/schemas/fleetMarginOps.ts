import { z } from "zod";

export const geoFleetLocaleSchema = z.enum([
  "DE",
  "FR",
  "ES",
  "JP",
  "BR",
  "EN_GB",
  "EN_US",
]);

export const deployGeoFleetSchema = z.object({
  sourceClipId: z.string().trim().min(1).max(120),
  targetLocale: geoFleetLocaleSchema,
  fleetChannelId: z.string().trim().min(1).max(120).optional(),
  trialPlatform: z.string().trim().min(1).max(60).optional(),
  livePublish: z.boolean().optional().default(false),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});

export const waveCascadeTickSchema = z.object({
  cascadeId: z.string().trim().min(1).max(120).optional(),
  forceEvaluate: z.boolean().optional().default(true),
  requestLivePublish: z.boolean().optional().default(true),
  observedVelocityScore: z.number().min(0).max(100).optional(),
});

export const resolvePocketCeoTokenSchema = z.object({
  tokenCode: z.string().trim().min(4).max(64),
  decision: z.enum(["approve", "reject"]),
  note: z.string().trim().max(300).optional(),
});

export const opsDigestDispatchSchema = z.object({
  provider: z.enum(["discord", "telegram"]).optional().default("discord"),
  dryRun: z.boolean().optional().default(true),
  customNote: z.string().trim().max(300).optional(),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});

export const netMarginLedgerQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional().default(30),
});
