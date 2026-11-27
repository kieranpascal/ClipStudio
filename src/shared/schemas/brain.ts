import { z } from "zod";

export const screenContextSchema = z.object({
  workspace: z.enum([
    "dashboard",
    "research",
    "studio",
    "media-lab",
    "affiliates",
    "experiments",
    "publish",
    "brain",
    "system",
  ]),
  lens: z
    .enum(["command", "pipeline", "money", "split-test", "ai-brain"])
    .nullable()
    .optional(),
  selectedEntityId: z.string().trim().min(1).max(120).nullable().optional(),
  selectedEntityType: z.string().trim().min(1).max(80).nullable().optional(),
  selectedEntityLabel: z.string().trim().min(1).max(160).nullable().optional(),
});

export const copilotChatSchema = z.object({
  message: z.string().trim().min(1, "Message is required").max(4000),
  mode: z.enum(["guide", "autonomous", "auto"]).default("guide"),
  threadId: z.string().trim().min(1).max(120).optional(),
  screenContext: screenContextSchema.optional(),
  requestedTool: z
    .object({
      name: z.string().trim().min(1).max(80),
      args: z.record(z.string(), z.unknown()).optional().default({}),
    })
    .optional(),
});

export const resolveApprovalSchema = z.object({
  action: z.enum(["approve", "edit", "reject"]),
  editedPayload: z.record(z.string(), z.unknown()).optional(),
  note: z.string().trim().max(400).optional(),
});

export const trainingFeedbackSchema = z.object({
  entryType: z.enum([
    "thumbs_up",
    "thumbs_down",
    "swipe_file",
    "buying_intent_comment",
  ]),
  domain: z.string().trim().min(1).max(60).optional(),
  niche: z.string().trim().min(1).max(60).optional(),
  sourceRefId: z.string().trim().min(1).max(120).optional(),
  contentText: z.string().trim().min(1, "Feedback content is required").max(4000),
  userNote: z.string().trim().max(500).optional(),
});

export const playbookDomainSchema = z.enum([
  "hook",
  "template",
  "voiceover",
  "caption",
  "cta_placement",
  "landing_page",
  "email_subject",
  "affiliate_offer",
  "posting_slot",
  "carousel",
]);

export const playbookStatusSchema = z.enum([
  "hypothesis",
  "testing",
  "proven_winner",
  "retired_fatigued",
]);

export const createPlaybookRuleSchema = z.object({
  domain: playbookDomainSchema,
  niche: z.string().trim().min(1).max(60).nullable().optional(),
  platform: z.string().trim().min(1).max(60).nullable().optional(),
  ruleText: z.string().trim().min(4, "Rule text must be at least 4 characters").max(600),
  isAntiPattern: z.boolean().optional().default(false),
  confidenceScore: z.number().min(0.05).max(1).optional().default(0.6),
  sampleSize: z.number().int().min(1).max(100000).optional().default(1),
  liftPct: z.number().min(-100).max(500).optional().default(0),
  status: playbookStatusSchema.optional().default("hypothesis"),
  rationale: z.string().trim().max(500).nullable().optional(),
  supersedesId: z.string().trim().min(1).max(120).nullable().optional(),
});

export const patchPlaybookRuleSchema = z.object({
  action: z
    .enum(["update", "promote", "demote", "retire", "replace"])
    .default("update"),
  domain: playbookDomainSchema.optional(),
  niche: z.string().trim().min(1).max(60).nullable().optional(),
  platform: z.string().trim().min(1).max(60).nullable().optional(),
  ruleText: z.string().trim().min(4).max(600).optional(),
  isAntiPattern: z.boolean().optional(),
  confidenceScore: z.number().min(0.05).max(1).optional(),
  sampleSize: z.number().int().min(1).max(100000).optional(),
  liftPct: z.number().min(-100).max(500).optional(),
  status: playbookStatusSchema.optional(),
  rationale: z.string().trim().max(500).nullable().optional(),
  markPreviousAntiPattern: z.boolean().optional().default(true),
});

export const mergePlaybookRulesSchema = z.object({
  sourceRuleIds: z.array(z.string().trim().min(1)).min(2, "Select at least 2 rules to merge").max(10),
  mergedRuleText: z.string().trim().min(4).max(600),
  domain: playbookDomainSchema.optional(),
  niche: z.string().trim().min(1).max(60).nullable().optional(),
  platform: z.string().trim().min(1).max(60).nullable().optional(),
  status: playbookStatusSchema.optional(),
  rationale: z.string().trim().max(500).optional(),
});

export const promptPreviewQuerySchema = z.object({
  domain: playbookDomainSchema.default("hook"),
  niche: z.string().trim().max(60).optional(),
  platform: z.string().trim().max(60).optional(),
});

export const reflectDraftSchema = z.object({
  domain: playbookDomainSchema.default("hook"),
  niche: z.string().trim().min(1).max(60).optional(),
  platform: z.string().trim().min(1).max(60).optional(),
  topic: z.string().trim().min(2).max(240),
  draft: z.string().trim().min(3).max(4000).optional(),
  maxPasses: z.number().int().min(1).max(2).optional().default(2),
});

export const promoteFeedbackSchema = z.object({
  domain: playbookDomainSchema.optional(),
  niche: z.string().trim().min(1).max(60).nullable().optional(),
  platform: z.string().trim().min(1).max(60).nullable().optional(),
  ruleText: z.string().trim().min(4).max(600).optional(),
  rationale: z.string().trim().max(500).optional(),
  isAntiPattern: z.boolean().optional(),
});

export const createSwipeFileSchema = z.object({
  domain: playbookDomainSchema.default("hook"),
  niche: z.string().trim().min(1).max(60).optional(),
  platform: z.string().trim().min(1).max(60).optional(),
  contentText: z.string().trim().min(3, "Swipe content is required").max(4000),
  userNote: z.string().trim().max(500).optional(),
  sourceUrl: z.string().trim().max(400).optional(),
});

export const patchBrainPolicySchema = z.object({
  learningCadence: z.enum(["manual", "6h", "12h", "24h"]).optional(),
  autoAdoptSafeRules: z.boolean().optional(),
  minConfidenceForAutoAdopt: z.number().min(0.5).max(0.99).optional(),
  minSampleSizeForAutoAdopt: z.number().int().min(1).max(500).optional(),
  brandVoicePersona: z.string().trim().min(2).max(120).optional(),
  brandVoiceTone: z.string().trim().min(2).max(200).optional(),
  customVoiceDirective: z.string().trim().max(1000).optional(),
});
