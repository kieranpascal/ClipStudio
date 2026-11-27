import fs from "node:fs";
import path from "node:path";
import { db as defaultDb, type ClipStudioDb } from "./client";
import {
  asArray,
  asRecord,
  importV1SignalsAndAssets,
  stableId,
} from "./importV1Extras";
import {
  affiliateOffers,
  auditLogs,
  clips,
  landingPages,
  longFormBlueprints,
  vodSessions,
  workspaceConfig,
} from "./schema";

export interface V1ImportReport {
  pipelineConfigFound: boolean;
  workspaceJsonFound: boolean;
  inserted: {
    configKeys: number;
    clips: number;
    vodSessions: number;
    affiliateOffers: number;
    landingPages: number;
    longFormBlueprints: number;
    researchSignals: number;
    sponsors: number;
    savedAssets: number;
    playbookRules: number;
  };
}

function readJsonIfExists<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
  } catch {
    return null;
  }
}

export function importV1Data(
  dbInstance: ClipStudioDb = defaultDb,
  options?: { rootDir?: string; dataDir?: string }
): V1ImportReport {
  const rootDir = options?.rootDir || process.cwd();
  const dataDir = options?.dataDir || path.join(rootDir, "data");
  const pipelineConfigFile = path.join(rootDir, "pipeline.config.json");
  const workspaceFile = path.join(dataDir, "workspace.json");

  const pipelineConfig = readJsonIfExists<Record<string, unknown>>(pipelineConfigFile);
  const workspace = readJsonIfExists<Record<string, unknown>>(workspaceFile);
  const now = new Date().toISOString();

  const report: V1ImportReport = {
    pipelineConfigFound: Boolean(pipelineConfig),
    workspaceJsonFound: Boolean(workspace),
    inserted: {
      configKeys: 0,
      clips: 0,
      vodSessions: 0,
      affiliateOffers: 0,
      landingPages: 0,
      longFormBlueprints: 0,
      researchSignals: 0,
      sponsors: 0,
      savedAssets: 0,
      playbookRules: 0,
    },
  };

  if (!pipelineConfig && !workspace) {
    return report;
  }

  dbInstance.transaction((tx) => {
    const insertConfigKey = (key: string, value: unknown) => {
      if (value === undefined || value === null) return;
      const res = tx
        .insert(workspaceConfig)
        .values({ key, valueJson: value, updatedAt: now })
        .onConflictDoNothing()
        .run();
      report.inserted.configKeys += res.changes;
    };

    const activeConfig = asRecord(workspace?.config) || pipelineConfig;
    if (activeConfig) {
      insertConfigKey("pipeline", activeConfig);
      if (activeConfig.hotkeys) insertConfigKey("hotkeys", activeConfig.hotkeys);
      if (activeConfig.slangDictionary) insertConfigKey("slang_dictionary", activeConfig.slangDictionary);
      if (activeConfig.channelFleet) insertConfigKey("channel_fleet", activeConfig.channelFleet);
      if (activeConfig.syndicationRules) insertConfigKey("syndication_rules", activeConfig.syndicationRules);
      if (activeConfig.brandPresets) insertConfigKey("brand_presets", activeConfig.brandPresets);
      if (activeConfig.aiDirector) insertConfigKey("ai_director_policy", activeConfig.aiDirector);
      if (activeConfig.localLlm) insertConfigKey("compute_routing", activeConfig.localLlm);
    }

    if (!workspace) return;
    if (workspace.computeRouting) insertConfigKey("compute_routing", workspace.computeRouting);
    if (workspace.remoteBridge) insertConfigKey("remote_bridge", workspace.remoteBridge);

    const importedClipIds = new Set<string>();
    for (const raw of asArray<Record<string, unknown>>(workspace.clips)) {
      const id = String(raw.id || stableId("clip", JSON.stringify(raw)));
      importedClipIds.add(id);
      const res = tx
        .insert(clips)
        .values({
          id,
          contentFormat: "short_video",
          sourcePlatform: String(raw.sourcePlatform || "Twitch"),
          sourceUrl: raw.sourceUrl ? String(raw.sourceUrl) : null,
          title: String(raw.title || "Untitled Clip"),
          gameCategory: raw.gameCategory ? String(raw.gameCategory) : null,
          niche: raw.niche ? String(raw.niche) : null,
          streamerName: raw.streamerName ? String(raw.streamerName) : null,
          streamerHandle: raw.streamerHandle ? String(raw.streamerHandle) : null,
          views: Number(raw.views || 0),
          channelBaselineViews: raw.channelBaselineViews != null ? Number(raw.channelBaselineViews) : null,
          outlierMultiplier: raw.outlierMultiplier != null ? Number(raw.outlierMultiplier) : null,
          durationSec: Number(raw.durationSec || 30),
          duplicateCrossPosts: Number(raw.duplicateCrossPosts || 0),
          gameplayThumbnail: raw.gameplayThumbnail ? String(raw.gameplayThumbnail) : null,
          facecamThumbnail: raw.facecamThumbnail ? String(raw.facecamThumbnail) : null,
          transcript: raw.transcript ? String(raw.transcript) : null,
          isFaceless: Boolean(raw.isFaceless),
          facelessStyle: raw.facelessStyle ? String(raw.facelessStyle) : null,
          qaStatus: String(raw.qaStatus || "pending"),
          qaResultJson: asRecord(raw.qaResult),
          clipHealthJson: asRecord(raw.clipHealth),
          hookGradeJson: asRecord(raw.hookGrade),
          layoutJson: asRecord(raw.layout),
          captionsJson: Array.isArray(raw.captions) ? raw.captions : null,
          carouselSlidesJson: null,
          sfxCuesJson: Array.isArray(raw.sfxCues) ? raw.sfxCues : null,
          brollCuesJson: Array.isArray(raw.brollCues) ? raw.brollCues : null,
          hookVariantsJson: Array.isArray(raw.hookVariants) ? raw.hookVariants : null,
          localizationsJson: asRecord(raw.localizations),
          activeLocale: String(raw.activeLocale || "en"),
          reviewNotesJson: Array.isArray(raw.reviewNotes) ? raw.reviewNotes : null,
          seoJson: asRecord(raw.seo),
          complianceFlagsJson: null,
          trialReelGroupId: null,
          assignedChannelId: raw.assignedChannelId ? String(raw.assignedChannelId) : null,
          publishStatus: String(raw.publishStatus || "draft"),
          scheduledFor: raw.scheduledFor ? String(raw.scheduledFor) : null,
          publishedAt: raw.publishedAt ? String(raw.publishedAt) : null,
          publishedMetricsJson: asRecord(raw.publishedMetrics),
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing()
        .run();
      report.inserted.clips += res.changes;
    }

    for (const raw of asArray<Record<string, unknown>>(workspace.vodSessions)) {
      const id = String(raw.id || stableId("vod", String(raw.title || now)));
      const res = tx
        .insert(vodSessions)
        .values({
          id,
          title: String(raw.title || "VOD Session"),
          streamerName: raw.streamerName ? String(raw.streamerName) : null,
          streamerHandle: raw.streamerHandle ? String(raw.streamerHandle) : null,
          sourceUrl: raw.sourceUrl ? String(raw.sourceUrl) : null,
          gameCategory: raw.gameCategory ? String(raw.gameCategory) : null,
          durationSec: Number(raw.durationSec || 0),
          transcript: raw.transcript ? String(raw.transcript) : null,
          energySeriesJson: Array.isArray(raw.energySeries) ? raw.energySeries : null,
          momentsJson: Array.isArray(raw.moments) ? raw.moments : null,
          createdAt: now,
        })
        .onConflictDoNothing()
        .run();
      report.inserted.vodSessions += res.changes;
    }

    const importedOfferIds = new Set<string>();
    for (const raw of asArray<Record<string, unknown>>(workspace.affiliateOffers)) {
      const id = String(raw.id || stableId("off", String(raw.partnerName || raw.offerHook || now)));
      importedOfferIds.add(id);
      const res = tx
        .insert(affiliateOffers)
        .values({
          id,
          partnerName: String(raw.partnerName || "Partner Offer"),
          niche: raw.niche ? String(raw.niche) : null,
          track: "evergreen_recurring",
          payoutModel: "monthly_recurring",
          offerHook: String(raw.offerHook || ""),
          destinationUrl: String(raw.destinationUrl || "https://example.com"),
          commissionPct: Number(raw.commissionPct || 0),
          cookieDays: 30,
          estEpcUsd: Number(raw.estEpcUsd || 0),
          est12mLtvUsd: Number(raw.estEpcUsd || 0) * 12,
          estLifetimeLtvUsd: Number(raw.estEpcUsd || 0) * 24,
          status: String(raw.status || "active"),
          createdAt: now,
        })
        .onConflictDoNothing()
        .run();
      report.inserted.affiliateOffers += res.changes;
    }

    for (const raw of asArray<Record<string, unknown>>(workspace.emailLandingPages)) {
      const id = String(raw.id || stableId("lp", String(raw.slug || raw.headline || now)));
      const linkedOfferId =
        raw.linkedAffiliateId && importedOfferIds.has(String(raw.linkedAffiliateId))
          ? String(raw.linkedAffiliateId)
          : null;
      const res = tx
        .insert(landingPages)
        .values({
          id,
          slug: String(raw.slug || id),
          niche: raw.niche ? String(raw.niche) : null,
          headline: String(raw.headline || "Free Creator Guide"),
          subheadline: raw.subheadline ? String(raw.subheadline) : null,
          leadMagnetTitle: String(raw.leadMagnetTitle || "Lead Magnet"),
          ctaButtonText: String(raw.ctaButtonText || "Get Instant Access"),
          linkedOfferId,
          active: raw.active !== false,
          createdAt: now,
        })
        .onConflictDoNothing()
        .run();
      report.inserted.landingPages += res.changes;
    }

    for (const raw of asArray<Record<string, unknown>>(workspace.longFormPipeline)) {
      const id = String(raw.id || stableId("lf", String(raw.longFormTitle || now)));
      const sourceClipId =
        raw.sourceClipId && importedClipIds.has(String(raw.sourceClipId))
          ? String(raw.sourceClipId)
          : null;
      const res = tx
        .insert(longFormBlueprints)
        .values({
          id,
          sourceClipId,
          sourceShortTitle: String(raw.sourceShortTitle || "Short"),
          niche: raw.niche ? String(raw.niche) : null,
          longFormTitle: String(raw.longFormTitle || "Long Form Blueprint"),
          targetDurationMin: Number(raw.targetDurationMin || 12),
          estLongFormRpmUsd: Number(raw.estLongFormRpmUsd || 0),
          chaptersJson: Array.isArray(raw.chapters) ? raw.chapters.map(String) : null,
          sponsorSlotNote: raw.sponsorSlotNote ? String(raw.sponsorSlotNote) : null,
          status: String(raw.status || "queued"),
          createdAt: String(raw.createdAt || now),
          updatedAt: now,
        })
        .onConflictDoNothing()
        .run();
      report.inserted.longFormBlueprints += res.changes;
    }

    const extras = importV1SignalsAndAssets(tx, workspace, now);
    report.inserted.researchSignals = extras.researchSignals;
    report.inserted.sponsors = extras.sponsors;
    report.inserted.savedAssets = extras.savedAssets;
    report.inserted.playbookRules = extras.playbookRules;

    const totalInserted = Object.values(report.inserted).reduce((acc, n) => acc + n, 0);
    if (totalInserted > 0) {
      tx.insert(auditLogs)
        .values({
          id: `aud_v1_${Date.now().toString(36)}`,
          actor: "scheduler",
          action: "v1_workspace_import",
          entityType: "database",
          entityId: "clipstudio.db",
          status: "executed",
          detailsJson: report.inserted,
          createdAt: now,
        })
        .run();
    }
  });

  return report;
}
