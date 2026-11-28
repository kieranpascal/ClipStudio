import { eq } from "drizzle-orm";
import type {
  AuditActor,
  ClipHealthScore,
  ClipRecord,
  HookGradeResult,
} from "../../../shared/types";
import { compilePlaybookPrompt } from "../../ai/promptCompiler";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import { clipMediaAssets, clips } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { mapClipRow } from "../clips/service";

function extractJsonObject<T>(rawText: string): T | null {
  const match = rawText.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]) as T;
  } catch {
    return null;
  }
}

function clampScore(value: unknown, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.max(45, Math.min(99, Math.round(num)));
}

function scoreToLetter(score: number): ClipHealthScore["grade"] {
  if (score >= 93) return "A+";
  if (score >= 86) return "A";
  if (score >= 78) return "B+";
  if (score >= 68) return "B";
  return "C";
}

export function calculateClipHealth(
  clipId: string,
  actor: AuditActor = "user",
  userId?: string
): { clip: ClipRecord; clipHealth: ClipHealthScore } {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) {
    throw new Error(`Clip "${clipId}" not found.`);
  }

  const assets = db
    .select()
    .from(clipMediaAssets)
    .where(eq(clipMediaAssets.clipId, clipId))
    .all();

  const layout = (row.layoutJson || {}) as Record<string, unknown>;
  const seo = (row.seoJson || {}) as Record<string, unknown>;
  const captions = Array.isArray(row.captionsJson) ? row.captionsJson : [];
  const hookVariants = Array.isArray(row.hookVariantsJson) ? row.hookVariantsJson : [];
  const existingHookScore =
    typeof (row.hookGradeJson as Record<string, unknown> | null)?.overallScore === "number"
      ? Number((row.hookGradeJson as Record<string, unknown>).overallScore)
      : null;

  const hasBanner = Boolean(layout.showHookBanner !== false && layout.hookBannerText);
  const hookPillar = existingHookScore
    ? clampScore(existingHookScore, 78)
    : Math.min(
        96,
        66 + (hasBanner ? 12 : 0) + (hookVariants.length >= 2 ? 10 : 0) + (row.transcript ? 6 : 0)
      );

  const dur = Number(row.durationSec || 30);
  const optimalPacingDur = (dur >= 22 && dur <= 58) || (dur >= 65 && dur <= 90);
  const hasVoAsset = assets.some((a) => a.assetRole === "voiceover_wav");
  const hasRenderAsset = assets.some((a) => a.assetRole === "rendered_mp4");
  const pacingPillar = Math.min(
    97,
    64 +
      (optimalPacingDur ? 12 : 4) +
      (captions.length >= 2 ? 10 : 2) +
      (hasVoAsset ? 6 : 0) +
      (hasRenderAsset ? 4 : 0)
  );

  const hasDisclosure =
    Boolean(layout.disclosureOverlayEnabled) ||
    Boolean(seo.disclosure) ||
    /#ad\b|#affiliate\b/i.test(String(seo.caption || ""));
  const monetizationPillar = Math.min(
    97,
    62 +
      (hasDisclosure ? 16 : 0) +
      (row.niche ? 8 : 0) +
      (row.sourcePlatform ? 6 : 0) +
      (row.qaStatus === "approved" || row.qaStatus === "passed" ? 5 : 0)
  );

  const overallScore = Math.round(
    hookPillar * 0.4 + pacingPillar * 0.35 + monetizationPillar * 0.25
  );
  const now = new Date().toISOString();

  const clipHealth: ClipHealthScore = {
    overallScore,
    overall: overallScore,
    grade: scoreToLetter(overallScore),
    hookPillar,
    pacingPillar,
    monetizationPillar,
    engagementParity: hookPillar,
    audioVideoSync: hasVoAsset || hasRenderAsset ? 95 : 86,
    metadataCompleteness: monetizationPillar,
    summary: `3-Pillar Health ${overallScore}/100 (Hook ${hookPillar} · Pacing ${pacingPillar} · Monetization ${monetizationPillar}).`,
    recommendedAction: !hasDisclosure
      ? "Enable UK ASA / FTC #ad disclosure to maximize monetization compliance."
      : hookVariants.length < 3
        ? "Generate 3 visually & audio-distinct Trial Reel hooks."
        : "Ready for local FFmpeg render and split-test publishing.",
    scoredAt: now,
  };

  db.update(clips)
    .set({
      clipHealthJson: clipHealth as unknown as Record<string, unknown>,
      updatedAt: now,
    })
    .where(eq(clips.id, clipId))
    .run();

  writeAuditLog({
    actor,
    action: "clip_health_scored",
    entityType: "clip",
    entityId: clipId,
    status: "executed",
    details: { overallScore, hookPillar, pacingPillar, monetizationPillar, userId: userId ?? null },
  });

  const updated = db.select().from(clips).where(eq(clips.id, clipId)).get()!;
  return { clip: mapClipRow(updated), clipHealth };
}

export async function gradeClipHook(
  clipId: string,
  actor: AuditActor = "user",
  userId?: string
): Promise<{
  clip: ClipRecord;
  overallScore: number;
  score: number;
  grade: HookGradeResult;
  hookGrade: HookGradeResult;
  clipHealth: ClipHealthScore;
}> {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) {
    throw new Error(`Clip "${clipId}" not found.`);
  }

  const compiled = compilePlaybookPrompt({
    domain: "hook",
    niche: row.niche,
    platform: row.sourcePlatform,
  });

  const layout = (row.layoutJson || {}) as Record<string, unknown>;
  const banner = String(layout.hookBannerText || row.title || "");
  const transcript = String(row.transcript || row.title || "");
  const dur = Math.max(10, Number(row.durationSec || 30));

  const hasNumber = /\d/.test(`${banner} ${transcript}`);
  const hasCuriosity = /\b(why|stop|secret|how|mistake|proof|before|never)\b/i.test(
    `${banner} ${transcript}`
  );
  const fallbackCuriosity = Math.min(96, 70 + (hasNumber ? 12 : 4) + (hasCuriosity ? 10 : 2));
  const fallbackArc = Math.min(95, 68 + (transcript.length > 40 ? 15 : 5));
  const fallbackPacing = Math.min(94, 72 + (dur <= 58 ? 14 : 6));
  const fallbackCaption = Math.min(
    95,
    68 + (Array.isArray(row.captionsJson) && row.captionsJson.length >= 2 ? 18 : 6)
  );
  const fallbackOverall = Math.round(
    (fallbackCuriosity + fallbackArc + fallbackPacing + fallbackCaption) / 4
  );

  const fallbackPayload = {
    overallScore: fallbackOverall,
    curiosityScore: fallbackCuriosity,
    storyArcScore: fallbackArc,
    pacingScore: fallbackPacing,
    captionScore: fallbackCaption,
    verdict: `Strong ${row.sourcePlatform} opening with ${hasNumber ? "concrete numeric proof" : "clear setup"} (${fallbackOverall}/100).`,
    fixSummary: hasNumber
      ? "Lead frame 0.0s with the metric card and cut intro breath."
      : "Inject a concrete metric or timeframe in the first 6 words.",
    suggestedHookStartSec: 0,
    suggestedHookBanner: banner.slice(0, 34).toUpperCase() || "STOP GUESSING RETENTION",
    retentionCurve: [
      { sec: 0, retentionPct: 100, note: "Cold open" },
      { sec: 3, retentionPct: Math.max(72, fallbackCuriosity - 4), note: "3s hook hold" },
      { sec: Math.round(dur * 0.5), retentionPct: Math.max(58, fallbackPacing - 12), note: "Mid proof" },
      { sec: Math.round(dur), retentionPct: Math.max(48, fallbackArc - 18), note: "CTA payoff" },
    ],
  };

  const ai = await generateCopilotCompletion({
    systemPrompt: `Grade this short-form clip's 0-3s hook and story arc. Return ONLY JSON.\n${compiled.compiledText}`,
    userPrompt: `Title: ${row.title}\nPlatform: ${row.sourcePlatform}\nDuration: ${dur}s\nBanner: ${banner}\nTranscript: ${transcript}`,
    fallbackText: JSON.stringify(fallbackPayload),
  });

  const parsed = extractJsonObject<Record<string, unknown>>(ai.text) || {};
  const curiosityScore = clampScore(parsed.curiosityScore, fallbackCuriosity);
  const storyArcScore = clampScore(parsed.storyArcScore, fallbackArc);
  const pacingScore = clampScore(parsed.pacingScore, fallbackPacing);
  const captionScore = clampScore(parsed.captionScore, fallbackCaption);
  const computedAvg = Math.round(
    (curiosityScore + storyArcScore + pacingScore + captionScore) / 4
  );
  const overallScore = clampScore(parsed.overallScore, computedAvg);
  const now = new Date().toISOString();

  const grade: HookGradeResult = {
    overallScore,
    score: overallScore,
    curiosityScore,
    storyArcScore,
    pacingScore,
    captionScore,
    verdict:
      typeof parsed.verdict === "string" && parsed.verdict.trim()
        ? parsed.verdict.trim()
        : fallbackPayload.verdict,
    fixSummary:
      typeof parsed.fixSummary === "string" && parsed.fixSummary.trim()
        ? parsed.fixSummary.trim()
        : fallbackPayload.fixSummary,
    suggestedHookStartSec: Number(parsed.suggestedHookStartSec ?? 0) || 0,
    suggestedHookBanner: String(
      parsed.suggestedHookBanner || fallbackPayload.suggestedHookBanner
    )
      .toUpperCase()
      .slice(0, 36),
    retentionCurve: Array.isArray(parsed.retentionCurve) && parsed.retentionCurve.length >= 3
      ? parsed.retentionCurve.map((pt: any) => ({
          sec: Math.max(0, Math.round(Number(pt?.sec) || 0)),
          retentionPct: clampScore(pt?.retentionPct, 70),
          ...(pt?.note ? { note: String(pt.note) } : {}),
        }))
      : fallbackPayload.retentionCurve,
    gradedAt: now,
  };

  db.update(clips)
    .set({
      hookGradeJson: grade as unknown as Record<string, unknown>,
      updatedAt: now,
    })
    .where(eq(clips.id, clipId))
    .run();

  const healthRes = calculateClipHealth(clipId, actor, userId);

  writeAuditLog({
    actor,
    action: "clip_hook_graded",
    entityType: "clip",
    entityId: clipId,
    status: "executed",
    details: { overallScore, provider: ai.provider, userId: userId ?? null },
  });

  // Return overallScore consistently at root AND nested grade/hookGrade (fixes V1 0/100 toast bug)
  return {
    clip: healthRes.clip,
    overallScore,
    score: overallScore,
    grade,
    hookGrade: grade,
    clipHealth: healthRes.clipHealth,
  };
}

export function runClipQaAudit(
  clipId: string,
  actor: AuditActor = "user",
  userId?: string
): { clip: ClipRecord; qaResult: Record<string, unknown> } {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) {
    throw new Error(`Clip "${clipId}" not found.`);
  }

  const layout = (row.layoutJson || {}) as Record<string, unknown>;
  const captions = Array.isArray(row.captionsJson) ? row.captionsJson : [];
  const checks = [
    { id: "captions", passed: captions.length > 0, detail: `${captions.length} caption block(s)` },
    { id: "banner", passed: Boolean(layout.hookBannerText), detail: String(layout.hookBannerText || "Missing banner") },
    { id: "duration", passed: row.durationSec >= 10 && row.durationSec <= 180, detail: `${row.durationSec}s` },
  ];
  const passedCount = checks.filter((c) => c.passed).length;
  const qaStatus = passedCount === checks.length ? "approved" : "review";
  const now = new Date().toISOString();

  const qaResult = {
    passed: qaStatus === "approved",
    qaStatus,
    checks,
    dmcaAudioSafe: Boolean(layout.isolateVocalsDmca !== false),
    checkedAt: now,
  };

  db.update(clips)
    .set({ qaStatus, qaResultJson: qaResult, updatedAt: now })
    .where(eq(clips.id, clipId))
    .run();

  writeAuditLog({
    actor,
    action: "clip_qa_audited",
    entityType: "clip",
    entityId: clipId,
    status: "executed",
    details: { qaStatus, userId: userId ?? null },
  });

  return {
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!),
    qaResult,
  };
}
