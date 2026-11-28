import { eq } from "drizzle-orm";
import type {
  AuditActor,
  ClipRecord,
  CrossNicheTransferResponse,
  PlaybookRuleRecord,
} from "../../../shared/types";
import { compilePlaybookPrompt } from "../../ai/promptCompiler";
import { generateCopilotCompletion } from "../../ai/router";
import { addPlaybookRule, getPlaybookRule } from "../../ai/selfMem";
import { db } from "../../db/client";
import { researchSignals } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { createClipRecord } from "../clips/service";
import { extractLooseJson } from "./helpers";

export async function transferCrossNicheDna(
  input: {
    sourceSignalId?: string;
    sourceRuleId?: string;
    sourceBlueprintText?: string;
    sourceNiche: string;
    targetNiche: string;
    targetPlatform: string;
    saveToPlaybook?: boolean;
    createClip?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<CrossNicheTransferResponse> {
  const signalRow = input.sourceSignalId
    ? db.select().from(researchSignals).where(eq(researchSignals.id, input.sourceSignalId)).get()
    : undefined;
  const ruleRow = input.sourceRuleId ? getPlaybookRule(input.sourceRuleId) : null;

  const sourceNiche = signalRow?.niche || ruleRow?.niche || input.sourceNiche || "finance";
  const sourceLabel =
    signalRow?.title ||
    (ruleRow ? `Rule (${ruleRow.domain}): ${ruleRow.ruleText.slice(0, 64)}` : null) ||
    input.sourceBlueprintText?.slice(0, 64) ||
    `${sourceNiche} Viral Proof-Contrast Structure`;

  const sourceDetail = [
    signalRow ? `Signal: ${signalRow.title} — ${JSON.stringify(signalRow.payloadJson || {}).slice(0, 320)}` : "",
    ruleRow ? `Rule: ${ruleRow.ruleText} (${ruleRow.rationale || ""})` : "",
    input.sourceBlueprintText || "",
  ]
    .filter(Boolean)
    .join("\n") || "3-second contrarian metric hook -> 1.8s step proof -> 68% mid-clip bridge CTA.";

  const compiled = compilePlaybookPrompt({
    domain: "template",
    niche: input.targetNiche,
    platform: input.targetPlatform,
  });

  const fallbackResult = {
    adaptedHookPattern: `[${input.targetNiche}] Stop paying for bloated ${input.targetNiche} stacks — here is the 3-step proof in 38s`,
    adaptedBeatCadence: [
      `0-3s Hook: Contrast wasted ${input.targetNiche} spend vs verified result card`,
      `3-18s Proof: Show 3 rapid ${input.targetNiche} workflow cuts with kinetic numbers`,
      `18-32s Bridge: Mid-clip soft CTA at 68% mark pointing to /lp/${input.targetNiche}-kit (#ad)`,
    ],
    monetizationBridge: `Port ${sourceNiche} checklist opt-in structure -> ${input.targetNiche} recurring SaaS affiliate or bounty CTA (#ad).`,
    reusableRuleText: `[Cross-Niche ${sourceNiche}->${input.targetNiche}] Open with quantified cost/time contrast, 3 rapid proof cuts, and 68% watch-mark /lp bridge.`,
  };

  const completion = await generateCopilotCompletion({
    systemPrompt: [
      "You are ClipStudio Cross-Niche Structural DNA Transfer Engine. Port structural pacing, hook mechanics, and monetization bridges across niches without copying verbatim content.",
      "Return ONLY JSON with keys: adaptedHookPattern, adaptedBeatCadence (string[]), monetizationBridge, reusableRuleText.",
      compiled.compiledText,
    ].join("\n\n"),
    userPrompt: `Source Niche: ${sourceNiche}\nTarget Niche: ${input.targetNiche}\nTarget Platform: ${input.targetPlatform}\nSource DNA:\n${sourceDetail}`,
    fallbackText: JSON.stringify(fallbackResult),
  });

  const parsed = extractLooseJson<Partial<typeof fallbackResult>>(completion.text);
  const adaptedHookPattern = parsed?.adaptedHookPattern?.trim() || fallbackResult.adaptedHookPattern;
  const adaptedBeatCadence =
    Array.isArray(parsed?.adaptedBeatCadence) && parsed.adaptedBeatCadence.length > 0
      ? parsed.adaptedBeatCadence.map((b) => String(b).trim()).filter(Boolean).slice(0, 6)
      : fallbackResult.adaptedBeatCadence;
  const monetizationBridge = parsed?.monetizationBridge?.trim() || fallbackResult.monetizationBridge;
  const reusableRuleText = parsed?.reusableRuleText?.trim() || fallbackResult.reusableRuleText;

  let savedRule: PlaybookRuleRecord | null = null;
  if (input.saveToPlaybook) {
    savedRule = addPlaybookRule(
      {
        domain: "template",
        niche: input.targetNiche,
        platform: input.targetPlatform,
        ruleText: reusableRuleText,
        confidenceScore: 0.72,
        sampleSize: 1,
        status: "hypothesis",
        rationale: `Cross-Niche DNA Transfer from ${sourceNiche} -> ${input.targetNiche}`,
      },
      actor,
      userId
    );
  }

  let createdClip: ClipRecord | null = null;
  if (input.createClip) {
    createdClip = createClipRecord(
      {
        title: `[DNA Port · ${input.targetNiche}] ${adaptedHookPattern.slice(0, 56)}`,
        niche: input.targetNiche,
        sourcePlatform: input.targetPlatform,
        durationSec: 40,
        hookBannerText: adaptedHookPattern.slice(0, 32),
        transcript: [adaptedHookPattern, ...adaptedBeatCadence, monetizationBridge].join("\n"),
      },
      userId
    );
  }

  writeAuditLog({
    actor,
    action: "cross_niche_dna_transferred",
    entityType: "research_transfer",
    entityId: savedRule?.id || createdClip?.id || input.sourceSignalId || input.sourceRuleId || null,
    status: "executed",
    details: {
      sourceNiche,
      targetNiche: input.targetNiche,
      targetPlatform: input.targetPlatform,
      savedRuleId: savedRule?.id ?? null,
      createdClipId: createdClip?.id ?? null,
      userId: userId ?? null,
    },
  });

  return {
    sourceLabel,
    sourceNiche,
    targetNiche: input.targetNiche,
    targetPlatform: input.targetPlatform,
    adaptedHookPattern,
    adaptedBeatCadence,
    monetizationBridge,
    reusableRuleText,
    savedRule,
    createdClip,
    provider: completion.provider,
  };
}
