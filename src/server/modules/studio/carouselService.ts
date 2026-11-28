import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  CarouselExportResult,
  CarouselPreset,
  CarouselSlide,
  ClipRecord,
} from "../../../shared/types";
import { compilePlaybookPrompt } from "../../ai/promptCompiler";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import { clips } from "../../db/schema";
import { exportCarouselAssets } from "../../render/carouselRenderer";
import { writeAuditLog } from "../auth/audit";
import { mapClipRow } from "../clips/service";

export function listCarousels(): ClipRecord[] {
  return db
    .select()
    .from(clips)
    .where(eq(clips.contentFormat, "carousel_4x5"))
    .orderBy(desc(clips.updatedAt))
    .all()
    .map(mapClipRow);
}

export async function generateCarouselDeck(
  input: {
    topic: string;
    niche?: string;
    preset?: CarouselPreset;
    slideCount?: number;
    ctaText?: string;
    handle?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<{ clip: ClipRecord; slides: CarouselSlide[]; provider: string }> {
  const niche = input.niche || "tech-ai";
  const preset: CarouselPreset = input.preset || "data_card";
  const slideCount = Math.max(5, Math.min(10, input.slideCount ?? 6));
  const handle = input.handle || "@clipstudio";
  const ctaText =
    input.ctaText || "Save this carousel for later & tap the link in bio (#ad)";

  const compiled = compilePlaybookPrompt({
    domain: "carousel",
    niche,
    platform: "Instagram Reels",
  });

  const fallbackSlides: CarouselSlide[] = Array.from({ length: slideCount }, (_, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === slideCount - 1;
    if (isFirst) {
      return {
        id: `sld_1_${crypto.randomBytes(2).toString("hex")}`,
        index: 1,
        eyebrow: `${niche.toUpperCase()} PLAYBOOK`,
        headline: input.topic.slice(0, 70),
        body: `Swipe through ${slideCount - 1} tactical steps to raise saves and bio clicks.`,
        footerNote: `${handle} · Swipe →`,
        accentColor: "#E1392B",
        isCtaSlide: false,
      };
    }
    if (isLast) {
      return {
        id: `sld_${slideCount}_${crypto.randomBytes(2).toString("hex")}`,
        index: slideCount,
        eyebrow: "SAVE FOR LATER",
        headline: "Keep This Checklist Handy",
        body: ctaText,
        footerNote: `${handle} · Bookmark & Share`,
        accentColor: "#10B981",
        isCtaSlide: true,
      };
    }
    return {
      id: `sld_${idx + 1}_${crypto.randomBytes(2).toString("hex")}`,
      index: idx + 1,
      eyebrow: `STEP 0${idx}`,
      headline: `Framework Point #${idx}: ${input.topic.slice(0, 36)}`,
      body: `Replace vague filler with concrete ${niche} numbers, crisp visual contrast, and zero clutter.`,
      footerNote: handle,
      accentColor: "#E1392B",
      isCtaSlide: false,
    };
  });

  const ai = await generateCopilotCompletion({
    systemPrompt: `Create a ${slideCount}-slide 4:5 (1080x1350) Instagram/TikTok photo carousel in "${preset}" visual format. Final slide MUST be a save-for-later CTA. Return ONLY JSON { "slides": [...] }.\n${compiled.compiledText}`,
    userPrompt: `Topic: ${input.topic} | Niche: ${niche} | CTA: ${ctaText}`,
    fallbackText: JSON.stringify({ slides: fallbackSlides }),
  });

  let slides = fallbackSlides;
  const match = ai.text.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const parsed = JSON.parse(match[0]) as { slides?: Array<Partial<CarouselSlide>> };
      if (Array.isArray(parsed.slides) && parsed.slides.length >= 5) {
        slides = parsed.slides.slice(0, 10).map((s, idx, arr) => ({
          id: s.id || `sld_${idx + 1}_${crypto.randomBytes(2).toString("hex")}`,
          index: idx + 1,
          eyebrow: s.eyebrow || fallbackSlides[Math.min(idx, fallbackSlides.length - 1)].eyebrow,
          headline:
            s.headline || fallbackSlides[Math.min(idx, fallbackSlides.length - 1)].headline,
          body: s.body || fallbackSlides[Math.min(idx, fallbackSlides.length - 1)].body,
          footerNote: s.footerNote || handle,
          accentColor: s.accentColor || (idx === arr.length - 1 ? "#10B981" : "#E1392B"),
          isCtaSlide: idx === arr.length - 1 ? true : Boolean(s.isCtaSlide),
        }));
      }
    } catch {
      slides = fallbackSlides;
    }
  }

  const now = new Date().toISOString();
  const clipId = `car_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  db.insert(clips)
    .values({
      id: clipId,
      contentFormat: "carousel_4x5",
      sourcePlatform: "Instagram Reels",
      title: input.topic,
      niche,
      streamerHandle: handle,
      durationSec: slides.length * 2.5,
      transcript: slides.map((s) => `${s.headline}: ${s.body}`).join("\n"),
      qaStatus: "approved",
      publishStatus: "draft",
      activeLocale: "en",
      carouselSlidesJson: slides,
      layoutJson: {
        template: "blurred-backdrop",
        aspectRatio: "4:5",
        carouselPreset: preset,
        watermarkHandle: handle,
        disclosureOverlayEnabled: true,
        disclosureOverlayText: "#ad · Save & Check Bio",
      },
      createdAt: now,
      updatedAt: now,
    })
    .run();

  writeAuditLog({
    actor,
    action: "carousel_generated",
    entityType: "clip",
    entityId: clipId,
    status: "executed",
    details: { preset, slideCount: slides.length, provider: ai.provider, userId: userId ?? null },
  });

  return {
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!),
    slides,
    provider: ai.provider,
  };
}

export function updateCarouselDeck(
  clipId: string,
  patch: { title?: string; preset?: CarouselPreset; slides: CarouselSlide[] }
): ClipRecord | null {
  const existing = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!existing) return null;

  const now = new Date().toISOString();
  const normalized = patch.slides.map((s, idx) => ({ ...s, index: idx + 1 }));

  db.update(clips)
    .set({
      ...(patch.title ? { title: patch.title } : {}),
      carouselSlidesJson: normalized,
      layoutJson: {
        ...(existing.layoutJson || {}),
        ...(patch.preset ? { carouselPreset: patch.preset } : {}),
      },
      updatedAt: now,
    })
    .where(eq(clips.id, clipId))
    .run();

  return mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!);
}

export async function exportCarouselDeck(
  clipId: string,
  opts: { preset?: CarouselPreset; exportSlideshowMp4?: boolean; secondsPerSlide?: number }
): Promise<CarouselExportResult> {
  return exportCarouselAssets({
    clipId,
    preset: opts.preset,
    exportSlideshowMp4: opts.exportSlideshowMp4,
    secondsPerSlide: opts.secondsPerSlide,
  });
}
