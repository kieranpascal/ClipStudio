import { GoogleGenAI } from "@google/genai";
import { desc, eq } from "drizzle-orm";
import type { ComputeTier, ScreenContext } from "../../shared/types";
import { db } from "../db/client";
import { auditLogs, workspaceConfig } from "../db/schema";
import { writeAuditLog } from "../modules/auth/audit";
import { getDecryptedVaultSecret } from "../modules/auth/service";
import { resolveRoiAdjustedTier } from "../modules/system/roiComputeThrottler";

export interface ComputeRoutingConfig {
  defaultTier: ComputeTier;
  lmStudioEndpoint: string;
  lmStudioModel: string;
  monthlySpendCapUsd: number;
}

export interface LmStudioHealth {
  configured: boolean;
  endpoint: string;
  reachable: boolean;
  models: string[];
}

export interface RouterCompletionInput {
  systemPrompt: string;
  userPrompt: string;
  preferredTier?: ComputeTier;
  estimatedEvUsd?: number;
  taskKind?: "flagship" | "standard" | "exploratory";
  screenContext?: ScreenContext;
  fallbackText: string;
}

export interface RouterCompletionOutput {
  text: string;
  provider: "lm-studio" | "gemini" | "local-fallback";
  model: string;
  computeTier: ComputeTier;
  estCostUsd: number;
}

const DEFAULT_ROUTING: ComputeRoutingConfig = {
  defaultTier: "cloud-budget",
  lmStudioEndpoint: "http://127.0.0.1:1234/v1",
  lmStudioModel: "local-model",
  monthlySpendCapUsd: 25,
};

const TIER_COST_ESTIMATE_USD: Record<ComputeTier, number> = {
  "manual-free": 0,
  "windows-pc-local": 0,
  "cloud-budget": 0.002,
  "cloud-standard": 0.012,
  "cloud-flagship": 0.045,
};

const TIER_GEMINI_MODEL: Record<ComputeTier, string> = {
  "manual-free": "clipstudio-deterministic-v2",
  "windows-pc-local": "local-model",
  "cloud-budget": "gemini-2.5-flash-lite",
  "cloud-standard": "gemini-2.5-flash",
  "cloud-flagship": "gemini-2.5-pro",
};

export function getComputeConfig(): ComputeRoutingConfig {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "compute_routing"))
    .get();

  const raw = (row?.valueJson || {}) as Record<string, unknown>;
  const rawEndpoint =
    typeof raw.lmStudioEndpoint === "string" && raw.lmStudioEndpoint.trim()
      ? raw.lmStudioEndpoint.trim()
      : typeof raw.endpoint === "string" && raw.endpoint.trim()
        ? raw.endpoint.trim()
        : process.env.LM_STUDIO_URL?.trim() || DEFAULT_ROUTING.lmStudioEndpoint;

  const rawTier = raw.defaultTier;
  const validTier: ComputeTier =
    rawTier === "manual-free" ||
    rawTier === "windows-pc-local" ||
    rawTier === "cloud-budget" ||
    rawTier === "cloud-standard" ||
    rawTier === "cloud-flagship"
      ? rawTier
      : DEFAULT_ROUTING.defaultTier;

  return {
    defaultTier: validTier,
    lmStudioEndpoint: rawEndpoint.replace(/\/+$/, ""),
    lmStudioModel:
      typeof raw.lmStudioModel === "string" && raw.lmStudioModel.trim()
        ? raw.lmStudioModel.trim()
        : typeof raw.model === "string" && raw.model.trim()
          ? raw.model.trim()
          : DEFAULT_ROUTING.lmStudioModel,
    monthlySpendCapUsd:
      typeof raw.monthlySpendCapUsd === "number" && raw.monthlySpendCapUsd > 0
        ? raw.monthlySpendCapUsd
        : DEFAULT_ROUTING.monthlySpendCapUsd,
  };
}

export function resolveGeminiApiKey(): string | null {
  try {
    const vaultKey = getDecryptedVaultSecret("GEMINI_API_KEY");
    if (vaultKey && vaultKey.trim()) return vaultKey.trim();
  } catch {
    // Vault master key might not match or secret not stored yet; fall back to env.
  }
  const envKey = process.env.GEMINI_API_KEY?.trim();
  return envKey || null;
}

export function hasGeminiApiKey(): boolean {
  return Boolean(resolveGeminiApiKey());
}

export function getMonthlySpendUsd(): number {
  const monthPrefix = new Date().toISOString().slice(0, 7);
  const rows = db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.action, "ai_router_completion"))
    .orderBy(desc(auditLogs.createdAt))
    .limit(500)
    .all();

  let total = 0;
  for (const row of rows) {
    if (!row.createdAt.startsWith(monthPrefix)) continue;
    const cost = row.detailsJson?.estCostUsd;
    if (typeof cost === "number" && Number.isFinite(cost)) {
      total += cost;
    }
  }
  return Number(total.toFixed(4));
}

export async function checkLmStudioHealth(
  customEndpoint?: string
): Promise<LmStudioHealth> {
  const cfg = getComputeConfig();
  const endpoint = (customEndpoint || cfg.lmStudioEndpoint).replace(/\/+$/, "");
  const configured = Boolean(endpoint);

  if (!configured) {
    return { configured: false, endpoint: "", reachable: false, models: [] };
  }

  try {
    const res = await fetch(`${endpoint}/models`, {
      method: "GET",
      signal: AbortSignal.timeout(900),
    });
    if (!res.ok) {
      return { configured, endpoint, reachable: false, models: [] };
    }
    const json = (await res.json().catch(() => null)) as {
      data?: Array<{ id?: string }>;
    } | null;
    const models = Array.isArray(json?.data)
      ? json.data
          .map((item) => item.id)
          .filter((id): id is string => typeof id === "string" && id.length > 0)
      : [];
    return { configured, endpoint, reachable: true, models };
  } catch {
    return { configured, endpoint, reachable: false, models: [] };
  }
}

async function tryLmStudio(
  endpoint: string,
  model: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string | null> {
  try {
    const res = await fetch(`${endpoint}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.4,
        max_tokens: 700,
      }),
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as {
      choices?: Array<{ message?: { content?: string } }>;
    } | null;
    const content = data?.choices?.[0]?.message?.content?.trim();
    return content || null;
  } catch {
    return null;
  }
}

async function tryGemini(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string | null> {
  try {
    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.4,
      },
    });
    const text = result.text?.trim();
    return text || null;
  } catch {
    return null;
  }
}

export async function generateCopilotCompletion(
  input: RouterCompletionInput
): Promise<RouterCompletionOutput> {
  const cfg = getComputeConfig();
  const requestedTier = input.preferredTier || cfg.defaultTier;
  const roiDecision = resolveRoiAdjustedTier(
    requestedTier,
    input.estimatedEvUsd,
    input.taskKind || "standard"
  );
  const tier = roiDecision.routedTier;
  const spent = getMonthlySpendUsd();
  const geminiKey = resolveGeminiApiKey();

  const recordCompletion = (out: RouterCompletionOutput): RouterCompletionOutput => {
    writeAuditLog({
      actor: "copilot",
      action: "ai_router_completion",
      entityType: input.screenContext?.selectedEntityType || "workspace",
      entityId: input.screenContext?.selectedEntityId || input.screenContext?.workspace || "dashboard",
      status: "executed",
      details: {
        provider: out.provider,
        model: out.model,
        computeTier: out.computeTier,
        requestedTier,
        roiThrottled: roiDecision.throttledToLocal,
        estMarginSavedUsd: roiDecision.estMarginSavedUsd,
        estCostUsd: out.estCostUsd,
      },
    });
    return out;
  };

  if (tier === "windows-pc-local" || (!geminiKey && tier !== "manual-free")) {
    const lmHealth = await checkLmStudioHealth(cfg.lmStudioEndpoint);
    if (lmHealth.reachable) {
      const lmModel = lmHealth.models[0] || cfg.lmStudioModel;
      const lmText = await tryLmStudio(
        cfg.lmStudioEndpoint,
        lmModel,
        input.systemPrompt,
        input.userPrompt
      );
      if (lmText) {
        return recordCompletion({
          text: lmText,
          provider: "lm-studio",
          model: lmModel,
          computeTier: "windows-pc-local",
          estCostUsd: 0,
        });
      }
    }
  }

  if (
    geminiKey &&
    tier !== "manual-free" &&
    tier !== "windows-pc-local" &&
    spent < cfg.monthlySpendCapUsd
  ) {
    const model = TIER_GEMINI_MODEL[tier];
    const cloudText = await tryGemini(
      geminiKey,
      model,
      input.systemPrompt,
      input.userPrompt
    );
    if (cloudText) {
      return recordCompletion({
        text: cloudText,
        provider: "gemini",
        model,
        computeTier: tier,
        estCostUsd: TIER_COST_ESTIMATE_USD[tier],
      });
    }
  }

  return recordCompletion({
    text: input.fallbackText,
    provider: "local-fallback",
    model: "clipstudio-deterministic-v2",
    computeTier: "manual-free",
    estCostUsd: 0,
  });
}
