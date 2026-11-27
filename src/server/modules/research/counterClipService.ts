import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  CompetitorBreakdown,
  CounterClipResult,
} from "../../../shared/types";
import { compilePlaybookPrompt } from "../../ai/promptCompiler";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import { clips, researchSignals } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { extractLooseJson, mapClipRowForResearch } from "./helpers";

export async function createCounterClip(
  input: {
    signalId?: string;
    rivalTitle: string;
    rivalTranscript?: string;
    rivalChannel?: string;
    niche?: string;
    platform?: string;
    hookMechanic?: string;
    counterHookBanner?: string;
    recommendedTemplate?: string;
    weaknessToExploit?: string;
    assignedOfferId?: string | null;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<CounterClipResult> {
  const niche = input.niche?.trim() || "tech-ai";
  const platform = input.platform?.trim() || "YouTube Shorts";
  const now = new Date().toISOString();

  let hookMechanic = input.hookMechanic?.trim() || "";
  let counterHookBanner = input.counterHookBanner?.trim() || "";
  let recommendedTemplate = input.recommendedTemplate?.trim() || "split-stack";
  let weaknessToExploit = input.weaknessToExploit?.trim() || "";
  let pacingNotes = "Cut every 1.8s through second 6; anchor visual proof before CTA.";
  let retentionTriggers = [
    "0.0s visual contrast frame + numeric delta",
    "2.5s open-loop payoff tease",
    "Pinned /go bridge CTA at 75% retention mark",
  ];
  let suggestedVoicePrompt = "Crisp, high-conviction studio delivery at -14 LUFS.";

  if (!hookMechanic || !counterHookBanner || !weaknessToExploit) {
    const compiled = compilePlaybookPrompt({ domain: "hook", niche, platform });
    const fbMechanic = `Leads with a 0-2.5s concrete outcome contrast that directly counters "${input.rivalTitle.slice(0, 60)}".`;
    const fbBanner =
      input.rivalTitle
        .replace(/[^a-z0-9\s]/gi, " ")
        .trim()
        .split(/\s+/)
        .slice(0, 4)
        .join(" ")
        .toUpperCase() || "COUNTER HOOK PROOF";
    const fbWeakness =
      "Rival delays visual proof past 5s and leaves affiliate/lead-capture transition unframed.";

    const completion = await generateCopilotCompletion({
      systemPrompt: `Reverse-engineer rival video into JSON { "hookMechanic", "counterHookBanner", "recommendedTemplate", "weaknessToExploit", "pacingNotes", "retentionTriggers", "suggestedVoicePrompt" }.\n${compiled.compiledText}`,
      userPrompt: `Rival Title: ${input.rivalTitle}\nTranscript/Notes: ${input.rivalTranscript || input.rivalTitle}`,
      fallbackText: JSON.stringify({
        hookMechanic: fbMechanic,
        counterHookBanner: fbBanner,
        recommendedTemplate,
        weaknessToExploit: fbWeakness,
        pacingNotes,
        retentionTriggers,
        suggestedVoicePrompt,
      }),
    });

    const parsed = extractLooseJson<Partial<CompetitorBreakdown>>(completion.text);
    hookMechanic = hookMechanic || parsed?.hookMechanic?.trim() || fbMechanic;
    counterHookBanner = counterHookBanner || parsed?.counterHookBanner?.trim() || fbBanner;
    recommendedTemplate =
      input.recommendedTemplate?.trim() || parsed?.recommendedTemplate?.trim() || "split-stack";
    weaknessToExploit = weaknessToExploit || parsed?.weaknessToExploit?.trim() || fbWeakness;
    pacingNotes = parsed?.pacingNotes?.trim() || pacingNotes;
    if (Array.isArray(parsed?.retentionTriggers) && parsed.retentionTriggers.length > 0) {
      retentionTriggers = parsed.retentionTriggers.map(String).slice(0, 5);
    }
    suggestedVoicePrompt = parsed?.suggestedVoicePrompt?.trim() || suggestedVoicePrompt;
  }

  if (!hookMechanic) {
    hookMechanic = `3-second proof-first counter open for "${input.rivalTitle.slice(0, 72)}"`;
  }
  if (!counterHookBanner) {
    counterHookBanner = "PROOF-FIRST COUNTER";
  }

  const clipId = `clip_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const transcript =
    input.rivalTranscript?.trim() ||
    `${counterHookBanner}: ${hookMechanic} Exploiting gap: ${weaknessToExploit}`;

  db.insert(clips)
    .values({
      id: clipId,
      contentFormat: "short_video",
      sourcePlatform: platform,
      title: input.rivalTitle.startsWith("Counter:")
        ? input.rivalTitle
        : `Counter: ${input.rivalTitle.slice(0, 140)}`,
      niche,
      streamerName: input.rivalChannel || null,
      views: 0,
      durationSec: 42,
      transcript,
      qaStatus: "pending",
      publishStatus: "draft",
      activeLocale: "en",
      layoutJson: {
        template: recommendedTemplate,
        hookBanner: counterHookBanner,
        hookMechanic,
        weaknessToExploit,
        sourceSignalId: input.signalId ?? null,
        assignedOfferId: input.assignedOfferId ?? null,
      },
      hookVariantsJson: [
        { id: "A", label: "Counter-Hook Primary", text: hookMechanic, banner: counterHookBanner },
        { id: "B", label: "Weakness Exploiter", text: weaknessToExploit, banner: counterHookBanner },
      ],
      seoJson: {
        disclosure: "#ad #affiliate",
        counterTarget: input.rivalChannel || input.rivalTitle,
      },
      createdAt: now,
      updatedAt: now,
    })
    .run();

  if (input.signalId) {
    const sig = db
      .select()
      .from(researchSignals)
      .where(eq(researchSignals.id, input.signalId))
      .get();
    if (sig) {
      db.update(researchSignals)
        .set({
          status: "in_production",
          payloadJson: {
            ...(sig.payloadJson || {}),
            createdClipId: clipId,
            hookMechanic,
          },
        })
        .where(eq(researchSignals.id, input.signalId))
        .run();
    }
  }

  const createdRow = db
    .select()
    .from(clips)
    .where(eq(clips.id, clipId))
    .orderBy(desc(clips.updatedAt))
    .get()!;
  const clip = mapClipRowForResearch(createdRow);

  writeAuditLog({
    actor,
    action: "counter_clip_created",
    entityType: "clip",
    entityId: clipId,
    status: "executed",
    details: {
      signalId: input.signalId ?? null,
      hookMechanic,
      counterHookBanner,
      recommendedTemplate,
      userId: userId ?? null,
    },
  });

  const breakdown: CompetitorBreakdown = {
    hookMechanic,
    pacingNotes,
    retentionTriggers,
    weaknessToExploit,
    counterHookBanner,
    recommendedTemplate,
    suggestedVoicePrompt,
    generatedAt: now,
  };

  return {
    clip,
    id: clip.id,
    clipId: clip.id,
    hookMechanic,
    counterHookBanner,
    recommendedTemplate,
    weaknessToExploit,
    pacingNotes,
    retentionTriggers,
    breakdown,
  };
}
