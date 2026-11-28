import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  ChannelFleetAccount,
  DistributionPlatformId,
  GeoFleetDeployResult,
  GeoFleetDeploymentRecord,
  GeoFleetDeploymentStatus,
  GeoFleetListResponse,
  GeoFleetLocale,
  SupportedLocale,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  clips,
  cloakedLinks,
  geoFleetDeployments,
  waveCascades,
} from "../../db/schema";
import { createCloakedLink, updateCloakedLink } from "../affiliates/linksService";
import { isStrictPublicDestinationUrl, normalizeSlug } from "../affiliates/urlSafety";
import { writeAuditLog } from "../auth/audit";
import { executeResurrection } from "../revenue/resurrectionService";
import { forkClipVariant } from "../studio/batchForkService";
import { addChannelToFleet, listChannelFleet } from "./fleetService";
import { createWaveCascade } from "./waveCascadeService";

interface GeoLocaleMeta {
  supportedLocale: SupportedLocale;
  geoCountry: string;
  estLocalCpmUsd: number;
  defaultPlatform: DistributionPlatformId;
  regionLabel: string;
}

const GEO_LOCALE_META: Record<GeoFleetLocale, GeoLocaleMeta> = {
  DE: {
    supportedLocale: "de",
    geoCountry: "DE",
    estLocalCpmUsd: 11.4,
    defaultPlatform: "YouTube Shorts",
    regionLabel: "DACH (DE)",
  },
  FR: {
    supportedLocale: "fr",
    geoCountry: "FR",
    estLocalCpmUsd: 9.6,
    defaultPlatform: "Instagram Reels",
    regionLabel: "France (FR)",
  },
  ES: {
    supportedLocale: "es",
    geoCountry: "ES",
    estLocalCpmUsd: 7.4,
    defaultPlatform: "TikTok",
    regionLabel: "ES / LatAm",
  },
  JP: {
    supportedLocale: "ja",
    geoCountry: "JP",
    estLocalCpmUsd: 10.8,
    defaultPlatform: "YouTube Shorts",
    regionLabel: "Japan (JP)",
  },
  BR: {
    supportedLocale: "pt",
    geoCountry: "BR",
    estLocalCpmUsd: 5.2,
    defaultPlatform: "Instagram Reels",
    regionLabel: "Brasil (BR)",
  },
  EN_GB: {
    supportedLocale: "en",
    geoCountry: "GB",
    estLocalCpmUsd: 12.2,
    defaultPlatform: "TikTok",
    regionLabel: "United Kingdom (GB)",
  },
  EN_US: {
    supportedLocale: "en",
    geoCountry: "US",
    estLocalCpmUsd: 14.5,
    defaultPlatform: "YouTube Shorts",
    regionLabel: "United States (US)",
  },
};

function resolveOrProvisionChannel(
  localeMeta: GeoLocaleMeta,
  targetLocale: GeoFleetLocale,
  explicitChannelId: string | undefined,
  actor: AuditActor,
  userId?: string
): ChannelFleetAccount {
  const fleet = listChannelFleet();
  if (explicitChannelId) {
    const match = fleet.find((c) => c.id === explicitChannelId);
    if (match) return match;
  }
  const byLocale = fleet.find((c) => c.locale === localeMeta.supportedLocale && c.active);
  if (byLocale) return byLocale;

  return addChannelToFleet(
    {
      name: `ClipStudio ${localeMeta.regionLabel}`,
      handle: `@clipstudio_${targetLocale.toLowerCase()}`,
      platform: localeMeta.defaultPlatform,
      locale: localeMeta.supportedLocale,
      niche: "tech-ai",
      stage: "scaling",
      dailyPostCap: 3,
      staggerJitterMin: 15,
      assumedRpmUsd: Number((localeMeta.estLocalCpmUsd / 6).toFixed(2)),
    },
    actor,
    userId
  );
}

function ensureGeoRoutedSlug(
  sourceClip: typeof clips.$inferSelect,
  localeMeta: GeoLocaleMeta,
  userId?: string
): string | null {
  const seo = (sourceClip.seoJson || {}) as Record<string, unknown>;
  const offerId =
    typeof seo.affiliateOfferId === "string"
      ? seo.affiliateOfferId
      : db.select().from(affiliateOffers).get()?.id;
  if (!offerId) return null;

  const offer = db.select().from(affiliateOffers).where(eq(affiliateOffers.id, offerId)).get();
  if (!offer) return null;

  let goLink = db
    .select()
    .from(cloakedLinks)
    .where(eq(cloakedLinks.defaultOfferId, offer.id))
    .get();

  if (!goLink) {
    const created = createCloakedLink(
      {
        slug: normalizeSlug(`geo-${offer.partnerName}-${Date.now().toString(36).slice(-3)}`),
        label: `${offer.partnerName} Geo Smart-Link`,
        defaultOfferId: offer.id,
      },
      userId
    );
    goLink = db.select().from(cloakedLinks).where(eq(cloakedLinks.id, created.id)).get()!;
  }

  if (isStrictPublicDestinationUrl(offer.destinationUrl)) {
    const nextGeo: Record<string, string> = { ...(goLink.geoRoutingJson || {}) };
    const dest = new URL(offer.destinationUrl);
    dest.searchParams.set("lang", localeMeta.supportedLocale);
    dest.searchParams.set("market", localeMeta.geoCountry);
    nextGeo[localeMeta.geoCountry] = dest.toString();
    updateCloakedLink(goLink.id, { geoRouting: nextGeo }, userId);
  }

  return normalizeSlug(goLink.slug);
}

export function listGeoFleetDeployments(): GeoFleetListResponse {
  const rows = db
    .select()
    .from(geoFleetDeployments)
    .orderBy(desc(geoFleetDeployments.createdAt))
    .all();

  const clipMap = new Map(db.select().from(clips).all().map((c) => [c.id, c]));
  const channelMap = new Map(listChannelFleet().map((c) => [c.id, c]));
  const cascadeMap = new Map(db.select().from(waveCascades).all().map((w) => [w.id, w]));

  const deployments: GeoFleetDeploymentRecord[] = rows.map((r) => {
    const src = clipMap.get(r.sourceClipId);
    const loc = clipMap.get(r.localizedClipId);
    const ch = channelMap.get(r.fleetChannelId);
    const cas = r.waveCascadeId ? cascadeMap.get(r.waveCascadeId) : undefined;
    return {
      id: r.id,
      sourceClipId: r.sourceClipId,
      sourceClipTitle: src?.title,
      localizedClipId: r.localizedClipId,
      localizedClipTitle: loc?.title,
      targetLocale: r.targetLocale as GeoFleetLocale,
      fleetChannelId: r.fleetChannelId,
      fleetChannelName: ch?.name,
      fleetChannelHandle: ch?.handle,
      fleetChannelPlatform: ch?.platform,
      localizedGoSlug: r.localizedGoSlug,
      waveCascadeId: r.waveCascadeId,
      cascadeStatus: (cas?.status as GeoFleetDeploymentRecord["cascadeStatus"]) ?? null,
      status: r.status as GeoFleetDeploymentStatus,
      estLocalCpmUsd: Number(r.estLocalCpmUsd.toFixed(2)),
      createdAt: r.createdAt,
    };
  });

  const uniqueLocales = new Set(deployments.map((d) => d.targetLocale));
  const avgCpm =
    deployments.length > 0
      ? Number(
          (
            deployments.reduce((s, d) => s + d.estLocalCpmUsd, 0) / deployments.length
          ).toFixed(2)
        )
      : 0;

  return {
    deployments,
    summary: {
      totalCount: deployments.length,
      awaitingApprovalCount: deployments.filter((d) => d.status === "awaiting_approval").length,
      publishedCount: deployments.filter((d) => d.status === "published").length,
      localesCount: uniqueLocales.size,
      avgEstLocalCpmUsd: avgCpm,
    },
  };
}

export async function deployGeoFleetClone(
  input: {
    sourceClipId: string;
    targetLocale: GeoFleetLocale;
    fleetChannelId?: string;
    trialPlatform?: string;
    livePublish?: boolean;
    approvedGateId?: string;
    gatePreVerified?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<GeoFleetDeployResult> {
  const sourceClip = db
    .select()
    .from(clips)
    .where(eq(clips.id, input.sourceClipId))
    .get();
  if (!sourceClip) throw new Error("CLIP_NOT_FOUND");

  const meta = GEO_LOCALE_META[input.targetLocale];
  const updatedGoSlugs: string[] = [];

  if (["de", "fr", "es", "ja", "pt"].includes(meta.supportedLocale)) {
    const res = await executeResurrection(
      {
        clipId: sourceClip.id,
        mode: "geo_language_clone",
        locales: [meta.supportedLocale as "de" | "fr" | "es" | "ja" | "pt"],
      },
      actor,
      userId
    );
    updatedGoSlugs.push(...res.updatedGoSlugs);
  }

  const ensuredSlug = ensureGeoRoutedSlug(sourceClip, meta, userId);
  if (ensuredSlug && !updatedGoSlugs.includes(ensuredSlug)) {
    updatedGoSlugs.push(ensuredSlug);
  }

  const channel = resolveOrProvisionChannel(
    meta,
    input.targetLocale,
    input.fleetChannelId,
    actor,
    userId
  );

  const forked = forkClipVariant(
    sourceClip.id,
    {
      variantLabel: `${input.targetLocale} Geo Fleet`,
      createExperiment: false,
    },
    actor,
    userId
  );
  const localizedClipId = forked.forkedClip.id;
  const now = new Date().toISOString();

  db.update(clips)
    .set({
      title: `[${input.targetLocale}] ${sourceClip.title}`.slice(0, 140),
      activeLocale: meta.supportedLocale,
      assignedChannelId: channel.id,
      updatedAt: now,
    })
    .where(eq(clips.id, localizedClipId))
    .run();

  const cascadeRes = createWaveCascade(
    {
      clipId: localizedClipId,
      trialPlatform: input.trialPlatform || channel.platform,
      uniquenessMutatorEnabled: true,
      livePublish: Boolean(input.livePublish),
      approvedGateId: input.approvedGateId,
      gatePreVerified: input.gatePreVerified,
    },
    actor,
    userId
  );

  const status: GeoFleetDeploymentStatus =
    cascadeRes.status === "awaiting_approval"
      ? "awaiting_approval"
      : input.livePublish
        ? "published"
        : "mutated";

  const deploymentId = `gfd_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  db.insert(geoFleetDeployments)
    .values({
      id: deploymentId,
      sourceClipId: sourceClip.id,
      localizedClipId,
      targetLocale: input.targetLocale,
      fleetChannelId: channel.id,
      localizedGoSlug: updatedGoSlugs[0] ?? null,
      waveCascadeId: cascadeRes.cascade.id,
      status,
      estLocalCpmUsd: meta.estLocalCpmUsd,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor,
    action: "geo_fleet_deployed",
    entityType: "geo_fleet_deployment",
    entityId: deploymentId,
    status: status === "awaiting_approval" ? "awaiting_approval" : "executed",
    details: {
      sourceClipId: sourceClip.id,
      localizedClipId,
      targetLocale: input.targetLocale,
      fleetChannelId: channel.id,
      localizedGoSlug: updatedGoSlugs[0] ?? null,
      waveCascadeId: cascadeRes.cascade.id,
      userId: userId ?? null,
    },
  });

  const deployment = listGeoFleetDeployments().deployments.find((d) => d.id === deploymentId)!;

  return {
    status: status === "awaiting_approval" ? "awaiting_approval" : "deployed",
    deployment,
    cascade: cascadeRes.cascade,
    localizedClipId,
    updatedGoSlugs,
    ...(cascadeRes.approvalGate ? { approvalGate: cascadeRes.approvalGate } : {}),
  };
}
