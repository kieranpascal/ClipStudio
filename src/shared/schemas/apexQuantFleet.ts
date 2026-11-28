import { z } from "zod";
import { remoteProviderSchema } from "./systemPhase8";

export const createOfferLadderSchema = z.object({
  name: z.string().trim().min(2).max(160),
  primaryOfferId: z.string().trim().min(1).max(120),
  downsellOfferId: z.string().trim().min(1).max(120),
  upsellOfferId: z.string().trim().min(1).max(120).nullable().optional(),
  linkedSequenceId: z.string().trim().min(1).max(120).nullable().optional(),
  noClickPivotDays: z.number().int().min(1).max(30).optional().default(4),
  active: z.boolean().optional().default(true),
});

export const updateOfferLadderSchema = createOfferLadderSchema.partial();

export const evaluateOfferLadderSchema = z.object({
  simulateDaysElapsed: z.number().min(0).max(90).optional(),
  liveSend: z.boolean().optional().default(false),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});

export const sponsorBuyoutCalculatorSchema = z.object({
  brandName: z.string().trim().max(120).optional(),
  pricingBasis: z.enum(["flat_fee", "cpm"]).optional().default("flat_fee"),
  baseFlatFeeUsd: z.number().min(50).max(500_000).optional(),
  baseCpmUsd: z.number().min(1).max(500).optional(),
  organicReachBaseline: z.number().int().min(1000).max(100_000_000).default(50_000),
  whitelistingDays: z.union([z.literal(0), z.literal(30), z.literal(90), z.literal(365)]).default(30),
  rawFootageBuyout: z.boolean().default(false),
  exclusivityDays: z
    .union([z.literal(0), z.literal(30), z.literal(90), z.literal(180), z.literal(365)])
    .default(90),
  bundleCount: z.number().int().min(1).max(20).default(1),
});

export const createWaveCascadeSchema = z.object({
  clipId: z.string().trim().min(1).max(120),
  trialPlatform: z.string().trim().min(1).max(60).optional().default("Instagram Reels"),
  evaluationHours: z.number().int().min(1).max(72).optional().default(4),
  velocityThresholdScore: z.number().min(10).max(100).optional().default(60),
  uniquenessMutatorEnabled: z.boolean().optional().default(true),
  livePublish: z.boolean().optional().default(false),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});

export const evaluateWaveCascadeSchema = z.object({
  observedVelocityScore: z.number().min(0).max(100).optional(),
  liveDispatch: z.boolean().optional().default(false),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});

export const channelSentinelCheckSchema = z.object({
  channelId: z.string().trim().min(1).max(120).optional(),
  simulatedLatestViews: z.number().int().min(0).max(100_000_000).optional(),
});

export const updateRoiComputePolicySchema = z.object({
  roiThrottleEnabled: z.boolean().optional(),
  flagshipEvThresholdUsd: z.number().min(5).max(10_000).optional(),
  marginFloorPct: z.number().min(10).max(99).optional(),
  lowEvPinLocal: z.boolean().optional(),
});

export const roiComputeRoutePreviewSchema = z.object({
  requestedTier: z.enum([
    "manual-free",
    "windows-pc-local",
    "cloud-budget",
    "cloud-standard",
    "cloud-flagship",
  ]),
  estimatedEvUsd: z.number().min(0).max(100_000),
  taskKind: z.enum(["flagship", "standard", "exploratory"]).optional().default("standard"),
  logDecision: z.boolean().optional().default(false),
});

export const pocketCeoCommandSchema = z.object({
  instruction: z.string().trim().min(1).max(500),
  platform: remoteProviderSchema.optional().default("discord"),
  approveToken: z.string().trim().min(4).max(64).optional(),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});
