import { z } from "zod";

export const dashboardSummaryQuerySchema = z.object({
  mode: z.enum(["live", "forecast"]).optional().default("live"),
});

export const clipQuickStatusSchema = z.object({
  publishStatus: z.enum(["draft", "ready", "scheduled", "published"]).optional(),
  qaStatus: z.enum(["pending", "approved", "review", "rejected"]).optional(),
  scheduledFor: z.string().trim().min(1).max(64).nullable().optional(),
});

export const promoteExperimentWinnerSchema = z.object({
  armId: z.string().trim().min(1).max(120).optional(),
  ruleText: z.string().trim().min(4).max(400).optional(),
});
