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
