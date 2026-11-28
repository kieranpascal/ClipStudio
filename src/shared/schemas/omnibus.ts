import { z } from "zod";

export const distributionProviderTypeSchema = z.enum([
  "postiz",
  "upload_post",
  "buffer",
  "post_bridge",
  "ayrshare",
  "webhook",
  "telegram_channel",
  "discord_channel",
  "bluesky",
  "mastodon",
  "wordpress",
  "beehiiv",
]);

export const createDistributionProviderSchema = z.object({
  providerType: distributionProviderTypeSchema,
  label: z.string().trim().min(1).max(100),
  baseUrl: z.string().trim().min(1).max(600),
  apiToken: z.string().trim().min(1).max(500).optional(),
  connectedChannels: z.array(z.string().trim().min(1).max(80)).max(50).optional(),
  active: z.boolean().optional().default(true),
});

export const updateDistributionProviderSchema = z.object({
  label: z.string().trim().min(1).max(100).optional(),
  baseUrl: z.string().trim().min(1).max(600).optional(),
  apiToken: z.string().trim().min(1).max(500).optional(),
  connectedChannels: z.array(z.string().trim().min(1).max(80)).max(50).optional(),
  active: z.boolean().optional(),
});

export const testDistributionProviderSchema = z.object({
  dryRun: z.boolean().optional().default(true),
});

export const dispatchDistributionProviderSchema = z.object({
  clipId: z.string().trim().min(1).max(120).optional(),
  title: z.string().trim().min(1).max(200).optional(),
  caption: z.string().trim().min(1).max(2000).optional(),
  targetChannels: z.array(z.string().trim().min(1).max(80)).max(35).optional(),
  linkUrl: z.string().trim().min(1).max(500).optional(),
  dryRun: z.boolean().optional().default(true),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});

export const atomizeClipOmnibusSchema = z.object({
  goSlug: z.string().trim().min(1).max(120).optional(),
  lpSlug: z.string().trim().min(1).max(120).optional(),
  jurisdiction: z.enum(["UK", "US", "EU"]).optional().default("UK"),
});

export const ingestionConnectorTypeSchema = z.enum([
  "youtube_atom",
  "google_news_rss",
  "google_trends_rss",
  "hacker_news",
  "product_hunt_rss",
  "github_releases",
  "bluesky_search",
  "mastodon_tag",
  "wikipedia_spikes",
  "arxiv_rss",
  "substack_rss",
  "platform_changelog",
  "custom_rss",
]);

export const createIngestionSourceSchema = z.object({
  name: z.string().trim().min(1).max(120),
  connectorType: ingestionConnectorTypeSchema,
  urlOrQuery: z.string().trim().min(1).max(600),
  category: z.string().trim().min(1).max(80).optional().default("creator-economy"),
  niche: z.string().trim().min(1).max(80).optional().default("tech-ai"),
  active: z.boolean().optional().default(true),
});

export const updateIngestionSourceSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  urlOrQuery: z.string().trim().min(1).max(600).optional(),
  category: z.string().trim().min(1).max(80).optional(),
  niche: z.string().trim().min(1).max(80).optional(),
  active: z.boolean().optional(),
});

export const importOpmlSchema = z.object({
  opmlXml: z.string().trim().min(1).max(200_000),
  niche: z.string().trim().min(1).max(80).optional().default("tech-ai"),
  category: z.string().trim().min(1).max(80).optional().default("opml-pack"),
});

export const runOmnibusIngestSchema = z.object({
  sourceIds: z.array(z.string().trim().min(1).max(120)).max(50).optional(),
  dryRun: z.boolean().optional().default(true),
});

export const pauseLowRoiSourcesSchema = z.object({
  sourceIds: z.array(z.string().trim().min(1).max(120)).max(50).optional(),
});

export const scanPolicyRadarSchema = z.object({
  dryRun: z.boolean().optional().default(true),
  sourceUrl: z.string().trim().min(1).max(600).optional(),
  applyAlertId: z.string().trim().min(1).max(120).optional(),
});

export const updatePolicyStatusSchema = z.object({
  status: z.enum(["acknowledged", "dismissed"]),
});

export const applyPolicyPatchSchema = z.object({
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});

export const generateBriefingSchema = z.object({
  cadence: z.enum(["daily", "weekly"]).optional().default("daily"),
  includeAudioWav: z.boolean().optional().default(true),
});

export const pushBriefingRemoteSchema = z.object({
  provider: z.enum(["discord", "telegram"]),
  dryRun: z.boolean().optional().default(true),
  approvedGateId: z.string().trim().min(1).max(120).optional(),
});

export const applySkillGapHypothesisSchema = z.object({
  domain: z.string().trim().min(1).max(80),
  niche: z.string().trim().min(1).max(80).optional(),
  platform: z.string().trim().min(1).max(80).optional(),
  ruleText: z.string().trim().min(5).max(500),
  rationale: z.string().trim().min(3).max(500).optional(),
});
