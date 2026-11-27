import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email("Valid email address is required").max(160),
  displayName: z.string().trim().min(2, "Display name must be at least 2 characters").max(80),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email address is required").max(160),
  password: z.string().min(1, "Password is required").max(128),
});

export const updatePreferencesSchema = z.object({
  defaultLens: z
    .enum(["command", "pipeline", "money", "split-test", "ai-brain"])
    .optional(),
  defaultDashboardLens: z
    .enum(["command", "pipeline", "money", "split-test", "ai-brain"])
    .optional(),
  dashboardDensity: z.enum(["comfortable", "compact"]).optional(),
  uiMode: z.enum(["simple", "pro"]).optional(),
  theme: z.enum(["dark", "light"]).optional(),
});

export const createScopedTokenSchema = z.object({
  scope: z.enum(["mcp", "worker"]),
  expiresInDays: z.number().int().min(1).max(365).optional().default(30),
});

export const upsertSecretSchema = z.object({
  keyName: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Z0-9_]+$/, "Secret key name must use UPPER_SNAKE_CASE"),
  value: z.string().trim().min(1, "Secret value cannot be empty").max(4096),
});

export const secretKeyParamSchema = z.object({
  keyName: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[A-Z0-9_]+$/, "Secret key name must use UPPER_SNAKE_CASE"),
});
