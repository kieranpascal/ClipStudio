import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type { ClipMediaAssetRecord, ClipRecord } from "../../../shared/types";
import { db } from "../../db/client";
import { clipMediaAssets, clips } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

export function mapClipRow(row: typeof clips.$inferSelect): ClipRecord {
  return {
    id: row.id,
    contentFormat: row.contentFormat as ClipRecord["contentFormat"],
    sourcePlatform: row.sourcePlatform,
    sourceUrl: row.sourceUrl,
    title: row.title,
    gameCategory: row.gameCategory,
    niche: row.niche,
    streamerName: row.streamerName,
    streamerHandle: row.streamerHandle,
    views: row.views,
    channelBaselineViews: row.channelBaselineViews,
    outlierMultiplier: row.outlierMultiplier,
    durationSec: row.durationSec,
    duplicateCrossPosts: row.duplicateCrossPosts,
    gameplayThumbnail: row.gameplayThumbnail,
    facecamThumbnail: row.facecamThumbnail,
    transcript: row.transcript,
    isFaceless: row.isFaceless,
    facelessStyle: row.facelessStyle,
    qaStatus: row.qaStatus as ClipRecord["qaStatus"],
    qaResult: row.qaResultJson ?? null,
    clipHealth: row.clipHealthJson ?? null,
    hookGrade: row.hookGradeJson ?? null,
    layout: row.layoutJson ?? null,
    captions: row.captionsJson ?? null,
    carouselSlides: row.carouselSlidesJson ?? null,
    sfxCues: row.sfxCuesJson ?? null,
    brollCues: row.brollCuesJson ?? null,
    hookVariants: row.hookVariantsJson ?? null,
    localizations: row.localizationsJson ?? null,
    activeLocale: row.activeLocale,
    reviewNotes: row.reviewNotesJson ?? null,
    seo: row.seoJson ?? null,
    complianceFlags: row.complianceFlagsJson ?? null,
    trialReelGroupId: row.trialReelGroupId,
    parentClipId: row.parentClipId ?? null,
    variantLabel: row.variantLabel ?? null,
    tags: Array.isArray(row.tagsJson) ? row.tagsJson : [],
    assignedChannelId: row.assignedChannelId,
    publishStatus: row.publishStatus as ClipRecord["publishStatus"],
    scheduledFor: row.scheduledFor,
    publishedAt: row.publishedAt,
    publishedMetrics: row.publishedMetricsJson ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function mapAssetRow(row: typeof clipMediaAssets.$inferSelect): ClipMediaAssetRecord {
  return {
    id: row.id,
    clipId: row.clipId,
    assetRole: row.assetRole as ClipMediaAssetRecord["assetRole"],
    title: row.title,
    filePath: row.filePath,
    sourceUrl: row.sourceUrl,
    license: row.license,
    niche: row.niche,
    metadata: row.metadataJson ?? null,
    createdAt: row.createdAt,
  };
}

export function listClips(filters?: {
  format?: string;
  qaStatus?: string;
  niche?: string;
  search?: string;
}): ClipRecord[] {
  let rows = db.select().from(clips).orderBy(desc(clips.updatedAt)).all().map(mapClipRow);
  if (filters?.format && filters.format !== "all") {
    rows = rows.filter((c) => c.contentFormat === filters.format);
  }
  if (filters?.qaStatus && filters.qaStatus !== "all") {
    rows = rows.filter((c) => c.qaStatus === filters.qaStatus);
  }
  if (filters?.niche && filters.niche !== "all") {
    rows = rows.filter((c) => c.niche === filters.niche);
  }
  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    rows = rows.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.transcript || "").toLowerCase().includes(q) ||
        (c.streamerName || "").toLowerCase().includes(q)
    );
  }
  return rows;
}

export function getClipWithAssets(clipId: string): {
  clip: ClipRecord;
  assets: ClipMediaAssetRecord[];
} | null {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) return null;
  const assets = db
    .select()
    .from(clipMediaAssets)
    .where(eq(clipMediaAssets.clipId, clipId))
    .orderBy(desc(clipMediaAssets.createdAt))
    .all()
    .map(mapAssetRow);
  return { clip: mapClipRow(row), assets };
}

export function createClipRecord(
  input: {
    title: string;
    contentFormat?: "short_video" | "carousel_4x5" | "long_form";
    sourcePlatform?: string;
    sourceUrl?: string;
    niche?: string;
    gameCategory?: string;
    streamerName?: string;
    streamerHandle?: string;
    durationSec?: number;
    transcript?: string;
    hookBannerText?: string;
    template?: string;
  },
  userId?: string
): ClipRecord {
  const now = new Date().toISOString();
  const id = `clip_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const durationSec = Number(input.durationSec ?? 36);
  const banner = (input.hookBannerText || input.title.slice(0, 34)).toUpperCase();
  const transcript =
    input.transcript?.trim() ||
    `${input.title} — 3-second retention cold open, workflow proof, and CTA.`;

  db.insert(clips)
    .values({
      id,
      contentFormat: input.contentFormat ?? "short_video",
      sourcePlatform: input.sourcePlatform ?? "YouTube Shorts",
      sourceUrl: input.sourceUrl ?? null,
      title: input.title,
      gameCategory: input.gameCategory ?? null,
      niche: input.niche ?? "tech-ai",
      streamerName: input.streamerName ?? "ClipStudio Creator",
      streamerHandle: input.streamerHandle ?? "@clipstudio",
      views: 0,
      durationSec,
      transcript,
      qaStatus: "pending",
      publishStatus: "draft",
      activeLocale: "en",
      layoutJson: {
        template: input.template ?? "split-stack",
        aspectRatio: "9:16",
        facecamHeightPercent: 36,
        sourceFacecamRect: { x: 0.72, y: 0.05, w: 0.24, h: 0.32 },
        sourceGameplayRect: { x: 0.12, y: 0.05, w: 0.76, h: 0.9 },
        captionStyle: "kinetic-highlight",
        captionFont: "jakarta",
        captionHighlightColor: "#E1392B",
        captionAutoEmoji: false,
        showHookBanner: true,
        hookBannerText: banner,
        hookBannerPosition: "top",
        hookStartSec: 0,
        hookDurationSec: 3.5,
        prependPeakHook: false,
        watermarkHandle: "@clipstudio",
        watermarkOpacity: 0.65,
        targetLufs: -14,
        truePeakDb: -1.0,
        autoShiftCollisionMargin: true,
      },
      captionsJson: [
        { id: "cap_1", startSec: 0, endSec: 3.2, text: banner, emphasisWord: banner.split(" ")[0] },
        { id: "cap_2", startSec: 3.2, endSec: Math.min(durationSec, 14), text: transcript.slice(0, 72) },
      ],
      createdAt: now,
      updatedAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "clip_created",
    entityType: "clip",
    entityId: id,
    status: "executed",
    details: { title: input.title, userId: userId ?? null },
  });

  return mapClipRow(db.select().from(clips).where(eq(clips.id, id)).get()!);
}

export function updateClipRecord(
  clipId: string,
  patch: Record<string, unknown>
): ClipRecord | null {
  const existing = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!existing) return null;

  const now = new Date().toISOString();
  db.update(clips)
    .set({
      ...(typeof patch.title === "string" ? { title: patch.title } : {}),
      ...(typeof patch.sourcePlatform === "string" ? { sourcePlatform: patch.sourcePlatform } : {}),
      ...(typeof patch.niche === "string" ? { niche: patch.niche } : {}),
      ...(typeof patch.durationSec === "number" ? { durationSec: patch.durationSec } : {}),
      ...(typeof patch.transcript === "string" ? { transcript: patch.transcript } : {}),
      ...(typeof patch.qaStatus === "string" ? { qaStatus: patch.qaStatus } : {}),
      ...(typeof patch.publishStatus === "string" ? { publishStatus: patch.publishStatus } : {}),
      ...(typeof patch.activeLocale === "string" ? { activeLocale: patch.activeLocale } : {}),
      ...(patch.layout && typeof patch.layout === "object"
        ? { layoutJson: { ...(existing.layoutJson || {}), ...(patch.layout as Record<string, unknown>) } }
        : {}),
      ...(Array.isArray(patch.captions) ? { captionsJson: patch.captions } : {}),
      ...(Array.isArray(patch.sfxCues) ? { sfxCuesJson: patch.sfxCues } : {}),
      ...(Array.isArray(patch.brollCues) ? { brollCuesJson: patch.brollCues } : {}),
      ...(Array.isArray(patch.carouselSlides) ? { carouselSlidesJson: patch.carouselSlides } : {}),
      ...(Array.isArray(patch.reviewNotes) ? { reviewNotesJson: patch.reviewNotes } : {}),
      ...(Array.isArray(patch.tags) ? { tagsJson: patch.tags } : {}),
      ...(typeof patch.variantLabel === "string" ? { variantLabel: patch.variantLabel } : {}),
      ...(patch.seo && typeof patch.seo === "object"
        ? { seoJson: { ...(existing.seoJson || {}), ...(patch.seo as Record<string, unknown>) } }
        : {}),
      updatedAt: now,
    })
    .where(eq(clips.id, clipId))
    .run();

  return mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!);
}

export function deleteClipRecord(clipId: string): boolean {
  const res = db.delete(clips).where(eq(clips.id, clipId)).run();
  return res.changes > 0;
}

export function applyBatchTemplateToClips(input: {
  clipIds: string[];
  template: string;
  captionStyle: string;
  captionFont: string;
  captionHighlightColor: string;
  captionAutoEmoji: boolean;
  hookBannerPosition: string;
  watermarkHandle?: string;
}): { updatedCount: number; clips: ClipRecord[] } {
  const updated: ClipRecord[] = [];
  const now = new Date().toISOString();

  for (const id of input.clipIds) {
    const existing = db.select().from(clips).where(eq(clips.id, id)).get();
    if (!existing) continue;
    const nextLayout = {
      ...(existing.layoutJson || {}),
      template: input.template,
      captionStyle: input.captionStyle,
      captionFont: input.captionFont,
      captionHighlightColor: input.captionHighlightColor,
      captionAutoEmoji: input.captionAutoEmoji,
      hookBannerPosition: input.hookBannerPosition,
      ...(input.watermarkHandle !== undefined ? { watermarkHandle: input.watermarkHandle } : {}),
    };
    db.update(clips)
      .set({ layoutJson: nextLayout, updatedAt: now })
      .where(eq(clips.id, id))
      .run();
    updated.push(mapClipRow(db.select().from(clips).where(eq(clips.id, id)).get()!));
  }

  return { updatedCount: updated.length, clips: updated };
}
