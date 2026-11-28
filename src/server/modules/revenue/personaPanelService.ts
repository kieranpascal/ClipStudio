import { eq } from "drizzle-orm";
import type {
  AuditActor,
  EuAiActArt50Status,
  PersonaFeedbackItem,
  PersonaPanelResult,
} from "../../../shared/types";
import { runGroundedReflection } from "../../ai/reflection";
import { db } from "../../db/client";
import { clipMediaAssets, clips } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

function evaluateEuAiActArt50(
  clip: typeof clips.$inferSelect,
  hasAiVoiceover: boolean
): EuAiActArt50Status {
  const detected: string[] = [];
  if (clip.isFaceless) detected.push("Faceless synthetic format");
  if (hasAiVoiceover) detected.push("AI-generated TTS voiceover");
  if (clip.sourceUrl && /gemini|veo|sora|runway|midjourney/i.test(clip.sourceUrl)) {
    detected.push("Synthetic video/image origin");
  }

  const seo = (clip.seoJson || {}) as Record<string, unknown>;
  const layout = (clip.layoutJson || {}) as Record<string, unknown>;
  const combined = `${String(seo.caption || "")} ${String(seo.disclosure || "")} ${String(layout.disclosureOverlayText || "")} ${clip.transcript || ""}`;
  const hasLabel =
    /(ai[-\s]?generated|synthetic|ai[-\s]?assisted|eu ai act|art\.?\s*50|#aigenerated)/i.test(
      combined
    );

  const requiresAiLabel = detected.length > 0;
  return {
    requiresAiLabel,
    compliant: !requiresAiLabel || hasLabel,
    detectedSyntheticSignals: detected,
    recommendedLabel: "AI-assisted audio/visuals (EU AI Act Art. 50)",
  };
}

function buildPersonaScores(
  clip: typeof clips.$inferSelect,
  hasAiVoiceover: boolean
): PersonaPanelResult {
  const transcript = (clip.transcript || "").trim();
  const dur = Math.max(15, Number(clip.durationSec || 36));
  const layout = (clip.layoutJson || {}) as Record<string, unknown>;
  const seo = (clip.seoJson || {}) as Record<string, unknown>;
  const hookBanner = String(layout.hookBannerText || "");
  const captions = Array.isArray(clip.captionsJson) ? clip.captionsJson : [];

  const hasNumberOrProof = /\d|proof|before|after|benchmark|\$|%/i.test(
    `${clip.title} ${transcript} ${hookBanner}`
  );
  const hasClearCta = /\b(comment|link|tap|grab|check|kit|bio|#ad)\b/i.test(
    `${transcript} ${String(seo.caption || "")}`
  );
  const hasCuriosityOrContrast = /\b(stop|mistake|secret|why|never|without|actually|instead)\b/i.test(
    `${clip.title} ${hookBanner} ${transcript.slice(0, 140)}`
  );

  const baseHold =
    62 +
    (hookBanner.length >= 6 ? 7 : 0) +
    (hasNumberOrProof ? 8 : 0) +
    (hasClearCta ? 7 : 0) +
    (hasCuriosityOrContrast ? 7 : 0) +
    (captions.length >= 2 ? 4 : 0);

  const personas: PersonaFeedbackItem[] = [
    {
      personaId: "skeptical_scroller",
      personaName: "Skeptical Scroller",
      archetype: "Demands visual proof within 2.5s or swipes",
      holdScore: Math.min(97, baseHold + (hasNumberOrProof ? 6 : -9)),
      predictedSwipeAwaySec: hasNumberOrProof ? Number((dur * 0.72).toFixed(1)) : 2.3,
      verdict: hasNumberOrProof
        ? "Proof metric anchors trust past the 3s swipe cliff."
        : "Needs a concrete number or before/after metric in frame 0.",
      fixSuggestion: "Lead with a quantified delta in the opening 2 seconds.",
    },
    {
      personaId: "time_poor_buyer",
      personaName: "Time-Poor Buyer",
      archetype: "Skips fluff; wants the exact tool & link fast",
      holdScore: Math.min(96, baseHold + (hasClearCta ? 5 : -8)),
      predictedSwipeAwaySec: hasClearCta ? Number((dur * 0.85).toFixed(1)) : Number((dur * 0.42).toFixed(1)),
      verdict: hasClearCta
        ? "Clear mid-clip CTA + actionable payoff keeps buyer engaged."
        : "No crisp mid-clip CTA — buyer bounces before reaching the offer.",
      fixSuggestion: "Insert a 1-sentence Soft-CTA at the 55–70% inflection point.",
    },
    {
      personaId: "bored_teen",
      personaName: "Bored Teen",
      archetype: "Zero tolerance for slow pacing or static frames",
      holdScore: Math.min(95, baseHold + (dur <= 48 ? 6 : -6)),
      predictedSwipeAwaySec: dur <= 48 ? Number((dur * 0.68).toFixed(1)) : 4.1,
      verdict: dur <= 48
        ? "Tight runtime & banner hook maintain momentum."
        : "Runtime feels sluggish past 45s without visual pattern interrupts.",
      fixSuggestion: "Add a B-roll zoom-punch every 4–6 seconds.",
    },
    {
      personaId: "competitor_snob",
      personaName: "Competitor Snob",
      archetype: "Judges originality & detects recycled AI slop",
      holdScore: Math.min(94, baseHold + (clip.duplicateCrossPosts === 0 ? 5 : -10)),
      predictedSwipeAwaySec: Number((dur * 0.61).toFixed(1)),
      verdict:
        clip.duplicateCrossPosts === 0
          ? "Original angle avoids recycled-template fatigue."
          : "Feels close to syndicated duplicates — apply platform uniqueness crop.",
      fixSuggestion: "Add contrarian creator perspective in beat 2.",
    },
    {
      personaId: "dm_sharer",
      personaName: "DM Sharer",
      archetype: "Forwards high-utility breakdowns to friends ('Sends Per Reach')",
      holdScore: Math.min(98, baseHold + (hasNumberOrProof && hasClearCta ? 8 : -5)),
      predictedSwipeAwaySec: Number((dur * 0.88).toFixed(1)),
      verdict:
        hasNumberOrProof && hasClearCta
          ? "High save/DM shareability — checklist/value hook encourages forwards."
          : "Add a save-worthy checklist line so viewers DM it to peers.",
      fixSuggestion: "Include 'Send this to someone...' or keyword trigger CTA.",
    },
  ];

  const overallHoldScore = Math.round(
    personas.reduce((s, p) => s + p.holdScore, 0) / personas.length
  );
  const sendsPerReachScore = Math.min(
    99,
    Math.round((personas[4].holdScore * 0.6 + overallHoldScore * 0.4))
  );
  const predictedAvgSwipeAwaySec = Number(
    (personas.reduce((s, p) => s + p.predictedSwipeAwaySec, 0) / personas.length).toFixed(1)
  );
  const midClipCtaSec = Number((dur * 0.62).toFixed(1));
  const midClipCtaLine = `Comment "KIT" or grab the exact checklist at the link below (#ad).`;

  return {
    clipId: clip.id,
    overallHoldScore,
    sendsPerReachScore,
    predictedAvgSwipeAwaySec,
    midClipCtaSec,
    midClipCtaLine,
    euAiActArt50: evaluateEuAiActArt50(clip, hasAiVoiceover),
    personas,
    autoFixApplied: false,
    reflectionScoreAfterFix: null,
    analyzedAt: new Date().toISOString(),
  };
}

export async function runPersonaPanel(
  clipId: string,
  opts?: { autoFix?: boolean },
  actor: AuditActor = "user",
  userId?: string
): Promise<PersonaPanelResult> {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) {
    throw new Error("CLIP_NOT_FOUND");
  }

  const assets = db
    .select()
    .from(clipMediaAssets)
    .where(eq(clipMediaAssets.clipId, clipId))
    .all();
  const hasAiVoiceover = assets.some((a) => a.assetRole === "voiceover_wav");

  let result = buildPersonaScores(row, hasAiVoiceover);
  let reflectionScoreAfterFix: number | null = null;

  if (opts?.autoFix) {
    const reflection = await runGroundedReflection({
      domain: "hook",
      niche: row.niche,
      platform: row.sourcePlatform,
      topic: row.title,
      initialDraft:
        row.transcript ||
        `${row.title} — breakdown with proof and workflow steps.`,
      contextHint: `Include a concrete metric in the first 3 seconds, insert Mid-Clip Soft CTA at ${result.midClipCtaSec}s ("${result.midClipCtaLine}"), and include EU AI Act Art. 50 / #ad disclosure if synthetic.`,
    });
    reflectionScoreAfterFix = reflection.finalScore;

    let nextTranscript = reflection.finalOutput;
    if (!/comment|link|kit/i.test(nextTranscript)) {
      nextTranscript = `${nextTranscript}\n[${result.midClipCtaSec}s Mid-Clip Soft CTA] ${result.midClipCtaLine}`;
    }
    if (result.euAiActArt50.requiresAiLabel && !/eu ai act|ai-assisted/i.test(nextTranscript)) {
      nextTranscript = `${nextTranscript}\n[Disclosure] ${result.euAiActArt50.recommendedLabel} · #ad`;
    }

    const nextSeo = {
      ...(row.seoJson || {}),
      disclosure: result.euAiActArt50.requiresAiLabel
        ? `#ad · ${result.euAiActArt50.recommendedLabel}`
        : String((row.seoJson as Record<string, unknown> | null)?.disclosure || "#ad"),
      midClipCtaSec: result.midClipCtaSec,
      midClipCtaLine: result.midClipCtaLine,
    };

    const nextLayout = {
      ...(row.layoutJson || {}),
      hookBannerText:
        String((row.layoutJson as Record<string, unknown> | null)?.hookBannerText || "").trim() ||
        `PROOF: ${row.title.slice(0, 26).toUpperCase()}`,
      disclosureOverlayEnabled: true,
      disclosureOverlayText: "#ad · AI-assisted workflow",
    };

    const now = new Date().toISOString();
    db.update(clips)
      .set({
        transcript: nextTranscript,
        seoJson: nextSeo,
        layoutJson: nextLayout,
        updatedAt: now,
      })
      .where(eq(clips.id, clipId))
      .run();

    const updatedRow = db.select().from(clips).where(eq(clips.id, clipId)).get()!;
    result = buildPersonaScores(updatedRow, hasAiVoiceover);
    result.autoFixApplied = true;
    result.reflectionScoreAfterFix = reflectionScoreAfterFix;
  }

  db.update(clips)
    .set({
      seoJson: {
        ...(db.select().from(clips).where(eq(clips.id, clipId)).get()!.seoJson || {}),
        personaPanel: {
          overallHoldScore: result.overallHoldScore,
          sendsPerReachScore: result.sendsPerReachScore,
          midClipCtaSec: result.midClipCtaSec,
          euAiActCompliant: result.euAiActArt50.compliant,
          analyzedAt: result.analyzedAt,
        },
      },
      updatedAt: new Date().toISOString(),
    })
    .where(eq(clips.id, clipId))
    .run();

  writeAuditLog({
    actor,
    action: opts?.autoFix ? "persona_panel_autofixed" : "persona_panel_scored",
    entityType: "clip",
    entityId: clipId,
    status: "executed",
    details: {
      overallHoldScore: result.overallHoldScore,
      sendsPerReachScore: result.sendsPerReachScore,
      midClipCtaSec: result.midClipCtaSec,
      euAiActCompliant: result.euAiActArt50.compliant,
      autoFix: Boolean(opts?.autoFix),
      userId: userId ?? null,
    },
  });

  return result;
}
