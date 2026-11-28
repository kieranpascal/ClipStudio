import { z } from "zod";

export const updateComputeRoutingSchema = z.object({
  defaultTier: z
    .enum(["manual-free", "windows-pc-local", "cloud-budget", "cloud-standard", "cloud-flagship"])
    .optional(),
  lmStudioEndpoint: z.string().trim().min(1).max(240).optional(),
  lmStudioModel: z.string().trim().min(1).max(140).optional(),
  monthlySpendCapUsd: z.number().min(0).max(10_000).optional(),
});

export const remoteProviderSchema = z.enum(["discord", "telegram", "whatsapp"]);

export const saveRemoteWebhookSchema = z.object({
  provider: remoteProviderSchema,
  webhookUrl: z.string().trim().min(1).max(500),
});

export const updateRemoteBridgeSchema = z.object({
  discordEnabled: z.boolean().optional(),
  telegramEnabled: z.boolean().optional(),
  whatsappEnabled: z.boolean().optional(),
  discordChannelName: z.string().trim().min(1).max(60).optional(),
  alertOnMissionSuccess: z.boolean().optional(),
  alertOnRevenueSurge: z.boolean().optional(),
  roiSurgeThresholdPct: z.number().min(5).max(200).optional(),
  alertOnApprovalGates: z.boolean().optional(),
});

export const remoteCommandSchema = z.object({
  platform: remoteProviderSchema.optional().default("discord"),
  command: z.string().trim().min(1).max(300),
});

export const remoteAlertSchema = z.object({
  provider: remoteProviderSchema.optional().default("discord"),
  alertType: z.enum(["mission-success", "roi-surge", "approval-gate"]).default("mission-success"),
  customNote: z.string().trim().max(400).optional(),
  dryRun: z.boolean().optional().default(true),
});

export const createBackupSnapshotSchema = z.object({
  notes: z.string().trim().max(240).optional(),
});

export const restoreBackupSchema = z.object({
  confirmRestore: z.boolean().default(false),
  requireApprovalGate: z.boolean().optional().default(false),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});
