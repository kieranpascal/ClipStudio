import { desc, eq } from "drizzle-orm";
import type {
  AffiliateLeaderboardBountyEntry,
  AffiliateLeaderboardOfferEntry,
  AffiliateLeaderboardResponse,
  AuditActor,
  SmartCtaInjectResponse,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  attributionEvents,
  clippingBounties,
  clips,
  cloakedLinks,
  landingPages,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { mapClipRow } from "../clips/service";
import { normalizeSlug } from "./urlSafety";

export function getAffiliateLeaderboard(): AffiliateLeaderboardResponse {
  const offers = db.select().from(affiliateOffers).orderBy(desc(affiliateOffers.createdAt)).all();
  const links = db.select().from(cloakedLinks).all();
  const pages = db.select().from(landingPages).all();
  const bounties = db.select().from(clippingBounties).orderBy(desc(clippingBounties.updatedAt)).all();
  const events = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((e) => !e.isSimulated);

  const sevenDaysAgoIso = new Date(Date.now() - 7 * 86_400_000).toISOString();

  const offerEntries: AffiliateLeaderboardOfferEntry[] = offers.map((offer) => {
    const offerEvents = events.filter((e) => e.offerId === offer.id);
    const realClicks = offerEvents.filter(
      (e) => e.eventType === "link_click" || e.eventType === "commerce_tag_click"
    ).length;
    const convEvents = offerEvents.filter(
      (e) =>
        e.eventType === "conversion_initial" ||
        e.eventType === "conversion_renewal" ||
        e.eventType === "coupon_redeem"
    );
    const renewalCount = offerEvents.filter((e) => e.eventType === "conversion_renewal").length;
    const clawbackSum = offerEvents
      .filter((e) => e.eventType === "conversion_clawback")
      .reduce((s, e) => s + e.amountUsd, 0);
    const realRevenueUsd = Number(
      (convEvents.reduce((s, e) => s + e.amountUsd, 0) + clawbackSum).toFixed(2)
    );

    const epcSource: "live" | "estimated" = realClicks > 0 ? "live" : "estimated";
    const epcUsd =
      realClicks > 0 ? Number((realRevenueUsd / realClicks).toFixed(2)) : Number(offer.estEpcUsd.toFixed(2));

    const linkedPages = pages.filter((p) => p.linkedOfferId === offer.id);
    const linkedLpIds = new Set(linkedPages.map((p) => p.id));
    const lpViews = events.filter((e) => e.lpId && linkedLpIds.has(e.lpId) && e.eventType === "lp_view").length;
    const lpOptins = events.filter((e) => e.lpId && linkedLpIds.has(e.lpId) && e.eventType === "email_optin").length;
    const optInRatePct = lpViews > 0 ? Number(((lpOptins / lpViews) * 100).toFixed(1)) : 0;

    const conversionVelocityPerWeek = convEvents.filter((e) => e.occurredAt >= sevenDaysAgoIso).length;
    const linkedGo = links.find((l) => l.defaultOfferId === offer.id);
    const linkedLp = linkedPages[0];

    return {
      offerId: offer.id,
      partnerName: offer.partnerName,
      niche: offer.niche,
      track: offer.track,
      payoutModel: offer.payoutModel,
      status: offer.status,
      realClicks,
      realConversions: convEvents.length,
      renewalCount,
      realRevenueUsd,
      epcUsd,
      epcSource,
      optInRatePct,
      conversionVelocityPerWeek,
      est12mLtvUsd: Number(offer.est12mLtvUsd.toFixed(2)),
      amazonAsin: offer.amazonAsin ?? null,
      tiktokShopSku: offer.tiktokShopSku ?? null,
      couponCode: offer.couponCode ?? null,
      linkedGoSlug: linkedGo ? normalizeSlug(linkedGo.slug) : null,
      linkedLpSlug: linkedLp ? normalizeSlug(linkedLp.slug) : null,
    };
  });

  offerEntries.sort((a, b) => {
    if (b.epcUsd !== a.epcUsd) return b.epcUsd - a.epcUsd;
    return b.est12mLtvUsd - a.est12mLtvUsd;
  });

  const bountyEntries: AffiliateLeaderboardBountyEntry[] = bounties
    .map((b) => {
      const effectiveCpmUsd =
        b.verifiedViews > 0
          ? Number(((b.earnedUsd / b.verifiedViews) * 1000).toFixed(2))
          : Number(b.cpmRateUsd.toFixed(2));
      return {
        bountyId: b.id,
        brandName: b.brandName,
        platform: b.platform,
        status: b.status,
        cpmRateUsd: Number(b.cpmRateUsd.toFixed(2)),
        effectiveCpmUsd,
        verifiedViews: b.verifiedViews,
        earnedUsd: Number(b.earnedUsd.toFixed(2)),
        remainingPoolUsd: Number(Math.max(0, b.totalBudgetUsd - b.earnedUsd).toFixed(2)),
      };
    })
    .sort((a, b) => b.effectiveCpmUsd - a.effectiveCpmUsd);

  return {
    offers: offerEntries,
    bounties: bountyEntries,
    generatedAt: new Date().toISOString(),
  };
}

export function injectSmartCtaForClip(
  input: {
    clipId: string;
    overrideOfferId?: string;
    preferredTrack?: "evergreen_recurring" | "quick_trend" | "clipping_bounty";
    applyToExpansionDefaults?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): SmartCtaInjectResponse {
  const clipRow = db.select().from(clips).where(eq(clips.id, input.clipId)).get();
  if (!clipRow) {
    throw new Error("CLIP_NOT_FOUND");
  }

  const allOffers = db.select().from(affiliateOffers).all();
  if (allOffers.length === 0) {
    throw new Error("NO_OFFERS_AVAILABLE");
  }

  let chosen = input.overrideOfferId
    ? allOffers.find((o) => o.id === input.overrideOfferId)
    : undefined;

  if (!chosen) {
    const clipText = `${clipRow.title} ${clipRow.transcript || ""} ${clipRow.niche || ""}`.toLowerCase();
    const leaderboard = getAffiliateLeaderboard();
    const epcMap = new Map(leaderboard.offers.map((o) => [o.offerId, o.epcUsd]));

    const scored = allOffers
      .filter((o) => o.status !== "paused" && o.status !== "expired")
      .map((o) => {
        let score = (epcMap.get(o.id) ?? o.estEpcUsd) * 10;
        if (clipRow.niche && o.niche && o.niche.toLowerCase() === clipRow.niche.toLowerCase()) {
          score += 50;
        }
        if (input.preferredTrack && o.track === input.preferredTrack) {
          score += 25;
        }
        const keywords = `${o.partnerName} ${o.offerHook}`.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
        for (const kw of keywords) {
          if (clipText.includes(kw)) score += 8;
        }
        if (o.amazonAsin || o.tiktokShopSku) score += 10;
        return { offer: o, score };
      })
      .sort((a, b) => b.score - a.score);

    chosen = scored[0]?.offer || allOffers[0];
  }

  const linkedGo = db
    .select()
    .from(cloakedLinks)
    .where(eq(cloakedLinks.defaultOfferId, chosen.id))
    .get();
  const linkedLp = db
    .select()
    .from(landingPages)
    .where(eq(landingPages.linkedOfferId, chosen.id))
    .get();

  const goSlug = linkedGo ? normalizeSlug(linkedGo.slug) : null;
  const lpSlug = linkedLp ? normalizeSlug(linkedLp.slug) : null;
  const routePath = lpSlug ? `/lp/${lpSlug}` : goSlug ? `/go/${goSlug}` : chosen.destinationUrl;
  const couponSuffix = chosen.couponCode ? ` (Code: ${chosen.couponCode})` : "";
  const disclosureTag = "#ad";
  const ctaCopy = `${chosen.offerHook} → ${routePath}${couponSuffix} ${disclosureTag}`;
  const pinnedCommentText = `Pinned Resource (${disclosureTag}): ${chosen.partnerName} — ${chosen.offerHook} ${routePath}${couponSuffix}`;

  const existingSeo = (clipRow.seoJson || {}) as Record<string, unknown>;
  const nextSeo: Record<string, unknown> = {
    ...existingSeo,
    affiliateOfferId: chosen.id,
    partnerName: chosen.partnerName,
    ctaLinkSlug: goSlug,
    bridgePageSlug: lpSlug,
    amazonAsin: chosen.amazonAsin ?? null,
    tiktokShopSku: chosen.tiktokShopSku ?? null,
    couponCode: chosen.couponCode ?? null,
    smartCta: {
      ctaCopy,
      pinnedCommentText,
      disclosureTag,
      injectedAt: new Date().toISOString(),
    },
    ...(input.applyToExpansionDefaults !== false
      ? {
          expansionDefaults: {
            ctaUrl: routePath,
            pinnedComment: pinnedCommentText,
            ytShoppingAsin: chosen.amazonAsin ?? null,
            tiktokShopSku: chosen.tiktokShopSku ?? null,
            disclosureTag,
          },
        }
      : {}),
  };

  db.update(clips)
    .set({ seoJson: nextSeo, updatedAt: new Date().toISOString() })
    .where(eq(clips.id, clipRow.id))
    .run();

  writeAuditLog({
    actor,
    action: "smart_cta_injected",
    entityType: "clip",
    entityId: clipRow.id,
    status: "executed",
    details: {
      offerId: chosen.id,
      goSlug,
      lpSlug,
      amazonAsin: chosen.amazonAsin ?? null,
      tiktokShopSku: chosen.tiktokShopSku ?? null,
      userId: userId ?? null,
    },
  });

  return {
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipRow.id)).get()!),
    matchedOffer: {
      id: chosen.id,
      partnerName: chosen.partnerName,
      epcUsd: chosen.estEpcUsd,
      est12mLtvUsd: chosen.est12mLtvUsd,
      amazonAsin: chosen.amazonAsin ?? null,
      tiktokShopSku: chosen.tiktokShopSku ?? null,
      couponCode: chosen.couponCode ?? null,
    },
    cloakedLinkSlug: goSlug,
    landingPageSlug: lpSlug,
    ctaCopy,
    pinnedCommentText,
    disclosureTag,
  };
}
