import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  ResurrectionCandidate,
  ResurrectionCandidatesResponse,
  ResurrectionExecuteResponse,
  SupportedLocale,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  attributionEvents,
  clips,
  cloakedLinks,
} from "../../db/schema";
import { createCloakedLink, updateCloakedLink } from "../affiliates/linksService";
import { isStrictPublicDestinationUrl, normalizeSlug } from "../affiliates/urlSafety";
import { writeAuditLog } from "../auth/audit";
import { forkClipVariant } from "../studio/batchForkService";
import { generateTrialReelHooks, localizeClipContent } from "../studio/studioAiService";

const LOCALE_TO_GEO: Record<string, string> = {
  de: "DE",
  fr: "FR",
  es: "ES",
  ja: "JP",
  pt: "BR",
};

export function getResurrectionCandidates(): ResurrectionCandidatesResponse {
  const clipRows = db.select().from(clips).orderBy(desc(clips.views)).all();
  const offers = db.select().from(affiliateOffers).all();
  const events = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((e) => !e.isSimulated);

  const offerById = new Map(offers.map((o) => [o.id, o]));
  const stalledHighEpc: ResurrectionCandidate[] = [];
  const geoCloneWinners: ResurrectionCandidate[] = [];

  for (const clip of clipRows) {
    const seo = (clip.seoJson || {}) as Record<string, unknown>;
    const offerId =
      typeof seo.affiliateOfferId === "string" ? seo.affiliateOfferId : offers[0]?.id ?? null;
    const offer = offerId ? offerById.get(offerId) : null;
    const epc = offer?.estEpcUsd ?? 1.5;

    const clipConvs = events.filter(
      (e) =>
        e.clipId === clip.id &&
        (e.eventType === "conversion_initial" ||
          e.eventType === "conversion_renewal" ||
          e.eventType === "coupon_redeem")
    ).length;

    if (clip.views < 15_000 && epc >= 1.5) {
      stalledHighEpc.push({
        clipId: clip.id,
        title: clip.title,
        niche: clip.niche,
        sourcePlatform: clip.sourcePlatform,
        views: clip.views,
        linkedOfferId: offer?.id ?? null,
        offerName: offer?.partnerName ?? null,
        offerEpcUsd: epc,
        candidateKind: "stalled_high_epc",
        recommendedLocales: ["en"],
        reason: `Only ${clip.views.toLocaleString()} views despite $${epc.toFixed(2)} EPC offer — prime for 3 fresh Trial Reel hooks.`,
      });
    }

    if (clip.views >= 10_000 || clipConvs > 0 || (clip.outlierMultiplier ?? 0) >= 1.2) {
      const existingLocs = Object.keys(clip.localizationsJson || {});
      const missing = (["de", "fr", "es", "ja", "pt"] as const).filter(
        (loc) => !existingLocs.includes(loc)
      );
      if (missing.length > 0) {
        geoCloneWinners.push({
          clipId: clip.id,
          title: clip.title,
          niche: clip.niche,
          sourcePlatform: clip.sourcePlatform,
          views: clip.views,
          linkedOfferId: offer?.id ?? null,
          offerName: offer?.partnerName ?? null,
          offerEpcUsd: epc,
          candidateKind: "geo_clone_winner",
          recommendedLocales: missing.slice(0, 3),
          reason: `Proven ${clip.views.toLocaleString()} views (${clipConvs} conversions) — clone into high-CPM ${missing.slice(0, 3).map((l) => l.toUpperCase()).join("/")} markets.`,
        });
      }
    }
  }

  return {
    stalledHighEpc: stalledHighEpc.slice(0, 8),
    geoCloneWinners: geoCloneWinners.slice(0, 8),
    generatedAt: new Date().toISOString(),
  };
}

export async function executeResurrection(
  input: {
    clipId: string;
    mode: "trial_reel_relaunch" | "geo_language_clone";
    locales?: Array<"de" | "fr" | "es" | "ja" | "pt">;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<ResurrectionExecuteResponse> {
  const clipRow = db.select().from(clips).where(eq(clips.id, input.clipId)).get();
  if (!clipRow) {
    throw new Error("CLIP_NOT_FOUND");
  }

  const forkedClipIds: string[] = [];
  const localizedLocales: string[] = [];
  const updatedGoSlugs: string[] = [];

  if (input.mode === "trial_reel_relaunch") {
    const trial = await generateTrialReelHooks(clipRow.id, actor, userId);
    for (const v of trial.variants.slice(0, 3)) {
      const forked = forkClipVariant(
        clipRow.id,
        {
          variantLabel: v.label.slice(0, 32),
          hookBannerText: v.bannerText,
          transcript: `${v.spokenHookFirst3s}\n${clipRow.transcript || ""}`,
          createExperiment: false,
        },
        actor,
        userId
      );
      forkedClipIds.push(forked.forkedClip.id);
    }
  } else {
    const targetLocales: SupportedLocale[] =
      input.locales && input.locales.length > 0 ? input.locales : ["de", "es", "fr"];

    for (const loc of targetLocales) {
      await localizeClipContent(clipRow.id, loc, actor, userId);
      localizedLocales.push(loc);
    }

    const seo = (clipRow.seoJson || {}) as Record<string, unknown>;
    const offerId =
      typeof seo.affiliateOfferId === "string"
        ? seo.affiliateOfferId
        : db.select().from(affiliateOffers).get()?.id;
    if (offerId) {
      const offer = db.select().from(affiliateOffers).where(eq(affiliateOffers.id, offerId)).get();
      let goLink = db
        .select()
        .from(cloakedLinks)
        .where(eq(cloakedLinks.defaultOfferId, offerId))
        .get();
      if (!goLink && offer) {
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
      if (goLink && offer && isStrictPublicDestinationUrl(offer.destinationUrl)) {
        const nextGeo: Record<string, string> = { ...(goLink.geoRoutingJson || {}) };
        for (const loc of targetLocales) {
          const country = LOCALE_TO_GEO[loc];
          if (!country) continue;
          const url = new URL(offer.destinationUrl);
          url.searchParams.set("lang", loc);
          nextGeo[country] = url.toString();
        }
        updateCloakedLink(goLink.id, { geoRouting: nextGeo }, userId);
        updatedGoSlugs.push(normalizeSlug(goLink.slug));
      }
    }
  }

  const summary =
    input.mode === "trial_reel_relaunch"
      ? `Resurrected "${clipRow.title}" into ${forkedClipIds.length} Trial Reel clip variants.`
      : `Geo-cloned "${clipRow.title}" into [${localizedLocales.join(", ")}] and updated /go geo-routing.`;

  writeAuditLog({
    actor,
    action: `resurrection_${input.mode}`,
    entityType: "clip",
    entityId: clipRow.id,
    status: "executed",
    details: { forkedClipIds, localizedLocales, updatedGoSlugs, userId: userId ?? null },
  });

  return {
    clipId: clipRow.id,
    mode: input.mode,
    forkedClipIds,
    localizedLocales,
    updatedGoSlugs,
    summary,
  };
}
