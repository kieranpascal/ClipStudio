import { z } from "zod";
import { playbookDomainSchema } from "./brain";

export const commanderStageSchema = z.enum([
  "inbox",
  "shortlisted",
  "in_production",
  "archived",
]);

export const researchSignalTypeSchema = z.enum([
  "trend_pulse",
  "library_gap",
  "competitor_gap",
  "outlier_brief",
  "competitor_alert",
  "deep_finding",
  "format_dna",
  "industry_news",
  "sentiment_snapshot",
]);

export const signalsQuerySchema = z.object({
  type: z.string().trim().max(40).optional(),
  niche: z.string().trim().max(60).optional(),
  platform: z.string().trim().max(60).optional(),
  status: z.string().trim().max(40).optional(),
  q: z.string().trim().max(200).optional(),
  pinned: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional().default(100),
});

export const deepScanRequestSchema = z.object({
  query: z.string().trim().min(2, "Provide a niche or keyword query").max(260),
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  platform: z.string().trim().min(1).max(60).optional().default("YouTube Shorts"),
  autoPinTop: z.boolean().optional().default(true),
  maxResults: z.number().int().min(2).max(8).optional().default(4),
});

export const patchSignalRequestSchema = z.object({
  status: z
    .enum([
      "inbox",
      "shortlisted",
      "in_production",
      "archived",
      "active",
      "promoted",
      "dismissed",
    ])
    .optional(),
  pinned: z.boolean().optional(),
  notes: z.string().trim().max(2000).optional(),
  assignedOfferId: z.string().trim().min(1).max(120).nullable().optional(),
  hookMechanic: z.string().trim().min(1).max(400).optional(),
  score: z.number().min(0).max(100).optional(),
});

export const promoteSignalPlaybookSchema = z.object({
  domain: playbookDomainSchema.optional().default("hook"),
  ruleText: z.string().trim().min(4).max(600).optional(),
  rationale: z.string().trim().max(500).optional(),
});

export const gapsScanRequestSchema = z.object({
  niche: z.string().trim().min(1).max(60).optional().default("all"),
  freshness: z.enum(["24h", "7d", "30d"]).optional().default("7d"),
  customQuery: z.string().trim().max(220).optional().default(""),
  competitorChannels: z
    .array(z.string().trim().min(1).max(80))
    .max(10)
    .optional(),
  includeLibraryGaps: z.boolean().optional().default(true),
  includeCompetitorGaps: z.boolean().optional().default(true),
});

export const counterClipRequestSchema = z.object({
  signalId: z.string().trim().min(1).max(120).optional(),
  rivalTitle: z.string().trim().min(2, "Title is required").max(240),
  rivalTranscript: z.string().trim().max(4000).optional().default(""),
  rivalChannel: z.string().trim().max(120).optional(),
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  platform: z.string().trim().min(1).max(60).optional().default("YouTube Shorts"),
  hookMechanic: z.string().trim().max(400).optional(),
  counterHookBanner: z.string().trim().max(80).optional(),
  recommendedTemplate: z.string().trim().max(60).optional(),
  weaknessToExploit: z.string().trim().max(400).optional(),
  assignedOfferId: z.string().trim().min(1).max(120).nullable().optional(),
});

export const formatDnaRequestSchema = z
  .object({
    sourceUrl: z.string().trim().max(600).optional(),
    transcript: z.string().trim().max(8000).optional(),
    notes: z.string().trim().max(2000).optional(),
    title: z.string().trim().max(220).optional(),
    niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
    platform: z.string().trim().min(1).max(60).optional(),
  })
  .refine(
    (v) => Boolean(v.sourceUrl?.trim() || v.transcript?.trim() || v.notes?.trim()),
    { message: "Provide a video URL, transcript, or format notes to extract DNA." }
  );

export const saveFormatDnaSchema = z.object({
  signalId: z.string().trim().min(1).max(120).optional(),
  dna: z
    .object({
      title: z.string().trim().min(1).max(220),
      sourceUrl: z.string().trim().max(600).nullable().optional(),
      platform: z.string().trim().min(1).max(60),
      niche: z.string().trim().min(1).max(60),
      audiencePromise: z.string().trim().min(1).max(500),
      hookPattern: z.string().trim().min(1).max(500),
      hookArchetype: z.string().trim().min(1).max(160),
      beatCadence: z.array(z.record(z.string(), z.unknown())).optional().default([]),
      visualPacing: z.string().trim().min(1).max(400),
      captionRhythm: z.string().trim().min(1).max(400),
      ctaTiming: z.string().trim().min(1).max(400),
      durationTargetSec: z.number().min(5).max(3600).optional().default(45),
      durationTargetLabel: z.string().trim().max(80).optional().default("35-55s"),
      monetizationAngle: z.string().trim().min(1).max(400),
      recommendedTemplate: z.string().trim().max(80).optional().default("split-stack"),
      reusableRuleText: z.string().trim().min(4).max(600),
    })
    .optional(),
  domain: playbookDomainSchema.optional().default("template"),
  niche: z.string().trim().min(1).max(60).optional(),
  platform: z.string().trim().min(1).max(60).optional(),
  saveToPlaybook: z.boolean().optional().default(true),
  saveToSwipeFile: z.boolean().optional().default(true),
  ruleText: z.string().trim().min(4).max(600).optional(),
  userNote: z.string().trim().max(500).optional(),
});

export const analyzeCommentsRequestSchema = z.object({
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  topicQuery: z.string().trim().max(260).optional().default(""),
  platform: z.string().trim().min(1).max(60).optional().default("YouTube Shorts"),
  rawComments: z
    .union([z.string().max(12000), z.array(z.string().trim().min(1).max(1000)).max(50)])
    .optional(),
  sourceUrl: z.string().trim().max(500).optional(),
});

export const draftCommentReplyRequestSchema = z.object({
  commentId: z.string().trim().min(1).max(120).optional(),
  commentText: z.string().trim().min(2, "Comment text is required").max(1200),
  authorHandle: z.string().trim().max(80).optional().default("@viewer"),
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  platform: z.string().trim().min(1).max(60).optional().default("YouTube Shorts"),
  offerId: z.string().trim().min(1).max(120).nullable().optional(),
  action: z
    .enum(["draft", "approve", "copy", "promote_idea"])
    .optional()
    .default("draft"),
  draftReply: z.string().trim().max(1200).optional(),
});

export const trendsRequestSchema = z.object({
  focus: z.string().trim().max(180).optional(),
  niche: z.string().trim().max(60).optional().default("tech-ai"),
  pinTopicId: z.string().trim().min(1).max(120).optional(),
  trackGameName: z.string().trim().min(1).max(120).optional(),
});

export const newsRequestSchema = z.object({
  focus: z.string().trim().max(240).optional(),
  category: z
    .enum(["all", "platform-policy", "ai-tools", "monetization", "creator-meta"])
    .optional()
    .default("all"),
  feedToPlaybookSignalId: z.string().trim().min(1).max(120).optional(),
});

export const createCrawlerSchema = z.object({
  name: z.string().trim().min(2, "Feed name is required").max(120),
  feedType: z.enum(["rss", "channel", "keyword"]),
  targetUrlOrQuery: z.string().trim().min(2, "Target URL or query is required").max(500),
  niche: z.string().trim().min(1).max(60).optional().default("tech-ai"),
  platform: z.string().trim().min(1).max(60).optional().default("YouTube Shorts"),
  cadenceHours: z.number().int().min(1).max(168).optional().default(6),
  active: z.boolean().optional().default(true),
});

export const patchCrawlerSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  targetUrlOrQuery: z.string().trim().min(2).max(500).optional(),
  niche: z.string().trim().min(1).max(60).optional(),
  platform: z.string().trim().min(1).max(60).optional(),
  cadenceHours: z.number().int().min(1).max(168).optional(),
  active: z.boolean().optional(),
});
