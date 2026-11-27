import { desc } from "drizzle-orm";
import { Router } from "express";
import type { ClipRecord } from "../../../shared/types";
import { db } from "../../db/client";
import { clips } from "../../db/schema";
import { sendOk } from "../../middleware/validate";

function mapClipRow(row: typeof clips.$inferSelect): ClipRecord {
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
    assignedChannelId: row.assignedChannelId,
    publishStatus: row.publishStatus as ClipRecord["publishStatus"],
    scheduledFor: row.scheduledFor,
    publishedAt: row.publishedAt,
    publishedMetrics: row.publishedMetricsJson ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function createClipsRouter(): Router {
  const router = Router();

  router.get("/", (_req, res) => {
    const rows = db
      .select()
      .from(clips)
      .orderBy(desc(clips.updatedAt))
      .all()
      .map(mapClipRow);

    sendOk(res, {
      clips: rows,
      total: rows.length,
    });
  });

  return router;
}
