import { desc, eq } from "drizzle-orm";
import type {
  BrainPolicyConfig,
  CompiledPromptBlock,
  PlaybookDomain,
  SwipeFileEntry,
} from "../../shared/types";
import { db } from "../db/client";
import { trainingFeedback, workspaceConfig } from "../db/schema";
import { jobScheduler } from "../jobs/scheduler";
import { writeAuditLog } from "../modules/auth/audit";
import { listPlaybookRules, scoreRuleForContext } from "./selfMem";

const POLICY_CONFIG_KEY = "ai_director_policy";

const DEFAULT_BRAIN_POLICY: BrainPolicyConfig = {
  learningCadence: "12h",
  autoAdoptSafeRules: false,
  minConfidenceForAutoAdopt: 0.78,
  minSampleSizeForAutoAdopt: 5,
  brandVoicePersona: "Broadcast Studio Director",
  brandVoiceTone: "Sharp, proof-first, concise creator strategist (zero hype fluff)",
  customVoiceDirective:
    "Lead with concrete retention mechanics, concrete numbers, and compliant ASA/FTC affiliate disclosures.",
  lastLearningCycleAt: null,
};

const CADENCE_TO_MS: Record<BrainPolicyConfig["learningCadence"], number | null> = {
  manual: null,
  "6h": 6 * 60 * 60 * 1000,
  "12h": 12 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
};

export function encodeSwipeRef(platform?: string | null, sourceUrl?: string | null): string | null {
  if (!platform && !sourceUrl) return null;
  return JSON.stringify({
    platform: platform || null,
    sourceUrl: sourceUrl || null,
  });
}

export function decodeSwipeRef(sourceRefId: string | null): {
  platform: string | null;
  sourceUrl: string | null;
} {
  if (!sourceRefId) return { platform: null, sourceUrl: null };
  if (sourceRefId.startsWith("{")) {
    try {
      const parsed = JSON.parse(sourceRefId) as Record<string, unknown>;
      return {
        platform: typeof parsed.platform === "string" ? parsed.platform : null,
        sourceUrl: typeof parsed.sourceUrl === "string" ? parsed.sourceUrl : null,
      };
    } catch {
      return { platform: null, sourceUrl: null };
    }
  }
  return { platform: null, sourceUrl: sourceRefId };
}

export function getBrainPolicy(): BrainPolicyConfig {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, POLICY_CONFIG_KEY))
    .get();
  const raw = (row?.valueJson || {}) as Partial<BrainPolicyConfig>;
  return {
    learningCadence:
      raw.learningCadence === "manual" ||
      raw.learningCadence === "6h" ||
      raw.learningCadence === "12h" ||
      raw.learningCadence === "24h"
        ? raw.learningCadence
        : DEFAULT_BRAIN_POLICY.learningCadence,
    autoAdoptSafeRules:
      typeof raw.autoAdoptSafeRules === "boolean"
        ? raw.autoAdoptSafeRules
        : DEFAULT_BRAIN_POLICY.autoAdoptSafeRules,
    minConfidenceForAutoAdopt:
      typeof raw.minConfidenceForAutoAdopt === "number"
        ? raw.minConfidenceForAutoAdopt
        : DEFAULT_BRAIN_POLICY.minConfidenceForAutoAdopt,
    minSampleSizeForAutoAdopt:
      typeof raw.minSampleSizeForAutoAdopt === "number"
        ? raw.minSampleSizeForAutoAdopt
        : DEFAULT_BRAIN_POLICY.minSampleSizeForAutoAdopt,
    brandVoicePersona:
      typeof raw.brandVoicePersona === "string" && raw.brandVoicePersona.trim()
        ? raw.brandVoicePersona.trim()
        : DEFAULT_BRAIN_POLICY.brandVoicePersona,
    brandVoiceTone:
      typeof raw.brandVoiceTone === "string" && raw.brandVoiceTone.trim()
        ? raw.brandVoiceTone.trim()
        : DEFAULT_BRAIN_POLICY.brandVoiceTone,
    customVoiceDirective:
      typeof raw.customVoiceDirective === "string"
        ? raw.customVoiceDirective
        : DEFAULT_BRAIN_POLICY.customVoiceDirective,
    lastLearningCycleAt:
      typeof raw.lastLearningCycleAt === "string" ? raw.lastLearningCycleAt : null,
  };
}

export function saveBrainPolicy(
  patch: Partial<BrainPolicyConfig>,
  userId?: string | null
): BrainPolicyConfig {
  const next: BrainPolicyConfig = {
    ...getBrainPolicy(),
    ...patch,
  };
  const now = new Date().toISOString();

  db.insert(workspaceConfig)
    .values({
      key: POLICY_CONFIG_KEY,
      valueJson: next,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: {
        valueJson: next,
        updatedAt: now,
      },
    })
    .run();

  jobScheduler.setJobInterval("self_learn_cycle", CADENCE_TO_MS[next.learningCadence]);

  writeAuditLog({
    actor: "user",
    action: "brain_policy_updated",
    entityType: "workspace_config",
    entityId: POLICY_CONFIG_KEY,
    status: "executed",
    details: {
      learningCadence: next.learningCadence,
      autoAdoptSafeRules: next.autoAdoptSafeRules,
      userId: userId ?? null,
    },
  });

  return next;
}

export function syncSchedulerWithBrainPolicy(): void {
  const policy = getBrainPolicy();
  jobScheduler.setJobInterval("self_learn_cycle", CADENCE_TO_MS[policy.learningCadence]);
}

function matchesScope(ruleScope: string | null, requested: string | null): boolean {
  if (!requested) return true;
  if (!ruleScope) return true;
  return ruleScope.toLowerCase() === requested.toLowerCase();
}

export function compilePlaybookPrompt(input: {
  domain: PlaybookDomain;
  niche?: string | null;
  platform?: string | null;
}): CompiledPromptBlock {
  const niche = input.niche?.trim() || null;
  const platform = input.platform?.trim() || null;
  const allDomainRules = listPlaybookRules({ domain: input.domain }).filter(
    (r) => matchesScope(r.niche, niche) && matchesScope(r.platform, platform)
  );

  const provenWinners = allDomainRules
    .filter((r) => r.status === "proven_winner" && !r.isAntiPattern)
    .sort(
      (a, b) =>
        scoreRuleForContext(b, niche, platform) - scoreRuleForContext(a, niche, platform)
    )
    .slice(0, 6);

  const antiPatterns = allDomainRules
    .filter((r) => r.status === "retired_fatigued" || r.isAntiPattern)
    .sort(
      (a, b) =>
        scoreRuleForContext(b, niche, platform) - scoreRuleForContext(a, niche, platform)
    )
    .slice(0, 5);

  const swipeRows = db
    .select()
    .from(trainingFeedback)
    .where(eq(trainingFeedback.entryType, "swipe_file"))
    .orderBy(desc(trainingFeedback.createdAt))
    .limit(40)
    .all();

  const swipeReferences: SwipeFileEntry[] = swipeRows
    .map((row) => {
      const ref = decodeSwipeRef(row.sourceRefId);
      return {
        id: row.id,
        entryType: "swipe_file" as const,
        domain: row.domain,
        niche: row.niche,
        sourceRefId: row.sourceRefId,
        contentText: row.contentText,
        userNote: row.userNote,
        draftReply: row.draftReply,
        processedIntoRuleId: row.processedIntoRuleId,
        createdAt: row.createdAt,
        platform: ref.platform,
        sourceUrl: ref.sourceUrl,
      };
    })
    .filter(
      (item) =>
        (!item.domain || item.domain === input.domain) &&
        matchesScope(item.niche, niche) &&
        matchesScope(item.platform, platform)
    )
    .slice(0, 4);

  const policy = getBrainPolicy();
  const brandVoiceDirective = `Persona: ${policy.brandVoicePersona} | Tone: ${policy.brandVoiceTone}. ${policy.customVoiceDirective}`.trim();

  const winnerLines =
    provenWinners.length > 0
      ? provenWinners.map(
          (r, i) =>
            `${i + 1}. [${r.id}] ${r.ruleText} (conf ${(r.confidenceScore * 100).toFixed(0)}%, n=${r.sampleSize}, lift ${r.liftPct >= 0 ? "+" : ""}${r.liftPct}%)`
        )
      : ["(No proven_winner rules in this scope yet — use concise high-retention clarity.)"];

  const antiLines =
    antiPatterns.length > 0
      ? antiPatterns.map(
          (r, i) =>
            `${i + 1}. [AVOID:${r.id}] ${r.ruleText} (${r.status}${r.rationale ? ` — ${r.rationale}` : ""})`
        )
      : ["(No retired/fatigued anti-patterns logged for this scope.)"];

  const swipeLines =
    swipeReferences.length > 0
      ? swipeReferences.map(
          (s, i) =>
            `${i + 1}. [${s.platform || "multi"}/${s.niche || "general"}] "${s.contentText.slice(0, 180)}"`
        )
      : ["(No Swipe File references tagged for this scope yet.)"];

  const compiledText = [
    `## SELFMEM PROMPT BLOCK (${input.domain.toUpperCase()} · niche=${niche || "all"} · platform=${platform || "all"})`,
    "",
    "### BRAND VOICE DIRECTIVE",
    brandVoiceDirective,
    "",
    "### TOP PROVEN WINNERS TO APPLY",
    ...winnerLines,
    "",
    "### FATIGUED & ANTI-PATTERNS TO AVOID",
    ...antiLines,
    "",
    "### SWIPE FILE BENCHMARKS",
    ...swipeLines,
  ].join("\n");

  const tokenEstimate = Math.max(1, Math.ceil(compiledText.length / 4));

  return {
    domain: input.domain,
    niche,
    platform,
    provenWinners,
    antiPatterns,
    swipeReferences,
    brandVoiceDirective,
    compiledText,
    tokenEstimate,
  };
}
