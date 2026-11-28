import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import type {
  AuditActor,
  FormatDnaBeat,
  FormatDnaResult,
  FormatDnaSpec,
  PlaybookDomain,
  SaveFormatDnaResult,
} from "../../../shared/types";
import { compilePlaybookPrompt, encodeSwipeRef } from "../../ai/promptCompiler";
import { generateCopilotCompletion } from "../../ai/router";
import { addPlaybookRule } from "../../ai/selfMem";
import { db } from "../../db/client";
import { researchSignals, trainingFeedback } from "../../db/schema";
import { isStrictPublicDestinationUrl } from "../affiliates/urlSafety";
import { writeAuditLog } from "../auth/audit";
import {
  buildInitialSparkline,
  detectPlatformFromUrl,
  extractLooseJson,
  mapSignalRow,
} from "./helpers";

async function tryFetchOembedTitle(sourceUrl?: string): Promise<string | null> {
  if (!isStrictPublicDestinationUrl(sourceUrl)) return null;
  try {
    const host = new URL(sourceUrl!).hostname.toLowerCase();
    const isTiktok = host === "tiktok.com" || host.endsWith(".tiktok.com");
    const isYoutube = host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtu.be";
    const encoded = encodeURIComponent(sourceUrl!);
    const endpoint = isTiktok
      ? `https://www.tiktok.com/oembed?url=${encoded}`
      : isYoutube
        ? `https://www.youtube.com/oembed?url=${encoded}&format=json`
        : null;
    if (!endpoint) return null;
    const res = await fetch(endpoint, { signal: AbortSignal.timeout(1800) });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { title?: string } | null;
    return data?.title?.trim() || null;
  } catch {
    return null;
  }
}

function buildFallbackBeats(topic: string, platform: string): FormatDnaBeat[] {
  return [
    {
      beatNumber: 1,
      timeWindow: "0:00-0:03",
      purpose: "Pattern Interrupt & Concrete Promise",
      visualDirection: "High-contrast split-frame proof + bold 4-word top banner",
      narrationCue: `Lead directly with the quantified outcome for ${topic.slice(0, 48)}`,
    },
    {
      beatNumber: 2,
      timeWindow: "0:03-0:11",
      purpose: "Stakes & Mistake Contrast",
      visualDirection: "Fast 1.5s jump cuts with redline error callout",
      narrationCue: "Expose why the default approach wastes time or ad spend",
    },
    {
      beatNumber: 3,
      timeWindow: "0:11-0:26",
      purpose: "3-Step Execution Walkthrough",
      visualDirection: "Over-the-shoulder screen zoom + animated step badges",
      narrationCue: "Deliver 3 crisp, verifiable steps without filler transitions",
    },
    {
      beatNumber: 4,
      timeWindow: "0:26-0:36",
      purpose: "Result Proof & Loop Bridge",
      visualDirection: "Before/after metric card in center-safe zone",
      narrationCue: "Show final metric shift and tease deeper breakdown",
    },
    {
      beatNumber: 5,
      timeWindow: "0:36-0:42",
      purpose: `Actionable ${platform} CTA`,
      visualDirection: "Clean lower-third arrow pointing to pinned link / #ad disclosure",
      narrationCue: "Direct viewer to free bridge checklist before affiliate redirect",
    },
  ];
}

export async function extractFormatDna(
  input: {
    sourceUrl?: string;
    transcript?: string;
    notes?: string;
    title?: string;
    niche?: string;
    platform?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<FormatDnaResult> {
  const niche = input.niche?.trim() || "tech-ai";
  const platform = input.platform?.trim() || detectPlatformFromUrl(input.sourceUrl, "YouTube Shorts");
  const oembedTitle = await tryFetchOembedTitle(input.sourceUrl);
  const title =
    input.title?.trim() ||
    oembedTitle ||
    (input.transcript?.trim() ? input.transcript.trim().slice(0, 72) : "Format DNA Blueprint");

  const compiled = compilePlaybookPrompt({ domain: "template", niche, platform });
  const fallbackBeats = buildFallbackBeats(title, platform);
  const fallbackDna: FormatDnaSpec = {
    title,
    sourceUrl: input.sourceUrl?.trim() || null,
    platform,
    niche,
    audiencePromise: `Deliver a reproducible ${niche} shortcut in under 45 seconds without fluff.`,
    hookPattern: "Quantified Result Cold Open + Immediate Visual Proof Frame (0-2.5s)",
    hookArchetype: "Proof-First Contrast",
    beatCadence: fallbackBeats,
    visualPacing: "1.6s–2.2s average shot length; center-safe zoom punches every new step",
    captionRhythm: "2–4 word kinetic bursts at -14 LUFS vocal peaks, avoiding bottom 260px UI zone",
    ctaTiming: "Soft bridge mention at 72% watch mark + pinned comment /go or /lp redirect",
    durationTargetSec: platform === "TikTok" ? 66 : 42,
    durationTargetLabel: platform === "TikTok" ? "65-75s (Creator Rewards)" : "35-48s (High-Loop Short)",
    monetizationAngle: "Free template opt-in bridge (/lp) -> recurring SaaS affiliate offer (#ad)",
    recommendedTemplate: "split-stack",
    reusableRuleText: `[Format DNA · ${platform}] Use 0-2.5s proof-first cold open, 1.8s cut cadence, and 72% watch-mark /lp CTA.`,
  };

  const completion = await generateCopilotCompletion({
    systemPrompt: [
      "You are ClipStudio Format DNA Cloner. Extract transferable structural format DNA (never copy verbatim script).",
      "Return ONLY JSON matching FormatDnaSpec keys: audiencePromise, hookPattern, hookArchetype, beatCadence (array of {beatNumber, timeWindow, purpose, visualDirection, narrationCue}), visualPacing, captionRhythm, ctaTiming, durationTargetSec, durationTargetLabel, monetizationAngle, recommendedTemplate, reusableRuleText.",
      compiled.compiledText,
    ].join("\n\n"),
    userPrompt: `Source URL: ${input.sourceUrl || "N/A"}\nTitle: ${title}\nPlatform: ${platform}\nNiche: ${niche}\nTranscript/Notes:\n${input.transcript || input.notes || title}`,
    fallbackText: JSON.stringify(fallbackDna),
  });

  const parsed = extractLooseJson<Partial<FormatDnaSpec>>(completion.text);
  const dna: FormatDnaSpec = {
    title: parsed?.title?.trim() || title,
    sourceUrl: input.sourceUrl?.trim() || null,
    platform,
    niche,
    audiencePromise: parsed?.audiencePromise?.trim() || fallbackDna.audiencePromise,
    hookPattern: parsed?.hookPattern?.trim() || fallbackDna.hookPattern,
    hookArchetype: parsed?.hookArchetype?.trim() || fallbackDna.hookArchetype,
    beatCadence:
      Array.isArray(parsed?.beatCadence) && parsed.beatCadence.length >= 3
        ? parsed.beatCadence.slice(0, 7).map((b, i) => ({
            beatNumber: Number((b as FormatDnaBeat).beatNumber) || i + 1,
            timeWindow: String((b as FormatDnaBeat).timeWindow || fallbackBeats[i % fallbackBeats.length].timeWindow),
            purpose: String((b as FormatDnaBeat).purpose || "Retention Beat"),
            visualDirection: String((b as FormatDnaBeat).visualDirection || "Dynamic frame shift"),
            narrationCue: String((b as FormatDnaBeat).narrationCue || "Crisp point delivery"),
          }))
        : fallbackBeats,
    visualPacing: parsed?.visualPacing?.trim() || fallbackDna.visualPacing,
    captionRhythm: parsed?.captionRhythm?.trim() || fallbackDna.captionRhythm,
    ctaTiming: parsed?.ctaTiming?.trim() || fallbackDna.ctaTiming,
    durationTargetSec: Number(parsed?.durationTargetSec) || fallbackDna.durationTargetSec,
    durationTargetLabel: parsed?.durationTargetLabel?.trim() || fallbackDna.durationTargetLabel,
    monetizationAngle: parsed?.monetizationAngle?.trim() || fallbackDna.monetizationAngle,
    recommendedTemplate: parsed?.recommendedTemplate?.trim() || fallbackDna.recommendedTemplate,
    reusableRuleText: parsed?.reusableRuleText?.trim() || fallbackDna.reusableRuleText,
  };

  const now = new Date().toISOString();
  const signalId = `sig_dna_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  db.insert(researchSignals)
    .values({
      id: signalId,
      signalType: "format_dna",
      niche,
      title: `Format DNA: ${dna.title}`,
      sourceName: `${platform} DNA (${completion.provider})`,
      sourceUrl: dna.sourceUrl,
      score: 88,
      estRpmUsd: 10.5,
      payloadJson: {
        platform,
        velocityScore: 88,
        gapScore: 85,
        hookMechanic: dna.hookPattern,
        monetizationFit: dna.monetizationAngle,
        recommendedTemplate: dna.recommendedTemplate,
        dna,
        sparkline: buildInitialSparkline(88, now),
      },
      pinned: false,
      status: "inbox",
      createdAt: now,
    })
    .run();

  const row = db.select().from(researchSignals).where(eq(researchSignals.id, signalId)).get()!;
  writeAuditLog({
    actor,
    action: "format_dna_extracted",
    entityType: "research_signal",
    entityId: signalId,
    status: "executed",
    details: {
      platform,
      niche,
      sourceUrl: dna.sourceUrl,
      beatsCount: dna.beatCadence.length,
      provider: completion.provider,
      userId: userId ?? null,
    },
  });

  return { signal: mapSignalRow(row), dna, provider: completion.provider };
}

export function saveFormatDnaToPlaybook(
  input: {
    signalId?: string;
    dna?: Partial<FormatDnaSpec>;
    domain?: PlaybookDomain;
    niche?: string;
    platform?: string;
    saveToPlaybook?: boolean;
    saveToSwipeFile?: boolean;
    ruleText?: string;
    userNote?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): SaveFormatDnaResult {
  const signalRow = input.signalId
    ? db.select().from(researchSignals).where(eq(researchSignals.id, input.signalId)).get()
    : undefined;
  const signalDna = (signalRow?.payloadJson?.dna || null) as Partial<FormatDnaSpec> | null;
  const dna = input.dna || signalDna;

  if (!dna && !input.ruleText) {
    throw new Error("Format DNA payload or valid signalId is required.");
  }

  const niche = input.niche || dna?.niche || signalRow?.niche || "tech-ai";
  const platform = input.platform || dna?.platform || "YouTube Shorts";
  const ruleText =
    input.ruleText?.trim() ||
    dna?.reusableRuleText?.trim() ||
    `${dna?.hookPattern || "Proof-first cold open"} | Pacing: ${dna?.visualPacing || "1.8s cuts"} | CTA: ${dna?.ctaTiming || "72% mark"}`;

  let createdRule: SaveFormatDnaResult["rule"] = null;
  if (input.saveToPlaybook !== false) {
    const pbr = addPlaybookRule(
      {
        domain: input.domain || "template",
        niche,
        platform,
        ruleText,
        confidenceScore: 0.72,
        sampleSize: 1,
        status: "hypothesis",
        rationale: `Extracted via Format DNA Cloner (${dna?.title || input.signalId || "URL"})`,
      },
      actor,
      userId
    );
    createdRule = {
      id: pbr.id,
      domain: pbr.domain,
      ruleText: pbr.ruleText,
      status: pbr.status,
    };
  }

  let createdSwipe: SaveFormatDnaResult["swipeEntry"] = null;
  if (input.saveToSwipeFile !== false) {
    const now = new Date().toISOString();
    const swipeId = `tfb_dna_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const swipeText = `${dna?.title || "Format DNA"} — Hook: ${dna?.hookPattern || ruleText} | Beats: ${(dna?.beatCadence || []).length} | CTA: ${dna?.ctaTiming || "Pinned bridge"}`;
    db.insert(trainingFeedback)
      .values({
        id: swipeId,
        entryType: "swipe_file",
        domain: input.domain || "template",
        niche,
        sourceRefId: encodeSwipeRef(platform, dna?.sourceUrl || signalRow?.sourceUrl || null),
        contentText: swipeText,
        userNote: input.userNote || `Format DNA saved (${dna?.durationTargetLabel || "short-form"})`,
        draftReply: null,
        processedIntoRuleId: createdRule?.id ?? null,
        createdAt: now,
      })
      .run();
    createdSwipe = { id: swipeId, contentText: swipeText };
  }

  if (signalRow) {
    db.update(researchSignals)
      .set({
        status: "shortlisted",
        payloadJson: {
          ...(signalRow.payloadJson || {}),
          savedRuleId: createdRule?.id ?? null,
          savedSwipeId: createdSwipe?.id ?? null,
        },
      })
      .where(eq(researchSignals.id, signalRow.id))
      .run();
  }

  writeAuditLog({
    actor,
    action: "format_dna_saved_to_playbook",
    entityType: "playbook_rule",
    entityId: createdRule?.id || createdSwipe?.id || input.signalId || null,
    status: "executed",
    details: {
      signalId: input.signalId ?? null,
      ruleId: createdRule?.id ?? null,
      swipeId: createdSwipe?.id ?? null,
      niche,
      platform,
      userId: userId ?? null,
    },
  });

  return {
    rule: createdRule,
    swipeEntry: createdSwipe,
    signalId: signalRow?.id ?? input.signalId ?? null,
  };
}
