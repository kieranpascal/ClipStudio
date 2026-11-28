import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AffiliateCommerceMeta,
  AffiliateOfferRecord,
  OfferStatus,
  OfferTrack,
  PayoutModel,
} from "../../../shared/types";
import { db } from "../../db/client";
import { affiliateOffers, attributionEvents } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { assertStrictPublicDestinationUrl } from "./urlSafety";

function mapOfferRow(
  row: typeof affiliateOffers.$inferSelect,
  stats?: { clicks: number; conversions: number; revenueUsd: number }
): AffiliateOfferRecord {
  const meta = (row.commerceMetaJson ?? null) as AffiliateCommerceMeta | null;
  return {
    id: row.id,
    partnerName: row.partnerName,
    niche: row.niche,
    track: row.track as OfferTrack,
    payoutModel: row.payoutModel as PayoutModel,
    offerHook: row.offerHook,
    destinationUrl: row.destinationUrl,
    commissionPct: row.commissionPct,
    cookieDays: row.cookieDays,
    estEpcUsd: row.estEpcUsd,
    est12mLtvUsd: row.est12mLtvUsd,
    estLifetimeLtvUsd: row.estLifetimeLtvUsd,
    trendDecayHours: row.trendDecayHours,
    couponCode: row.couponCode,
    amazonAsin: row.amazonAsin,
    tiktokShopSku: row.tiktokShopSku,
    bountyPoolUsd: row.bountyPoolUsd,
    bountyCpmUsd: row.bountyCpmUsd,
    bountyMaxPayoutUsd: row.bountyMaxPayoutUsd,
    bountyRequirements: row.bountyRequirementsJson ?? null,
    commerceMeta: meta,
    clicksCount: stats?.clicks ?? 0,
    conversionsCount: stats?.conversions ?? 0,
    realRevenueUsd: Number((stats?.revenueUsd ?? 0).toFixed(2)),
    status: row.status as OfferStatus,
    createdAt: row.createdAt,
  };
}

export function listOffersWithStats(): {
  offers: AffiliateOfferRecord[];
  evergreen: AffiliateOfferRecord[];
  quickTrend: AffiliateOfferRecord[];
  summary: {
    totalOffers: number;
    evergreenCount: number;
    quickTrendCount: number;
    commerceTaggedCount: number;
    avg12mLtvUsd: number;
    avgLifetimeLtvUsd: number;
    liveAttributedRevenueUsd: number;
  };
} {
  const rows = db.select().from(affiliateOffers).orderBy(desc(affiliateOffers.createdAt)).all();
  const events = db.select().from(attributionEvents).all().filter((e) => !e.isSimulated);

  const statsMap = new Map<string, { clicks: number; conversions: number; revenueUsd: number }>();
  for (const ev of events) {
    if (!ev.offerId) continue;
    const entry = statsMap.get(ev.offerId) || { clicks: 0, conversions: 0, revenueUsd: 0 };
    if (ev.eventType === "link_click" || ev.eventType === "commerce_tag_click") {
      entry.clicks += 1;
    } else if (
      ev.eventType === "conversion_initial" ||
      ev.eventType === "conversion_renewal" ||
      ev.eventType === "coupon_redeem"
    ) {
      entry.conversions += 1;
      entry.revenueUsd += ev.amountUsd;
    } else if (ev.eventType === "conversion_clawback") {
      entry.revenueUsd += ev.amountUsd;
    }
    statsMap.set(ev.offerId, entry);
  }

  const offers = rows.map((r) => mapOfferRow(r, statsMap.get(r.id)));
  const evergreen = offers.filter((o) => o.track === "evergreen_recurring");
  const quickTrend = offers.filter((o) => o.track === "quick_trend");

  const avg12mLtvUsd = evergreen.length
    ? Number((evergreen.reduce((s, o) => s + o.est12mLtvUsd, 0) / evergreen.length).toFixed(2))
    : 0;
  const avgLifetimeLtvUsd = evergreen.length
    ? Number((evergreen.reduce((s, o) => s + o.estLifetimeLtvUsd, 0) / evergreen.length).toFixed(2))
    : 0;
  const liveAttributedRevenueUsd = Number(
    offers.reduce((s, o) => s + (o.realRevenueUsd || 0), 0).toFixed(2)
  );
  const commerceTaggedCount = offers.filter(
    (o) => Boolean(o.amazonAsin) || Boolean(o.tiktokShopSku)
  ).length;

  return {
    offers,
    evergreen,
    quickTrend,
    summary: {
      totalOffers: offers.length,
      evergreenCount: evergreen.length,
      quickTrendCount: quickTrend.length,
      commerceTaggedCount,
      avg12mLtvUsd,
      avgLifetimeLtvUsd,
      liveAttributedRevenueUsd,
    },
  };
}

export function createOffer(
  input: {
    partnerName: string;
    niche?: string;
    track: OfferTrack;
    payoutModel: PayoutModel;
    offerHook: string;
    destinationUrl: string;
    commissionPct?: number;
    cookieDays?: number;
    estEpcUsd?: number;
    est12mLtvUsd?: number;
    estLifetimeLtvUsd?: number;
    trendDecayHours?: number | null;
    couponCode?: string | null;
    amazonAsin?: string | null;
    tiktokShopSku?: string | null;
    commerceMeta?: AffiliateCommerceMeta | null;
    status?: OfferStatus;
  },
  actorUserId?: string
): AffiliateOfferRecord {
  const safeUrl = assertStrictPublicDestinationUrl(input.destinationUrl, "Destination URL");
  const now = new Date().toISOString();
  const id = `off_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  const epc = Number(input.estEpcUsd ?? 1.5);
  const isRecurring = input.track === "evergreen_recurring";
  const est12m =
    input.est12mLtvUsd && input.est12mLtvUsd > 0
      ? input.est12mLtvUsd
      : isRecurring
        ? Number((epc * 48).toFixed(2))
        : Number((epc * 10).toFixed(2));
  const estLifetime =
    input.estLifetimeLtvUsd && input.estLifetimeLtvUsd > 0
      ? input.estLifetimeLtvUsd
      : isRecurring
        ? Number((est12m * 2.1).toFixed(2))
        : est12m;

  db.insert(affiliateOffers)
    .values({
      id,
      partnerName: input.partnerName,
      niche: input.niche ?? "tech-ai",
      track: input.track,
      payoutModel: input.payoutModel,
      offerHook: input.offerHook,
      destinationUrl: safeUrl,
      commissionPct: input.commissionPct ?? 25,
      cookieDays: input.cookieDays ?? (isRecurring ? 60 : 14),
      estEpcUsd: epc,
      est12mLtvUsd: est12m,
      estLifetimeLtvUsd: estLifetime,
      trendDecayHours:
        input.trendDecayHours ?? (input.track === "quick_trend" ? 72 : null),
      couponCode: input.couponCode || null,
      amazonAsin: input.amazonAsin || null,
      tiktokShopSku: input.tiktokShopSku || null,
      commerceMetaJson: (input.commerceMeta ?? {
        productTagChecklist: {
          ytShoppingTagged: Boolean(input.amazonAsin),
          tiktokShopTagged: Boolean(input.tiktokShopSku),
          pinnedCommentAdded: false,
        },
      }) as unknown as Record<string, unknown>,
      status: input.status ?? "active",
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "affiliate_offer_created",
    entityType: "affiliate_offer",
    entityId: id,
    status: "executed",
    details: { partnerName: input.partnerName, track: input.track, userId: actorUserId ?? null },
  });

  const row = db.select().from(affiliateOffers).where(eq(affiliateOffers.id, id)).get()!;
  return mapOfferRow(row);
}

export function updateOffer(
  id: string,
  patch: Partial<{
    partnerName: string;
    niche: string;
    track: OfferTrack;
    payoutModel: PayoutModel;
    offerHook: string;
    destinationUrl: string;
    commissionPct: number;
    cookieDays: number;
    estEpcUsd: number;
    est12mLtvUsd: number;
    estLifetimeLtvUsd: number;
    trendDecayHours: number | null;
    couponCode: string | null;
    amazonAsin: string | null;
    tiktokShopSku: string | null;
    commerceMeta: AffiliateCommerceMeta | null;
    status: OfferStatus;
  }>,
  actorUserId?: string
): AffiliateOfferRecord | null {
  const existing = db.select().from(affiliateOffers).where(eq(affiliateOffers.id, id)).get();
  if (!existing) return null;

  const destinationUrl = patch.destinationUrl
    ? assertStrictPublicDestinationUrl(patch.destinationUrl, "Destination URL")
    : existing.destinationUrl;

  db.update(affiliateOffers)
    .set({
      partnerName: patch.partnerName ?? existing.partnerName,
      niche: patch.niche !== undefined ? patch.niche : existing.niche,
      track: patch.track ?? existing.track,
      payoutModel: patch.payoutModel ?? existing.payoutModel,
      offerHook: patch.offerHook ?? existing.offerHook,
      destinationUrl,
      commissionPct: patch.commissionPct ?? existing.commissionPct,
      cookieDays: patch.cookieDays ?? existing.cookieDays,
      estEpcUsd: patch.estEpcUsd ?? existing.estEpcUsd,
      est12mLtvUsd: patch.est12mLtvUsd ?? existing.est12mLtvUsd,
      estLifetimeLtvUsd: patch.estLifetimeLtvUsd ?? existing.estLifetimeLtvUsd,
      trendDecayHours:
        patch.trendDecayHours !== undefined ? patch.trendDecayHours : existing.trendDecayHours,
      couponCode: patch.couponCode !== undefined ? patch.couponCode : existing.couponCode,
      amazonAsin: patch.amazonAsin !== undefined ? patch.amazonAsin : existing.amazonAsin,
      tiktokShopSku:
        patch.tiktokShopSku !== undefined ? patch.tiktokShopSku : existing.tiktokShopSku,
      commerceMetaJson:
        patch.commerceMeta !== undefined
          ? (patch.commerceMeta as Record<string, unknown> | null)
          : existing.commerceMetaJson,
      status: patch.status ?? existing.status,
    })
    .where(eq(affiliateOffers.id, id))
    .run();

  writeAuditLog({
    actor: "user",
    action: "affiliate_offer_updated",
    entityType: "affiliate_offer",
    entityId: id,
    status: "executed",
    details: { userId: actorUserId ?? null },
  });

  const row = db.select().from(affiliateOffers).where(eq(affiliateOffers.id, id)).get()!;
  return mapOfferRow(row);
}

export function deleteOffer(id: string, actorUserId?: string): boolean {
  const res = db.delete(affiliateOffers).where(eq(affiliateOffers.id, id)).run();
  if (res.changes > 0) {
    writeAuditLog({
      actor: "user",
      action: "affiliate_offer_deleted",
      entityType: "affiliate_offer",
      entityId: id,
      status: "executed",
      details: { userId: actorUserId ?? null },
    });
    return true;
  }
  return false;
}
