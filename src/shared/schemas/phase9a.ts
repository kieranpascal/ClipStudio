import { z } from "zod";
import {
  brandPresetCreateSchema,
  captionFontSchema,
  captionStyleSchema,
  hookBannerPositionSchema,
  layoutTemplateSchema,
} from "./studio";

export const globalSearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional().default(""),
  limit: z.coerce.number().int().min(1).max(60).optional().default(25),
});

export const renderProfileIdSchema = z.enum([
  "shorts_rapid_9x16",
  "tiktok_rewards_9x16",
  "longform_16x9",
  "fast_draft_proxy",
]);

export const clipBatchOperationSchema = z.object({
  clipIds: z.array(z.string().trim().min(1)).min(1).max(100),
  operation: z.enum(["promote_qa", "compliance_scan", "hook_grade", "assign_tags", "delete"]),
  qaStatus: z.enum(["pending", "approved", "review", "rejected"]).optional().default("approved"),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  confirmDelete: z.boolean().optional().default(false),
});

export const forkClipVariantSchema = z.object({
  variantLabel: z.string().trim().min(1).max(80).optional(),
  hookBannerText: z.string().trim().min(1).max(120).optional(),
  transcript: z.string().max(20000).optional(),
  createExperiment: z.boolean().optional().default(false),
  experimentName: z.string().trim().min(2).max(120).optional(),
});

export const studioComplianceDefaultsSchema = z.object({
  defaultJurisdiction: z.enum(["UK", "US", "EU"]).optional().default("UK"),
  autoShiftCollisionMargin: z.boolean().optional().default(true),
  defaultDurationMode: z
    .enum(["shorts_rapid_25_58", "tiktok_rewards_65_90"])
    .optional()
    .default("shorts_rapid_25_58"),
  disclosureTemplate: z.string().trim().min(2).max(160).optional().default("#ad · Paid Partnership"),
});

export const studioPresetPackImportSchema = z.object({
  version: z.string().trim().min(1).max(40),
  slangDictionary: z
    .array(
      z.object({
        wrong: z.string().trim().min(1).max(100),
        right: z.string().trim().min(1).max(100),
      })
    )
    .max(200)
    .default([]),
  brandPresets: z
    .array(
      brandPresetCreateSchema.extend({
        id: z.string().trim().min(1).max(80).optional(),
        template: layoutTemplateSchema,
        captionStyle: captionStyleSchema,
        captionFont: captionFontSchema.optional().default("jakarta"),
        hookBannerPosition: hookBannerPositionSchema.optional().default("top"),
      })
    )
    .max(50)
    .default([]),
  complianceDefaults: studioComplianceDefaultsSchema.optional(),
  mode: z.enum(["merge", "replace"]).optional().default("merge"),
});

export const cloneFunnelStackSchema = z.object({
  sourceLandingPageId: z.string().trim().min(1),
  newSlugBase: z.string().trim().min(1).max(60).optional(),
  cloneCloakedLink: z.boolean().optional().default(true),
  attachExperiment: z.boolean().optional().default(false),
  experimentScope: z
    .enum(["landing_page_bandit", "cloaked_link_bandit"])
    .optional()
    .default("landing_page_bandit"),
  experimentName: z.string().trim().min(2).max(120).optional(),
});

export const smartCtaInjectSchema = z.object({
  clipId: z.string().trim().min(1),
  overrideOfferId: z.string().trim().min(1).optional(),
  preferredTrack: z.enum(["evergreen_recurring", "quick_trend", "clipping_bounty"]).optional(),
  applyToExpansionDefaults: z.boolean().optional().default(true),
});

export const exportEntityParamSchema = z.object({
  entity: z.enum(["clips", "offers", "bounties", "subscribers", "attribution_events", "audit_logs"]),
});

export const exportFormatQuerySchema = z.object({
  format: z.enum(["csv", "json"]).optional().default("csv"),
});

export const rollbackPlaybookRuleSchema = z.object({
  targetRuleId: z.string().trim().min(1).max(120),
  rationale: z.string().trim().max(400).optional(),
});



