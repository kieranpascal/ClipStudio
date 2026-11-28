import crypto from "node:crypto";
import { desc, eq, or } from "drizzle-orm";
import type { CloakedLinkRecord } from "../../../shared/types";
import { db } from "../../db/client";
import { affiliateOffers, cloakedLinks } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import {
  resolveCloakedRedirect,
  sanitizeDeviceRouting,
  sanitizeGeoRouting,
  type RedirectRequestMeta,
} from "./smartRoutingHelpers";
import {
  assertStrictPublicDestinationUrl,
  normalizeSlug,
} from "./urlSafety";

export { resolveCloakedRedirect, type RedirectRequestMeta };

function mapLinkRow(row: typeof cloakedLinks.$inferSelect): CloakedLinkRecord {
  return {
    id: row.id,
    slug: normalizeSlug(row.slug),
    label: row.label,
    defaultOfferId: row.defaultOfferId,
    defaultLpId: row.defaultLpId,
    experimentId: row.experimentId,
    subIdTemplate: row.subIdTemplate,
    fallbackOfferId: row.fallbackOfferId ?? null,
    fallbackUrl: row.fallbackUrl ?? null,
    geoRouting: row.geoRoutingJson ?? null,
    deviceRouting: row.deviceRoutingJson ?? null,
    failoverActive: Boolean(row.failoverActive),
    failoverReason: row.failoverReason ?? null,
    clickCount: row.clickCount,
    active: row.active,
    createdAt: row.createdAt,
  };
}

export function listCloakedLinks(): CloakedLinkRecord[] {
  return db
    .select()
    .from(cloakedLinks)
    .orderBy(desc(cloakedLinks.createdAt))
    .all()
    .map(mapLinkRow);
}

export function createCloakedLink(
  input: {
    slug: string;
    label: string;
    defaultOfferId: string;
    defaultLpId?: string | null;
    experimentId?: string | null;
    subIdTemplate?: string | null;
    fallbackOfferId?: string | null;
    fallbackUrl?: string | null;
    geoRouting?: Record<string, string> | null;
    deviceRouting?: { mobile?: string; desktop?: string } | null;
    failoverActive?: boolean;
    active?: boolean;
  },
  actorUserId?: string
): CloakedLinkRecord {
  const cleanSlug = normalizeSlug(input.slug);
  if (!cleanSlug) throw new Error("INVALID_SLUG");

  const offer = db
    .select()
    .from(affiliateOffers)
    .where(eq(affiliateOffers.id, input.defaultOfferId))
    .get();
  if (!offer) throw new Error("OFFER_NOT_FOUND");
  assertStrictPublicDestinationUrl(offer.destinationUrl, "Offer destination URL");

  if (input.fallbackOfferId) {
    const fbOffer = db
      .select()
      .from(affiliateOffers)
      .where(eq(affiliateOffers.id, input.fallbackOfferId))
      .get();
    if (!fbOffer) throw new Error("FALLBACK_OFFER_NOT_FOUND");
    assertStrictPublicDestinationUrl(fbOffer.destinationUrl, "Fallback offer destination URL");
  }

  const safeFallbackUrl = input.fallbackUrl
    ? assertStrictPublicDestinationUrl(input.fallbackUrl, "Fallback URL")
    : null;
  const safeGeo = sanitizeGeoRouting(input.geoRouting);
  const safeDevice = sanitizeDeviceRouting(input.deviceRouting);

  const dup = db
    .select()
    .from(cloakedLinks)
    .where(or(eq(cloakedLinks.slug, cleanSlug), eq(cloakedLinks.slug, `/${cleanSlug}`)))
    .get();
  if (dup) throw new Error("SLUG_EXISTS");

  const id = `go_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();

  db.insert(cloakedLinks)
    .values({
      id,
      slug: cleanSlug,
      label: input.label,
      defaultOfferId: input.defaultOfferId,
      defaultLpId: input.defaultLpId ?? null,
      experimentId: input.experimentId ?? null,
      subIdTemplate: input.subIdTemplate ?? "{clipId}_{platform}_{variant}",
      fallbackOfferId: input.fallbackOfferId ?? null,
      fallbackUrl: safeFallbackUrl,
      geoRoutingJson: safeGeo,
      deviceRoutingJson: safeDevice,
      failoverActive: input.failoverActive ?? false,
      failoverReason: null,
      clickCount: 0,
      active: input.active ?? true,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "cloaked_link_created",
    entityType: "cloaked_link",
    entityId: id,
    status: "executed",
    details: { slug: cleanSlug, offerId: input.defaultOfferId, userId: actorUserId ?? null },
  });

  return mapLinkRow(db.select().from(cloakedLinks).where(eq(cloakedLinks.id, id)).get()!);
}

export function updateCloakedLink(
  id: string,
  patch: Partial<{
    slug: string;
    label: string;
    defaultOfferId: string;
    defaultLpId: string | null;
    experimentId: string | null;
    subIdTemplate: string | null;
    fallbackOfferId: string | null;
    fallbackUrl: string | null;
    geoRouting: Record<string, string> | null;
    deviceRouting: { mobile?: string; desktop?: string } | null;
    failoverActive: boolean;
    active: boolean;
  }>,
  actorUserId?: string
): CloakedLinkRecord | null {
  const existing = db.select().from(cloakedLinks).where(eq(cloakedLinks.id, id)).get();
  if (!existing) return null;

  const nextSlug = patch.slug ? normalizeSlug(patch.slug) : existing.slug;
  if (patch.defaultOfferId) {
    const offer = db
      .select()
      .from(affiliateOffers)
      .where(eq(affiliateOffers.id, patch.defaultOfferId))
      .get();
    if (!offer) throw new Error("OFFER_NOT_FOUND");
    assertStrictPublicDestinationUrl(offer.destinationUrl, "Offer destination URL");
  }
  if (patch.fallbackOfferId) {
    const fbOffer = db
      .select()
      .from(affiliateOffers)
      .where(eq(affiliateOffers.id, patch.fallbackOfferId))
      .get();
    if (!fbOffer) throw new Error("FALLBACK_OFFER_NOT_FOUND");
    assertStrictPublicDestinationUrl(fbOffer.destinationUrl, "Fallback offer destination URL");
  }

  const nextFallbackUrl =
    patch.fallbackUrl !== undefined
      ? patch.fallbackUrl
        ? assertStrictPublicDestinationUrl(patch.fallbackUrl, "Fallback URL")
        : null
      : existing.fallbackUrl;

  const nextGeo =
    patch.geoRouting !== undefined ? sanitizeGeoRouting(patch.geoRouting) : existing.geoRoutingJson;
  const nextDevice =
    patch.deviceRouting !== undefined
      ? sanitizeDeviceRouting(patch.deviceRouting)
      : existing.deviceRoutingJson;

  db.update(cloakedLinks)
    .set({
      slug: nextSlug,
      label: patch.label ?? existing.label,
      defaultOfferId: patch.defaultOfferId ?? existing.defaultOfferId,
      defaultLpId: patch.defaultLpId !== undefined ? patch.defaultLpId : existing.defaultLpId,
      experimentId: patch.experimentId !== undefined ? patch.experimentId : existing.experimentId,
      subIdTemplate:
        patch.subIdTemplate !== undefined ? patch.subIdTemplate : existing.subIdTemplate,
      fallbackOfferId:
        patch.fallbackOfferId !== undefined ? patch.fallbackOfferId : existing.fallbackOfferId,
      fallbackUrl: nextFallbackUrl,
      geoRoutingJson: nextGeo,
      deviceRoutingJson: nextDevice,
      failoverActive:
        patch.failoverActive !== undefined ? patch.failoverActive : existing.failoverActive,
      ...(patch.failoverActive === false ? { failoverReason: null } : {}),
      active: patch.active ?? existing.active,
    })
    .where(eq(cloakedLinks.id, id))
    .run();

  writeAuditLog({
    actor: "user",
    action: "cloaked_link_updated",
    entityType: "cloaked_link",
    entityId: id,
    status: "executed",
    details: { slug: nextSlug, userId: actorUserId ?? null },
  });

  return mapLinkRow(db.select().from(cloakedLinks).where(eq(cloakedLinks.id, id)).get()!);
}

export function deleteCloakedLink(id: string, actorUserId?: string): boolean {
  const res = db.delete(cloakedLinks).where(eq(cloakedLinks.id, id)).run();
  if (res.changes > 0) {
    writeAuditLog({
      actor: "user",
      action: "cloaked_link_deleted",
      entityType: "cloaked_link",
      entityId: id,
      status: "executed",
      details: { userId: actorUserId ?? null },
    });
    return true;
  }
  return false;
}
