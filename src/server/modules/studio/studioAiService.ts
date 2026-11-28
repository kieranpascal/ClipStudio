import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import type {
  AuditActor,
  CaptionSegment,
  ClipRecord,
  LocalizedTrack,
  SupportedLocale,
  TrialReelHookVariant,
} from "../../../shared/types";
import { compilePlaybookPrompt } from "../../ai/promptCompiler";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import { clips } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { mapClipRow } from "../clips/service";

export {
  applyComplianceDisclosure,
  runCompliancePreflight,
} from "./complianceService";

export const SUPPORTED_LOCALES: Array<{ code: SupportedLocale; label: string }> = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "pt", label: "Portuguese" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "ja", label: "Japanese" },
  { code: "ko", label: "Korean" },
  { code: "hi", label: "Hindi" },
  { code: "ar", label: "Arabic" },
  { code: "id", label: "Indonesian" },
  { code: "tr", label: "Turkish" },
  { code: "it", label: "Italian" },
];

export async function localizeClipContent(
  clipId: string,
  locale: SupportedLocale,
  actor: AuditActor = "user",
  userId?: string
): Promise<{ clip: ClipRecord; track: LocalizedTrack; provider: string }> {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) throw new Error(`Clip "${clipId}" not found.`);

  const langMeta = SUPPORTED_LOCALES.find((l) => l.code === locale) || SUPPORTED_LOCALES[0];
  const compiled = compilePlaybookPrompt({
    domain: "caption",
    niche: row.niche,
    platform: row.sourcePlatform,
  });

  const existingCaptions = Array.isArray(row.captionsJson)
    ? (row.captionsJson as CaptionSegment[])
    : [];

  const fallbackTrack: LocalizedTrack = {
    locale,
    languageName: langMeta.label,
    tiktokCaption: `[${locale.toUpperCase()}] ${row.title} — breakdown completo (#ad)`,
    reelsCaption: `[${locale.toUpperCase()}] ${row.title} · link in bio (#ad #affiliate)`,
    shortsTitle: `[${locale.toUpperCase()}] ${row.title.slice(0, 78)}`,
    captions: existingCaptions.map((c) => ({
      ...c,
      text: locale === "en" ? c.text : `[${locale.toUpperCase()}] ${c.text}`,
    })),
  };

  let aiProvider = "local-fallback";
  let track = fallbackTrack;

  if (locale !== "en") {
    const ai = await generateCopilotCompletion({
      systemPrompt: `Localize short-form video title, social captions, and timed subtitle lines into ${langMeta.label} (${locale}). Keep numbers and #ad disclosure intact. Return ONLY JSON.\n${compiled.compiledText}`,
      userPrompt: JSON.stringify({
        title: row.title,
        captions: existingCaptions.slice(0, 8),
      }),
      fallbackText: JSON.stringify(fallbackTrack),
    });
    aiProvider = ai.provider;
    const match = ai.text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        const parsed = JSON.parse(match[0]) as Partial<LocalizedTrack>;
        track = {
          locale,
          languageName: langMeta.label,
          tiktokCaption: parsed.tiktokCaption || fallbackTrack.tiktokCaption,
          reelsCaption: parsed.reelsCaption || fallbackTrack.reelsCaption,
          shortsTitle: parsed.shortsTitle || fallbackTrack.shortsTitle,
          captions:
            Array.isArray(parsed.captions) && parsed.captions.length > 0
              ? parsed.captions
              : fallbackTrack.captions,
          provider: ai.provider,
          updatedAt: new Date().toISOString(),
        };
      } catch {
        track = { ...fallbackTrack, provider: ai.provider, updatedAt: new Date().toISOString() };
      }
    }
  } else {
    track = { ...fallbackTrack, provider: "source-en", updatedAt: new Date().toISOString() };
  }

  const now = new Date().toISOString();
  const nextLocalizations = {
    ...(row.localizationsJson || {}),
    [locale]: track,
  };

  db.update(clips)
    .set({
      localizationsJson: nextLocalizations,
      activeLocale: locale,
      updatedAt: now,
    })
    .where(eq(clips.id, clipId))
    .run();

  writeAuditLog({
    actor,
    action: "clip_localized",
    entityType: "clip",
    entityId: clipId,
    status: "executed",
    details: { locale, provider: aiProvider, userId: userId ?? null },
  });

  return {
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!),
    track,
    provider: aiProvider,
  };
}

export async function generateTrialReelHooks(
  clipId: string,
  actor: AuditActor = "user",
  userId?: string
): Promise<{
  clip: ClipRecord;
  trialReelGroupId: string;
  variants: TrialReelHookVariant[];
  provider: string;
}> {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) throw new Error(`Clip "${clipId}" not found.`);

  const compiled = compilePlaybookPrompt({
    domain: "hook",
    niche: row.niche,
    platform: "Instagram Reels",
  });

  const topic = row.title;
  const fallbackVariants: TrialReelHookVariant[] = [
    {
      id: `trh_${crypto.randomBytes(3).toString("hex")}`,
      label: "Variant A · Tight Macro Proof Cut",
      visualCue: "Hard punch-in (135%) on live telemetry screen + red tally flash at 0.0s",
      openingFraming: "fullscreen-pip · macro crop on proof metric",
      brollDirection: "0.0s-2.8s fast screen-record zoom of before/after dashboard delta",
      spokenHookFirst3s: `Look at this exact before-and-after spike on "${topic.slice(0, 42)}" — zero ad spend.`,
      audioCue: "Sub-bass drop (-6 dB) at 0.1s + dry studio VO (-14 LUFS)",
      bannerText: "BEFORE VS AFTER PROOF",
      distinctnessScore: 96,
      predictedHoldLift: "+22% 3s hold",
    },
    {
      id: `trh_${crypto.randomBytes(3).toString("hex")}`,
      label: "Variant B · Split Reaction Cold Open",
      visualCue: "55/45 split-stack with rapid hand gesture + high-contrast warning stripe",
      openingFraming: "reaction-focus · over-the-shoulder studio shot",
      brollDirection: "0.0s-3.0s split-screen contrasting broken workflow vs clean fix",
      spokenHookFirst3s: `Stop making this 3-second mistake when building "${topic.slice(0, 40)}".`,
      audioCue: "Whip-pan whoosh + crisp high-pass vocal punch at 0.0s",
      bannerText: "STOP THIS 3S MISTAKE",
      distinctnessScore: 94,
      predictedHoldLift: "+18% 3s hold",
    },
    {
      id: `trh_${crypto.randomBytes(3).toString("hex")}`,
      label: "Variant C · Overhead Desk Blueprint",
      visualCue: "Intact 16:9 blur backdrop with animated 3-step timeline marker",
      openingFraming: "blurred-backdrop · overhead desk & HUD callout",
      brollDirection: "0.0s-3.0s step-1 checklist card sliding in from upper third",
      spokenHookFirst3s: `Here is the 3-step teardown behind "${topic.slice(0, 44)}" in under 45 seconds.`,
      audioCue: "Shutter flash click + minimalist 120 BPM synth pulse (-18 dB bed)",
      bannerText: "3-STEP WORKFLOW TEARDOWN",
      distinctnessScore: 92,
      predictedHoldLift: "+15% 3s hold",
    },
  ];

  const ai = await generateCopilotCompletion({
    systemPrompt: `Generate 3 Instagram Trial Reel opening variants that are VISUALLY and AUDIO-distinct (NEVER text-only swaps, which fail IG duplicate detection). Return ONLY JSON { "variants": [...] }.\n${compiled.compiledText}`,
    userPrompt: `Clip: ${row.title} | Niche: ${row.niche || "tech-ai"} | Transcript: ${(row.transcript || "").slice(0, 400)}`,
    fallbackText: JSON.stringify({ variants: fallbackVariants }),
  });

  let variants = fallbackVariants;
  const match = ai.text.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const parsed = JSON.parse(match[0]) as { variants?: Array<Partial<TrialReelHookVariant>> };
      if (Array.isArray(parsed.variants) && parsed.variants.length >= 3) {
        const candidate = parsed.variants.slice(0, 3).map((v, idx) => ({
          id: fallbackVariants[idx].id,
          label: v.label || fallbackVariants[idx].label,
          visualCue: v.visualCue || fallbackVariants[idx].visualCue,
          openingFraming: v.openingFraming || fallbackVariants[idx].openingFraming,
          brollDirection: v.brollDirection || fallbackVariants[idx].brollDirection,
          spokenHookFirst3s: v.spokenHookFirst3s || fallbackVariants[idx].spokenHookFirst3s,
          audioCue: v.audioCue || fallbackVariants[idx].audioCue,
          bannerText: (v.bannerText || fallbackVariants[idx].bannerText).toUpperCase().slice(0, 36),
          distinctnessScore: Number(v.distinctnessScore || fallbackVariants[idx].distinctnessScore),
          predictedHoldLift: v.predictedHoldLift || fallbackVariants[idx].predictedHoldLift,
        }));
        const uniqueVisuals = new Set(candidate.map((v) => v.visualCue.toLowerCase()));
        const uniqueAudio = new Set(candidate.map((v) => v.audioCue.toLowerCase()));
        if (uniqueVisuals.size === 3 && uniqueAudio.size === 3) {
          variants = candidate;
        }
      }
    } catch {
      variants = fallbackVariants;
    }
  }

  const trialReelGroupId = row.trialReelGroupId || `trg_${Date.now().toString(36)}`;
  const now = new Date().toISOString();

  db.update(clips)
    .set({
      hookVariantsJson: variants,
      trialReelGroupId,
      updatedAt: now,
    })
    .where(eq(clips.id, clipId))
    .run();

  writeAuditLog({
    actor,
    action: "trial_reel_hooks_generated",
    entityType: "clip",
    entityId: clipId,
    status: "executed",
    details: { trialReelGroupId, variantCount: variants.length, userId: userId ?? null },
  });

  return {
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!),
    trialReelGroupId,
    variants,
    provider: ai.provider,
  };
}
