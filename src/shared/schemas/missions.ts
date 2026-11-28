import { z } from "zod";

export const missionStageIdSchema = z.enum([
  "research",
  "select",
  "edit",
  "audio",
  "captions",
  "effects",
  "translate",
  "review",
  "optimize",
  "publish",
  "monitor",
  "learn",
]);

export const missionAutonomyModeSchema = z.enum([
  "walkthrough",
  "approval-gates",
  "full-auto",
]);

export const startMissionSchema = z.object({
  prompt: z.string().trim().min(3, "Mission prompt must be at least 3 characters").max(600),
  nicheFocus: z.string().trim().min(1).max(60).optional(),
  platform: z.string().trim().min(1).max(60).optional(),
  autonomyMode: missionAutonomyModeSchema.default("approval-gates"),
  scheduleCadence: z.string().trim().min(1).max(40).optional(),
  autoStart: z.boolean().optional().default(true),
  runPreMortem: z.boolean().optional().default(false),
});

export const advanceMissionSchema = z.object({
  mode: z.enum(["step", "until-gate", "full-auto"]).default("step"),
});

export const patchMissionConfigSchema = z.object({
  autonomyMode: missionAutonomyModeSchema.optional(),
  scheduleCadence: z.string().trim().min(1).max(40).nullable().optional(),
  selectedIdeaId: z.string().trim().min(1).max(120).optional(),
  toggleGateStageId: missionStageIdSchema.optional(),
  stageGateMode: z.enum(["ASK", "AUTO"]).optional(),
});
