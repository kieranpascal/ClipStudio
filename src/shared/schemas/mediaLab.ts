import { z } from "zod";

export const assetDiscoverSchema = z.object({
  query: z.string().trim().min(1).max(300),
  niche: z.string().trim().min(1).max(60).optional().default("all"),
  filter: z.enum(["all", "stock-footage", "meme-template"]).optional().default("all"),
});

export const saveVaultAssetSchema = z.object({
  id: z.string().trim().min(1).max(120).optional(),
  title: z.string().trim().min(1).max(200),
  assetType: z.enum(["stock-footage", "meme-template"]).default("stock-footage"),
  sourceName: z.string().trim().min(1).max(120).default("Public Domain Vault"),
  sourceUrl: z.string().trim().min(1).max(500),
  license: z.string().trim().min(1).max(120).default("CC0 Public Domain"),
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).optional().default([]),
  recommendedBeatSec: z.number().min(0).max(1800).optional().default(4),
  previewNote: z.string().trim().max(400).optional().default(""),
});

export const injectVaultAssetSchema = z.object({
  clipId: z.string().trim().min(1).max(120),
  mode: z.enum(["single", "auto-blend-pack"]).optional().default("single"),
  startSec: z.number().min(0).max(1800).optional(),
  durationSec: z.number().min(0.5).max(30).optional().default(3),
});

export const aiLabChatSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  useSearch: z.boolean().optional().default(true),
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  clipId: z.string().trim().min(1).max(120).optional(),
  preferredTier: z
    .enum(["manual-free", "windows-pc-local", "cloud-budget", "cloud-standard", "cloud-flagship"])
    .optional(),
});

export const aiLabVoiceProducerSchema = z.object({
  prompt: z.string().trim().min(1).max(1500),
  voiceProfile: z.enum(["Zephyr", "Kore", "Puck", "Charon", "Fenrir"]).optional().default("Zephyr"),
  clipId: z.string().trim().min(1).max(120).optional(),
});

export const aiLabImageSchema = z.object({
  prompt: z.string().trim().min(3).max(800),
  title: z.string().trim().max(120).optional(),
  subtitle: z.string().trim().max(180).optional(),
  aspectRatio: z.enum(["9:16", "16:9", "1:1", "4:5"]).optional().default("9:16"),
  quality: z.enum(["fast", "pro"]).optional().default("fast"),
  cloudPaid: z.boolean().optional().default(false),
  clipId: z.string().trim().min(1).max(120).optional(),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});

export const aiLabVideoSchema = z.object({
  prompt: z.string().trim().min(3).max(800),
  aspectRatio: z.enum(["9:16", "16:9"]).optional().default("9:16"),
  durationSec: z.number().min(2).max(15).optional().default(5),
  motionStyle: z.enum(["ken-burns-in", "pan-right", "pulse-zoom"]).optional().default("ken-burns-in"),
  cloudPaid: z.boolean().optional().default(false),
  clipId: z.string().trim().min(1).max(120).optional(),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});

export const aiLabTranscribeSchema = z.object({
  clipId: z.string().trim().min(1).max(120),
  mediaPath: z.string().trim().max(500).optional(),
  spokenTranscript: z.string().trim().max(12000).optional(),
  applyToClip: z.boolean().optional().default(true),
  preferCloud: z.boolean().optional().default(false),
});

export const aiLabMusicSchema = z.object({
  prompt: z.string().trim().min(3).max(600),
  style: z.enum(["phonk", "lofi", "tech-pulse", "suspense"]).optional().default("tech-pulse"),
  bpm: z.number().int().min(60).max(180).optional().default(122),
  durationSec: z.number().min(3).max(30).optional().default(8),
  cloudPaid: z.boolean().optional().default(false),
  clipId: z.string().trim().min(1).max(120).optional(),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});
