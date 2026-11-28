import crypto from "node:crypto";
import { desc, eq, or } from "drizzle-orm";
import type { LandingPageRecord, PostOptInMonetizationSlot } from "../../../shared/types";
import { db } from "../../db/client";
import { attributionEvents, experimentArms, landingPages } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { assertSafeHttpUrl, normalizeSlug } from "../affiliates/urlSafety";

export { renderLandingPageHtml } from "./landingPageHtml";

function validateLeadMagnetLocation(raw: string): string {
  const trimmed = raw.trim();
  if (/^\/lm\/[a-z0-9_-]+$/i.test(trimmed)) {
    return trimmed;
  }
  return assertSafeHttpUrl(trimmed, "Lead Magnet URL");
}

function mapLandingPageRow(
  row: typeof landingPages.$inferSelect,
  stats?: { views: number; optins: number }
): LandingPageRecord {
  return {
    id: row.id,
    slug: normalizeSlug(row.slug),
    niche: row.niche,
    headline: row.headline,
    subheadline: row.subheadline,
    leadMagnetTitle: row.leadMagnetTitle,
    leadMagnetUrl: row.leadMagnetUrl,
    ctaButtonText: row.ctaButtonText,
    linkedOfferId: row.linkedOfferId,
    linkedSequenceId: row.linkedSequenceId,
    postOptinSlot: (row.postOptinSlotJson ?? null) as PostOptInMonetizationSlot | null,
    experimentId: row.experimentId,
    disclosureText: row.disclosureText,
    viewsCount: stats?.views ?? 0,
    optinsCount: stats?.optins ?? 0,
    active: row.active,
    createdAt: row.createdAt,
  };
}

export function listLandingPages(): LandingPageRecord[] {
  const rows = db.select().from(landingPages).orderBy(desc(landingPages.createdAt)).all();
  const events = db.select().from(attributionEvents).all().filter((e) => !e.isSimulated);
  const stats = new Map<string, { views: number; optins: number }>();

  for (const ev of events) {
    if (!ev.lpId) continue;
    const entry = stats.get(ev.lpId) || { views: 0, optins: 0 };
    if (ev.eventType === "lp_view") entry.views += 1;
    else if (ev.eventType === "email_optin") entry.optins += 1;
    stats.set(ev.lpId, entry);
  }

  return rows.map((r) => mapLandingPageRow(r, stats.get(r.id)));
}

export function findLandingPageBySlug(rawSlug: string): typeof landingPages.$inferSelect | null {
  const clean = normalizeSlug(rawSlug);
  if (!clean) return null;
  const row = db
    .select()
    .from(landingPages)
    .where(or(eq(landingPages.slug, clean), eq(landingPages.slug, `/${clean}`)))
    .get();
  return row ?? null;
}

export function createLandingPage(
  input: {
    slug: string;
    niche?: string;
    headline: string;
    subheadline?: string | null;
    leadMagnetTitle: string;
    leadMagnetUrl?: string | null;
    ctaButtonText?: string;
    linkedOfferId?: string | null;
    linkedSequenceId?: string | null;
    postOptinSlot?: PostOptInMonetizationSlot | null;
    experimentId?: string | null;
    disclosureText?: string | null;
    active?: boolean;
  },
  actorUserId?: string
): LandingPageRecord {
  const cleanSlug = normalizeSlug(input.slug);
  if (!cleanSlug) throw new Error("INVALID_SLUG");
  if (findLandingPageBySlug(cleanSlug)) throw new Error("SLUG_EXISTS");

  const leadMagnetUrl = input.leadMagnetUrl
    ? validateLeadMagnetLocation(input.leadMagnetUrl)
    : null;

  if (input.postOptinSlot?.enabled && input.postOptinSlot.targetUrl) {
    assertSafeHttpUrl(input.postOptinSlot.targetUrl, "Post-Opt-In Slot URL");
  }

  const now = new Date().toISOString();
  const id = `lp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  db.insert(landingPages)
    .values({
      id,
      slug: cleanSlug,
      niche: input.niche ?? "tech-ai",
      headline: input.headline,
      subheadline: input.subheadline ?? null,
      leadMagnetTitle: input.leadMagnetTitle,
      leadMagnetUrl,
      ctaButtonText: input.ctaButtonText || "Send Me The Kit",
      linkedOfferId: input.linkedOfferId ?? null,
      linkedSequenceId: input.linkedSequenceId ?? null,
      postOptinSlotJson: (input.postOptinSlot ?? null) as Record<string, unknown> | null,
      experimentId: input.experimentId ?? null,
      disclosureText:
        input.disclosureText ??
        "Affiliate Disclosure (#ad): We may earn a commission from partner links on this page.",
      active: input.active ?? true,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "landing_page_created",
    entityType: "landing_page",
    entityId: id,
    status: "executed",
    details: { slug: cleanSlug, active: input.active ?? true, userId: actorUserId ?? null },
  });

  return mapLandingPageRow(db.select().from(landingPages).where(eq(landingPages.id, id)).get()!);
}

export function updateLandingPage(
  id: string,
  patch: Partial<{
    slug: string;
    niche: string;
    headline: string;
    subheadline: string | null;
    leadMagnetTitle: string;
    leadMagnetUrl: string | null;
    ctaButtonText: string;
    linkedOfferId: string | null;
    linkedSequenceId: string | null;
    postOptinSlot: PostOptInMonetizationSlot | null;
    experimentId: string | null;
    disclosureText: string | null;
    active: boolean;
  }>,
  actorUserId?: string
): LandingPageRecord | null {
  const existing = db.select().from(landingPages).where(eq(landingPages.id, id)).get();
  if (!existing) return null;

  const nextSlug = patch.slug ? normalizeSlug(patch.slug) : normalizeSlug(existing.slug);
  const leadMagnetUrl =
    patch.leadMagnetUrl !== undefined
      ? patch.leadMagnetUrl
        ? validateLeadMagnetLocation(patch.leadMagnetUrl)
        : null
      : existing.leadMagnetUrl;

  if (patch.postOptinSlot?.enabled && patch.postOptinSlot.targetUrl) {
    assertSafeHttpUrl(patch.postOptinSlot.targetUrl, "Post-Opt-In Slot URL");
  }

  db.update(landingPages)
    .set({
      slug: nextSlug,
      niche: patch.niche !== undefined ? patch.niche : existing.niche,
      headline: patch.headline ?? existing.headline,
      subheadline: patch.subheadline !== undefined ? patch.subheadline : existing.subheadline,
      leadMagnetTitle: patch.leadMagnetTitle ?? existing.leadMagnetTitle,
      leadMagnetUrl,
      ctaButtonText: patch.ctaButtonText ?? existing.ctaButtonText,
      linkedOfferId:
        patch.linkedOfferId !== undefined ? patch.linkedOfferId : existing.linkedOfferId,
      linkedSequenceId:
        patch.linkedSequenceId !== undefined
          ? patch.linkedSequenceId
          : existing.linkedSequenceId,
      postOptinSlotJson:
        patch.postOptinSlot !== undefined
          ? (patch.postOptinSlot as Record<string, unknown> | null)
          : existing.postOptinSlotJson,
      experimentId:
        patch.experimentId !== undefined ? patch.experimentId : existing.experimentId,
      disclosureText:
        patch.disclosureText !== undefined ? patch.disclosureText : existing.disclosureText,
      active: patch.active ?? existing.active,
    })
    .where(eq(landingPages.id, id))
    .run();

  writeAuditLog({
    actor: "user",
    action: "landing_page_updated",
    entityType: "landing_page",
    entityId: id,
    status: "executed",
    details: { slug: nextSlug, userId: actorUserId ?? null },
  });

  return mapLandingPageRow(db.select().from(landingPages).where(eq(landingPages.id, id)).get()!);
}

export function deleteLandingPage(id: string, actorUserId?: string): boolean {
  const res = db.delete(landingPages).where(eq(landingPages.id, id)).run();
  if (res.changes > 0) {
    writeAuditLog({
      actor: "user",
      action: "landing_page_deleted",
      entityType: "landing_page",
      entityId: id,
      status: "executed",
      details: { userId: actorUserId ?? null },
    });
    return true;
  }
  return false;
}

export function recordLandingPageView(
  page: typeof landingPages.$inferSelect,
  query: Record<string, unknown>,
  selectedArm?: typeof experimentArms.$inferSelect | null
): string {
  const now = new Date().toISOString();
  const eventId = `evt_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
  const clipId =
    typeof query.clip_id === "string" && query.clip_id.trim() ? query.clip_id.trim() : null;
  const linkId =
    typeof query.link_id === "string" && query.link_id.trim() ? query.link_id.trim() : null;
  const platform =
    typeof query.platform === "string" && query.platform.trim() ? query.platform.trim() : "web";

  db.insert(attributionEvents)
    .values({
      id: eventId,
      eventType: "lp_view",
      clipId,
      offerId: page.linkedOfferId,
      linkId,
      lpId: page.id,
      experimentId: page.experimentId,
      armId: selectedArm?.id ?? null,
      subscriberId: null,
      platform,
      subIdRaw: selectedArm ? `${normalizeSlug(page.slug)}_${selectedArm.label}` : normalizeSlug(page.slug),
      amountUsd: 0,
      isRecurring: false,
      isSimulated: false,
      metadataJson: { slug: normalizeSlug(page.slug), armId: selectedArm?.id ?? null },
      occurredAt: now,
    })
    .run();

  return eventId;
}
