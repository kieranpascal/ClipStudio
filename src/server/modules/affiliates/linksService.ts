import crypto from "node:crypto";
import { desc, eq, or, sql } from "drizzle-orm";
import type { CloakedLinkRecord } from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  attributionEvents,
  cloakedLinks,
  experimentArms,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { appendSubIdParams, assertSafeHttpUrl, normalizeSlug } from "./urlSafety";

function mapLinkRow(row: typeof cloakedLinks.$inferSelect): CloakedLinkRecord {
  return {
    id: row.id,
    slug: normalizeSlug(row.slug),
    label: row.label,
    defaultOfferId: row.defaultOfferId,
    defaultLpId: row.defaultLpId,
    experimentId: row.experimentId,
    subIdTemplate: row.subIdTemplate,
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
  assertSafeHttpUrl(offer.destinationUrl, "Offer destination URL");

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
    assertSafeHttpUrl(offer.destinationUrl, "Offer destination URL");
  }

  db.update(cloakedLinks)
    .set({
      slug: nextSlug,
      label: patch.label ?? existing.label,
      defaultOfferId: patch.defaultOfferId ?? existing.defaultOfferId,
      defaultLpId: patch.defaultLpId !== undefined ? patch.defaultLpId : existing.defaultLpId,
      experimentId: patch.experimentId !== undefined ? patch.experimentId : existing.experimentId,
      subIdTemplate:
        patch.subIdTemplate !== undefined ? patch.subIdTemplate : existing.subIdTemplate,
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

function pickWeightedArm(
  arms: Array<typeof experimentArms.$inferSelect>
): typeof experimentArms.$inferSelect | null {
  if (arms.length === 0) return null;
  const totalWeight = arms.reduce((sum, a) => sum + Math.max(1, a.trafficWeightPct || 1), 0);
  let cursor = Math.random() * totalWeight;
  for (const arm of arms) {
    cursor -= Math.max(1, arm.trafficWeightPct || 1);
    if (cursor <= 0) return arm;
  }
  return arms[0];
}

function buildSubId(
  template: string | null,
  clipId: string | null,
  platform: string,
  variant: string
): string {
  const c = clipId || "direct";
  const p = platform.replace(/[^a-zA-Z0-9_-]+/g, "").toLowerCase() || "web";
  const v = variant.replace(/[^a-zA-Z0-9_-]+/g, "") || "default";
  if (template && template.includes("{")) {
    return template
      .replace(/\{clipId\}/gi, c)
      .replace(/\{platform\}/gi, p)
      .replace(/\{variant\}/gi, v);
  }
  return `${c}_${p}_${v}`;
}

export function resolveCloakedRedirect(
  rawSlug: string,
  query: Record<string, unknown>
): {
  redirectUrl: string;
  clickId: string;
  linkId: string;
  offerId: string;
  armId: string | null;
} {
  const cleanSlug = normalizeSlug(rawSlug);
  const link = db
    .select()
    .from(cloakedLinks)
    .where(or(eq(cloakedLinks.slug, cleanSlug), eq(cloakedLinks.slug, `/${cleanSlug}`)))
    .get();

  if (!link || !link.active) {
    throw new Error("LINK_NOT_FOUND");
  }

  let selectedArmId: string | null = null;
  let targetOfferId = link.defaultOfferId;
  let targetUrlOverride: string | null = null;
  let armVariantLabel: string | null = null;

  if (link.experimentId) {
    const arms = db
      .select()
      .from(experimentArms)
      .where(eq(experimentArms.experimentId, link.experimentId))
      .all();
    const chosen = pickWeightedArm(arms);
    if (chosen) {
      selectedArmId = chosen.id;
      armVariantLabel = chosen.label;
      const payload = (chosen.payloadJson || {}) as Record<string, unknown>;
      if (typeof payload.offerId === "string" && payload.offerId.trim()) {
        targetOfferId = payload.offerId.trim();
      }
      if (typeof payload.destinationUrl === "string" && payload.destinationUrl.trim()) {
        targetUrlOverride = payload.destinationUrl.trim();
      }
      db.update(experimentArms)
        .set({ impressions: sql`${experimentArms.impressions} + 1` })
        .where(eq(experimentArms.id, chosen.id))
        .run();
    }
  }

  const offer = db
    .select()
    .from(affiliateOffers)
    .where(eq(affiliateOffers.id, targetOfferId))
    .get();
  if (!offer && !targetUrlOverride) {
    throw new Error("OFFER_NOT_FOUND");
  }

  const rawDestination = targetUrlOverride || offer!.destinationUrl;
  const safeDestination = assertSafeHttpUrl(rawDestination, "Redirect destination");

  const clipId =
    typeof query.clip_id === "string" && query.clip_id.trim()
      ? query.clip_id.trim().slice(0, 80)
      : typeof query.clipId === "string" && query.clipId.trim()
        ? query.clipId.trim().slice(0, 80)
        : null;
  const platform =
    typeof query.platform === "string" && query.platform.trim()
      ? query.platform.trim().slice(0, 40)
      : "web";
  const variant =
    typeof query.variant === "string" && query.variant.trim()
      ? query.variant.trim().slice(0, 40)
      : armVariantLabel || "default";

  const clickId = crypto.randomUUID();
  const subid = buildSubId(link.subIdTemplate, clipId, platform, variant);
  const redirectUrl = appendSubIdParams(safeDestination, {
    subid,
    clickId,
  });

  const now = new Date().toISOString();
  const eventId = `evt_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;

  db.insert(attributionEvents)
    .values({
      id: eventId,
      eventType: "link_click",
      clipId,
      offerId: offer?.id || targetOfferId,
      linkId: link.id,
      lpId: link.defaultLpId,
      experimentId: link.experimentId,
      armId: selectedArmId,
      subscriberId: null,
      platform,
      subIdRaw: subid,
      amountUsd: 0,
      isRecurring: false,
      isSimulated: false,
      metadataJson: {
        clickId,
        slug: cleanSlug,
        variant,
        destinationHost: new URL(safeDestination).hostname,
      },
      occurredAt: now,
    })
    .run();

  db.update(cloakedLinks)
    .set({ clickCount: sql`${cloakedLinks.clickCount} + 1` })
    .where(eq(cloakedLinks.id, link.id))
    .run();

  return {
    redirectUrl,
    clickId,
    linkId: link.id,
    offerId: offer?.id || targetOfferId,
    armId: selectedArmId,
  };
}
