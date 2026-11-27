import type {
  CompiledPromptBlock,
  PlaybookDomain,
  ReflectionPassNote,
  ReflectionTrace,
} from "../../shared/types";
import { compilePlaybookPrompt } from "./promptCompiler";
import { generateCopilotCompletion } from "./router";

interface GroundedEvaluation {
  score: number;
  strengths: string[];
  violations: string[];
  revisionFocus: string;
}

function extractKeywords(text: string): string[] {
  const stop = new Set([
    "about",
    "after",
    "before",
    "never",
    "avoid",
    "always",
    "first",
    "with",
    "that",
    "this",
    "from",
    "your",
    "into",
    "more",
    "than",
    "when",
    "only",
    "over",
    "under",
  ]);
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stop.has(w))
    .slice(0, 6);
}

function scoreDraftAgainstPlaybook(
  draft: string,
  compiled: CompiledPromptBlock,
  platform?: string | null
): GroundedEvaluation {
  const lower = draft.toLowerCase();
  let score = 68;
  const strengths: string[] = [];
  const violations: string[] = [];

  for (const winner of compiled.provenWinners.slice(0, 4)) {
    const keys = extractKeywords(winner.ruleText);
    const matched = keys.some((k) => lower.includes(k));
    if (matched) {
      score += 7;
      strengths.push(`Aligned with proven winner (${winner.id}): ${winner.ruleText.slice(0, 72)}`);
    } else {
      violations.push(`Missing proven-winner signal (${winner.id}): ${winner.ruleText.slice(0, 72)}`);
    }
  }

  for (const anti of compiled.antiPatterns.slice(0, 4)) {
    const keys = extractKeywords(anti.ruleText);
    const hitCount = keys.filter((k) => lower.includes(k)).length;
    if (hitCount >= 2 || (keys.length === 1 && hitCount === 1)) {
      score -= 12;
      violations.push(`Triggers anti-pattern (${anti.id}): ${anti.ruleText.slice(0, 72)}`);
    } else {
      strengths.push(`Avoided fatigued pattern (${anti.id})`);
    }
  }

  if (compiled.swipeReferences.length > 0) {
    const swipe = compiled.swipeReferences[0];
    const swipeKeys = extractKeywords(swipe.contentText);
    if (swipeKeys.some((k) => lower.includes(k))) {
      score += 5;
      strengths.push(`Matches Swipe File benchmark (${swipe.id})`);
    }
  }

  if (compiled.domain === "caption" || compiled.domain === "affiliate_offer") {
    if (!/#ad\b|#affiliate\b|affiliate|paid/i.test(draft)) {
      score -= 8;
      violations.push("Missing upfront ASA/FTC disclosure (#ad or #affiliate).");
    } else {
      score += 4;
      strengths.push("Includes explicit #ad / affiliate disclosure.");
    }
  }

  if (compiled.domain === "hook" && draft.split(/\s+/).length > 48) {
    score -= 6;
    violations.push("Hook opening exceeds 48 words — tighten first 3 seconds for mobile hold.");
  }

  if (platform && platform.toLowerCase().includes("tiktok") && compiled.domain === "caption") {
    if (draft.length > 260) {
      score -= 5;
      violations.push("Caption is verbose for TikTok safe overlay zone (>260 chars).");
    }
  }

  const boundedScore = Math.max(25, Math.min(99, Math.round(score)));
  const revisionFocus =
    violations.length > 0
      ? violations.slice(0, 2).join(" | ")
      : "Sharpen concrete proof, rhythmic pacing, and CTA clarity.";

  return { score: boundedScore, strengths, violations, revisionFocus };
}

function deterministicInitialDraft(
  domain: PlaybookDomain,
  topic: string,
  niche: string | null,
  platform: string | null,
  compiled: CompiledPromptBlock
): string {
  const winnerHint = compiled.provenWinners[0]?.ruleText;
  if (domain === "email_subject") {
    return `Subject A: ${topic} — the 3-step proof\nSubject B: Why most ${niche || "creator"} funnels leak EPC on "${topic}"`;
  }
  if (domain === "caption") {
    return `${topic} — tested workflow inside ${platform || "Shorts"} (${niche || "creator"} stack). Full breakdown in bio. #ad #affiliate`;
  }
  if (domain === "landing_page") {
    return `Headline: Build ${topic} Without Guessing Retention\nCTA: Get the ${niche || "Creator"} Playbook`;
  }
  return [
    `[0-3s Hook] Stop guessing "${topic}" — here is the verified ${niche || "creator"} frame shift.`,
    `[3-22s Proof] ${winnerHint || "Show before/after retention telemetry in the first 5 seconds."}`,
    `[22-38s CTA] Grab the tested ${platform || "multi-platform"} checklist via the link below.`,
  ].join("\n");
}

function deterministicReviseDraft(
  currentDraft: string,
  evalResult: GroundedEvaluation,
  compiled: CompiledPromptBlock,
  topic: string
): string {
  let next = currentDraft.trim();

  if (
    (compiled.domain === "caption" || compiled.domain === "affiliate_offer") &&
    !/#ad\b|#affiliate\b/i.test(next)
  ) {
    next = `${next} #ad #affiliate`;
  }

  if (compiled.provenWinners.length > 0 && evalResult.violations.length > 0) {
    const topWinner = compiled.provenWinners[0];
    const hintKey = extractKeywords(topWinner.ruleText).slice(0, 3).join(" ");
    if (hintKey && !next.toLowerCase().includes(hintKey)) {
      if (compiled.domain === "hook") {
        next = `${next}\n[SelfMem Cue · ${topWinner.id}] Apply: ${topWinner.ruleText}`;
      } else {
        next = `${next} (${topWinner.ruleText})`;
      }
    }
  }

  if (compiled.swipeReferences.length > 0) {
    const swipe = compiled.swipeReferences[0];
    const swipeKey = extractKeywords(swipe.contentText)[0];
    if (swipeKey && !next.toLowerCase().includes(swipeKey)) {
      next = `${next}\n[Benchmark rhythm · ${topic}]: "${swipe.contentText.slice(0, 95)}"`;
    }
  }

  return next;
}

export async function runGroundedReflection(input: {
  domain: PlaybookDomain;
  niche?: string | null;
  platform?: string | null;
  topic: string;
  initialDraft?: string;
  maxPasses?: number;
  contextHint?: string;
}): Promise<ReflectionTrace> {
  const niche = input.niche?.trim() || null;
  const platform = input.platform?.trim() || null;
  const maxPasses = Math.max(1, Math.min(2, input.maxPasses ?? 2));
  const compiled = compilePlaybookPrompt({ domain: input.domain, niche, platform });

  let initialDraft = input.initialDraft?.trim() || "";
  let provider: ReflectionTrace["provider"] = "local-fallback";
  let model = "clipstudio-deterministic-v2";

  if (!initialDraft) {
    const fallbackDraft = deterministicInitialDraft(
      input.domain,
      input.topic,
      niche,
      platform,
      compiled
    );
    const drafted = await generateCopilotCompletion({
      systemPrompt: `You are ClipStudio V2 Creative Engine. Follow these SelfMem rules strictly:\n${compiled.compiledText}`,
      userPrompt: `Draft a crisp ${input.domain} for topic "${input.topic}" (niche=${niche || "general"}, platform=${platform || "multi-platform"}). ${input.contextHint || ""}`,
      fallbackText: fallbackDraft,
    });
    initialDraft = drafted.text;
    provider = drafted.provider;
    model = drafted.model;
  }

  let bestDraft = initialDraft;
  let bestEval = scoreDraftAgainstPlaybook(initialDraft, compiled, platform);
  let bestPassUsed = 0;
  let latestRevised = initialDraft;
  const critiqueNotes: ReflectionPassNote[] = [];

  for (let pass = 1; pass <= maxPasses; pass++) {
    const fallbackRevision = deterministicReviseDraft(
      bestDraft,
      bestEval,
      compiled,
      input.topic
    );

    const revisedResp = await generateCopilotCompletion({
      systemPrompt: `You are a strict SelfMem Editor. Revise the draft to satisfy Proven Winners, eliminate Anti-Patterns, and obey Brand Voice.\n${compiled.compiledText}`,
      userPrompt: [
        `Pass ${pass}/${maxPasses} Critique Target: ${bestEval.revisionFocus}`,
        `Current Draft:\n${bestDraft}`,
        "Return ONLY the improved draft text.",
      ].join("\n\n"),
      fallbackText: fallbackRevision,
    });

    provider = revisedResp.provider;
    model = revisedResp.model;
    latestRevised = revisedResp.text.trim() || fallbackRevision;

    const revisedEval = scoreDraftAgainstPlaybook(latestRevised, compiled, platform);
    const adopted = revisedEval.score >= bestEval.score;

    critiqueNotes.push({
      pass,
      score: revisedEval.score,
      strengths: revisedEval.strengths,
      violations: revisedEval.violations,
      revisionFocus: bestEval.revisionFocus,
      adopted,
    });

    if (adopted) {
      bestDraft = latestRevised;
      bestEval = revisedEval;
      bestPassUsed = pass;
    }

    if (bestEval.score >= 94 && bestEval.violations.length === 0) {
      break;
    }
  }

  const rulesApplied = [
    ...compiled.provenWinners,
    ...compiled.antiPatterns,
  ].map((r) => ({
    id: r.id,
    ruleText: r.ruleText,
    status: r.status,
    isAntiPattern: r.isAntiPattern,
  }));

  return {
    domain: input.domain,
    niche,
    platform,
    initialDraft,
    critiqueNotes,
    revisedDraft: latestRevised,
    finalOutput: bestDraft,
    finalScore: bestEval.score,
    bestPassUsed,
    passesUsed: critiqueNotes.length,
    rulesApplied,
    provider,
    model,
  };
}
