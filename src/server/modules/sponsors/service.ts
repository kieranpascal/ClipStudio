import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  MediaKitConfig,
  MediaKitLivePayload,
  SponsorDealDetail,
  SponsorMediaKitRecord,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  attributionEvents,
  clips,
  sponsorsAndMediakit,
  subscribers,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

const MEDIAKIT_PROFILE_ID = "mediakit_primary";

const DEFAULT_MEDIAKIT_CONFIG: MediaKitConfig = {
  creatorName: "ClipStudio Creator Network",
  handle: "@clipstudio",
  tagline: "Short-Form Vertical Distribution, Native Commerce & High-Intent Email Bridges",
  niche: "tech-ai",
  contactEmail: "partners@clipstudio.local",
  basePostRateUsd: 1200,
  usageRightsPct: 35,
  exclusivityPct: 75,
  bundlePostsCount: 5,
  bundleDiscountPct: 15,
  featuredNiches: ["tech-ai", "finance", "gaming"],
};

function mapSponsorRow(row: typeof sponsorsAndMediakit.$inferSelect): SponsorMediaKitRecord {
  return {
    id: row.id,
    recordType: row.recordType as SponsorMediaKitRecord["recordType"],
    brand: row.brand,
    niche: row.niche,
    dealModel: row.dealModel,
    spendUsd: row.spendUsd,
    estMonthlyUsd: row.estMonthlyUsd,
    avg30dRoiPct: row.avg30dRoiPct,
    ctaHook: row.ctaHook,
    status: row.status,
    mediakitConfig: row.mediakitConfigJson ?? null,
    updatedAt: row.updatedAt,
  };
}

export function listSponsorDeals(): SponsorMediaKitRecord[] {
  return db
    .select()
    .from(sponsorsAndMediakit)
    .where(eq(sponsorsAndMediakit.recordType, "sponsor_deal"))
    .orderBy(desc(sponsorsAndMediakit.updatedAt))
    .all()
    .map(mapSponsorRow);
}

export function createSponsorDeal(
  input: {
    brand: string;
    niche?: string | null;
    dealModel?: string;
    spendUsd?: number;
    estMonthlyUsd?: number;
    avg30dRoiPct?: number;
    ctaHook?: string | null;
    status?: string;
    deliverables?: string[];
    invoiceStatus?: "draft" | "sent" | "paid" | "overdue";
    burnRateCtrPer100Usd?: number;
    linkedClipIds?: string[];
    notes?: string;
  },
  actorUserId?: string
): SponsorMediaKitRecord {
  const id = `sp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();
  const detail: SponsorDealDetail = {
    deliverables: input.deliverables ?? [],
    invoiceStatus: input.invoiceStatus ?? "draft",
    burnRateCtrPer100Usd: input.burnRateCtrPer100Usd,
    linkedClipIds: input.linkedClipIds ?? [],
    notes: input.notes,
  };

  db.insert(sponsorsAndMediakit)
    .values({
      id,
      recordType: "sponsor_deal",
      brand: input.brand,
      niche: input.niche ?? "tech-ai",
      dealModel: input.dealModel ?? "flat_fee",
      spendUsd: input.spendUsd ?? 0,
      estMonthlyUsd: input.estMonthlyUsd ?? 1500,
      avg30dRoiPct: input.avg30dRoiPct ?? 120,
      ctaHook: input.ctaHook ?? null,
      status: input.status ?? "prospect",
      mediakitConfigJson: detail as Record<string, unknown>,
      updatedAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "sponsor_deal_created",
    entityType: "sponsor",
    entityId: id,
    status: "executed",
    details: { brand: input.brand, userId: actorUserId ?? null },
  });

  return mapSponsorRow(
    db.select().from(sponsorsAndMediakit).where(eq(sponsorsAndMediakit.id, id)).get()!
  );
}

export function updateSponsorDeal(
  id: string,
  patch: Partial<{
    brand: string;
    niche: string | null;
    dealModel: string;
    spendUsd: number;
    estMonthlyUsd: number;
    avg30dRoiPct: number;
    ctaHook: string | null;
    status: string;
    deliverables: string[];
    invoiceStatus: "draft" | "sent" | "paid" | "overdue";
    burnRateCtrPer100Usd: number;
    linkedClipIds: string[];
    notes: string;
  }>,
  actorUserId?: string
): SponsorMediaKitRecord | null {
  const existing = db
    .select()
    .from(sponsorsAndMediakit)
    .where(eq(sponsorsAndMediakit.id, id))
    .get();
  if (!existing || existing.recordType !== "sponsor_deal") return null;

  const prevDetail = (existing.mediakitConfigJson || {}) as SponsorDealDetail;
  const nextDetail: SponsorDealDetail = {
    deliverables: patch.deliverables ?? prevDetail.deliverables ?? [],
    invoiceStatus: patch.invoiceStatus ?? prevDetail.invoiceStatus ?? "draft",
    burnRateCtrPer100Usd: patch.burnRateCtrPer100Usd ?? prevDetail.burnRateCtrPer100Usd,
    linkedClipIds: patch.linkedClipIds ?? prevDetail.linkedClipIds ?? [],
    notes: patch.notes !== undefined ? patch.notes : prevDetail.notes,
  };
  const now = new Date().toISOString();

  db.update(sponsorsAndMediakit)
    .set({
      brand: patch.brand ?? existing.brand,
      niche: patch.niche !== undefined ? patch.niche : existing.niche,
      dealModel: patch.dealModel ?? existing.dealModel,
      spendUsd: patch.spendUsd ?? existing.spendUsd,
      estMonthlyUsd: patch.estMonthlyUsd ?? existing.estMonthlyUsd,
      avg30dRoiPct: patch.avg30dRoiPct ?? existing.avg30dRoiPct,
      ctaHook: patch.ctaHook !== undefined ? patch.ctaHook : existing.ctaHook,
      status: patch.status ?? existing.status,
      mediakitConfigJson: nextDetail as Record<string, unknown>,
      updatedAt: now,
    })
    .where(eq(sponsorsAndMediakit.id, id))
    .run();

  writeAuditLog({
    actor: "user",
    action: "sponsor_deal_updated",
    entityType: "sponsor",
    entityId: id,
    status: "executed",
    details: { userId: actorUserId ?? null },
  });

  return mapSponsorRow(
    db.select().from(sponsorsAndMediakit).where(eq(sponsorsAndMediakit.id, id)).get()!
  );
}

export function deleteSponsorDeal(id: string, actorUserId?: string): boolean {
  const res = db.delete(sponsorsAndMediakit).where(eq(sponsorsAndMediakit.id, id)).run();
  if (res.changes > 0) {
    writeAuditLog({
      actor: "user",
      action: "sponsor_deal_deleted",
      entityType: "sponsor",
      entityId: id,
      status: "executed",
      details: { userId: actorUserId ?? null },
    });
    return true;
  }
  return false;
}

export function getMediaKitConfig(): MediaKitConfig {
  const row = db
    .select()
    .from(sponsorsAndMediakit)
    .where(eq(sponsorsAndMediakit.id, MEDIAKIT_PROFILE_ID))
    .get();
  if (!row || !row.mediakitConfigJson) {
    return { ...DEFAULT_MEDIAKIT_CONFIG };
  }
  return {
    ...DEFAULT_MEDIAKIT_CONFIG,
    ...(row.mediakitConfigJson as Partial<MediaKitConfig>),
  };
}

export function updateMediaKitConfig(
  config: MediaKitConfig,
  actorUserId?: string
): MediaKitConfig {
  const now = new Date().toISOString();
  db.insert(sponsorsAndMediakit)
    .values({
      id: MEDIAKIT_PROFILE_ID,
      recordType: "media_kit_profile",
      brand: config.creatorName,
      niche: config.niche,
      dealModel: "media_kit",
      spendUsd: 0,
      estMonthlyUsd: config.basePostRateUsd,
      avg30dRoiPct: 0,
      ctaHook: config.tagline,
      status: "active",
      mediakitConfigJson: config as unknown as Record<string, unknown>,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: sponsorsAndMediakit.id,
      set: {
        brand: config.creatorName,
        niche: config.niche,
        estMonthlyUsd: config.basePostRateUsd,
        ctaHook: config.tagline,
        mediakitConfigJson: config as unknown as Record<string, unknown>,
        updatedAt: now,
      },
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "mediakit_config_updated",
    entityType: "mediakit",
    entityId: MEDIAKIT_PROFILE_ID,
    status: "executed",
    details: { basePostRateUsd: config.basePostRateUsd, userId: actorUserId ?? null },
  });

  return config;
}

export function calculateRateCard(config: MediaKitConfig): MediaKitLivePayload["rateCard"] {
  const singlePostUsd = Math.round(config.basePostRateUsd);
  const withUsageRightsUsd = Math.round(singlePostUsd * (1 + config.usageRightsPct / 100));
  const withExclusivityUsd = Math.round(singlePostUsd * (1 + config.exclusivityPct / 100));
  const fullBuyoutUsd = Math.round(
    singlePostUsd * (1 + config.usageRightsPct / 100 + config.exclusivityPct / 100)
  );
  const count = Math.max(2, config.bundlePostsCount || 5);
  const grossBundle = singlePostUsd * count;
  const bundleTotalUsd = Math.round(grossBundle * (1 - config.bundleDiscountPct / 100));
  const bundlePerPostUsd = Math.round(bundleTotalUsd / count);
  const bundleSavingsUsd = Math.max(0, grossBundle - bundleTotalUsd);

  return {
    singlePostUsd,
    withUsageRightsUsd,
    withExclusivityUsd,
    fullBuyoutUsd,
    bundleTotalUsd,
    bundlePerPostUsd,
    bundleSavingsUsd,
  };
}

export function computeLiveMediaKitPayload(): MediaKitLivePayload {
  const config = getMediaKitConfig();
  const clipRows = db.select().from(clips).all();
  const events = db.select().from(attributionEvents).all().filter((e) => !e.isSimulated);
  const subs = db.select().from(subscribers).all();
  const offers = db.select().from(affiliateOffers).all();
  const sponsors = listSponsorDeals();

  const totalClipViews = clipRows.reduce((sum, c) => sum + (c.views || 0), 0);
  const totalLinkClicks = events.filter((e) => e.eventType === "link_click").length;
  const totalLpViews = events.filter((e) => e.eventType === "lp_view").length;
  const totalConversions = events.filter((e) =>
    ["conversion_initial", "conversion_renewal", "coupon_redeem", "bounty_payout"].includes(
      e.eventType
    )
  ).length;
  const liveAttributedRevenueUsd = Number(
    events.reduce((sum, e) => sum + e.amountUsd, 0).toFixed(2)
  );

  return {
    config,
    metrics: {
      totalClips: clipRows.length,
      publishedClips: clipRows.filter((c) => c.publishStatus === "published").length,
      totalClipViews,
      totalLinkClicks,
      totalLpViews,
      totalSubscribers: subs.filter((s) => s.status === "active").length,
      totalConversions,
      liveAttributedRevenueUsd,
      activePartnersCount: offers.filter((o) => o.status === "active").length,
    },
    rateCard: calculateRateCard(config),
    activeSponsors: sponsors.slice(0, 6).map((s) => ({
      id: s.id,
      brand: s.brand,
      niche: s.niche,
      dealModel: s.dealModel,
      status: s.status,
    })),
    generatedAt: new Date().toISOString(),
  };
}
