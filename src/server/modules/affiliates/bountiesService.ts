import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type { ClippingBountyRecord, ClippingBountyStatus } from "../../../shared/types";
import { db } from "../../db/client";
import { attributionEvents, clippingBounties } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { assertSafeHttpUrl } from "./urlSafety";

function computeBountyDerived(row: typeof clippingBounties.$inferSelect): {
  projectedPayoutUsd: number;
  verifiedPayoutUsd: number;
  remainingBudgetUsd: number;
} {
  const urls = Array.isArray(row.submittedClipUrlsJson) ? row.submittedClipUrlsJson : [];
  const clipCount = Math.max(1, urls.length);
  const rawProjected = (row.verifiedViews / 1000) * row.cpmRateUsd;
  const capped = Math.min(rawProjected, row.maxPayoutPerClipUsd * clipCount, row.totalBudgetUsd);
  const remaining = Math.max(0, row.totalBudgetUsd - row.earnedUsd);
  return {
    projectedPayoutUsd: Number(capped.toFixed(2)),
    verifiedPayoutUsd: Number(row.earnedUsd.toFixed(2)),
    remainingBudgetUsd: Number(remaining.toFixed(2)),
  };
}

function mapBountyRow(row: typeof clippingBounties.$inferSelect): ClippingBountyRecord {
  const derived = computeBountyDerived(row);
  return {
    id: row.id,
    brandName: row.brandName,
    platform: row.platform,
    cpmRateUsd: row.cpmRateUsd,
    totalBudgetUsd: row.totalBudgetUsd,
    maxPayoutPerClipUsd: row.maxPayoutPerClipUsd,
    requiredHashtagsOrLogo: row.requiredHashtagsOrLogo,
    complianceRules: row.complianceRules,
    submittedClipUrls: Array.isArray(row.submittedClipUrlsJson) ? row.submittedClipUrlsJson : [],
    verifiedViews: row.verifiedViews,
    earnedUsd: Number(row.earnedUsd.toFixed(2)),
    projectedPayoutUsd: derived.projectedPayoutUsd,
    verifiedPayoutUsd: derived.verifiedPayoutUsd,
    remainingBudgetUsd: derived.remainingBudgetUsd,
    status: row.status as ClippingBountyStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listBounties(): {
  bounties: ClippingBountyRecord[];
  summary: {
    activeCount: number;
    totalPoolUsd: number;
    remainingPoolUsd: number;
    totalVerifiedViews: number;
    totalEarnedUsd: number;
  };
} {
  const rows = db.select().from(clippingBounties).orderBy(desc(clippingBounties.updatedAt)).all();
  const bounties = rows.map(mapBountyRow);
  return {
    bounties,
    summary: {
      activeCount: bounties.filter((b) => b.status === "active").length,
      totalPoolUsd: Number(bounties.reduce((s, b) => s + b.totalBudgetUsd, 0).toFixed(2)),
      remainingPoolUsd: Number(bounties.reduce((s, b) => s + b.remainingBudgetUsd, 0).toFixed(2)),
      totalVerifiedViews: bounties.reduce((s, b) => s + b.verifiedViews, 0),
      totalEarnedUsd: Number(bounties.reduce((s, b) => s + b.earnedUsd, 0).toFixed(2)),
    },
  };
}

export function createBounty(
  input: {
    brandName: string;
    platform?: string;
    cpmRateUsd: number;
    totalBudgetUsd: number;
    maxPayoutPerClipUsd: number;
    requiredHashtagsOrLogo?: string | null;
    complianceRules?: string | null;
    submittedClipUrls?: string[];
    verifiedViews?: number;
    earnedUsd?: number;
    status?: ClippingBountyStatus;
  },
  actorUserId?: string
): ClippingBountyRecord {
  const now = new Date().toISOString();
  const id = `bty_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const urls = (input.submittedClipUrls || []).map((u) => assertSafeHttpUrl(u, "Clip URL"));

  db.insert(clippingBounties)
    .values({
      id,
      brandName: input.brandName,
      platform: input.platform || "TikTok",
      cpmRateUsd: input.cpmRateUsd,
      totalBudgetUsd: input.totalBudgetUsd,
      maxPayoutPerClipUsd: input.maxPayoutPerClipUsd,
      requiredHashtagsOrLogo: input.requiredHashtagsOrLogo || null,
      complianceRules: input.complianceRules || null,
      submittedClipUrlsJson: urls,
      verifiedViews: input.verifiedViews ?? 0,
      earnedUsd: input.earnedUsd ?? 0,
      status: input.status ?? "active",
      createdAt: now,
      updatedAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "clipping_bounty_created",
    entityType: "clipping_bounty",
    entityId: id,
    status: "executed",
    details: { brandName: input.brandName, cpmRateUsd: input.cpmRateUsd, userId: actorUserId ?? null },
  });

  const row = db.select().from(clippingBounties).where(eq(clippingBounties.id, id)).get()!;
  return mapBountyRow(row);
}

export function updateBounty(
  id: string,
  patch: Partial<{
    brandName: string;
    platform: string;
    cpmRateUsd: number;
    totalBudgetUsd: number;
    maxPayoutPerClipUsd: number;
    requiredHashtagsOrLogo: string | null;
    complianceRules: string | null;
    submittedClipUrls: string[];
    verifiedViews: number;
    earnedUsd: number;
    status: ClippingBountyStatus;
  }>,
  actorUserId?: string
): ClippingBountyRecord | null {
  const existing = db.select().from(clippingBounties).where(eq(clippingBounties.id, id)).get();
  if (!existing) return null;

  const urls = patch.submittedClipUrls
    ? patch.submittedClipUrls.map((u) => assertSafeHttpUrl(u, "Clip URL"))
    : existing.submittedClipUrlsJson;
  const now = new Date().toISOString();

  db.update(clippingBounties)
    .set({
      brandName: patch.brandName ?? existing.brandName,
      platform: patch.platform ?? existing.platform,
      cpmRateUsd: patch.cpmRateUsd ?? existing.cpmRateUsd,
      totalBudgetUsd: patch.totalBudgetUsd ?? existing.totalBudgetUsd,
      maxPayoutPerClipUsd: patch.maxPayoutPerClipUsd ?? existing.maxPayoutPerClipUsd,
      requiredHashtagsOrLogo:
        patch.requiredHashtagsOrLogo !== undefined
          ? patch.requiredHashtagsOrLogo
          : existing.requiredHashtagsOrLogo,
      complianceRules:
        patch.complianceRules !== undefined ? patch.complianceRules : existing.complianceRules,
      submittedClipUrlsJson: urls,
      verifiedViews: patch.verifiedViews ?? existing.verifiedViews,
      earnedUsd: patch.earnedUsd ?? existing.earnedUsd,
      status: patch.status ?? existing.status,
      updatedAt: now,
    })
    .where(eq(clippingBounties.id, id))
    .run();

  writeAuditLog({
    actor: "user",
    action: "clipping_bounty_updated",
    entityType: "clipping_bounty",
    entityId: id,
    status: "executed",
    details: { userId: actorUserId ?? null },
  });

  const row = db.select().from(clippingBounties).where(eq(clippingBounties.id, id)).get()!;
  return mapBountyRow(row);
}

export function recordBountyPayout(
  id: string,
  input: { verifiedViews?: number; amountUsd: number; clipUrl?: string; notes?: string },
  actorUserId?: string
): { bounty: ClippingBountyRecord; eventId: string } | null {
  const existing = db.select().from(clippingBounties).where(eq(clippingBounties.id, id)).get();
  if (!existing) return null;

  const now = new Date().toISOString();
  const prevUrls = Array.isArray(existing.submittedClipUrlsJson)
    ? existing.submittedClipUrlsJson
    : [];
  const nextUrls =
    input.clipUrl && !prevUrls.includes(input.clipUrl)
      ? [...prevUrls, assertSafeHttpUrl(input.clipUrl, "Clip URL")]
      : prevUrls;

  const nextEarned = Math.min(existing.totalBudgetUsd, existing.earnedUsd + input.amountUsd);
  const nextViews =
    input.verifiedViews !== undefined ? input.verifiedViews : existing.verifiedViews;
  const nextStatus = nextEarned >= existing.totalBudgetUsd ? "paid_out" : existing.status;

  db.update(clippingBounties)
    .set({
      submittedClipUrlsJson: nextUrls,
      verifiedViews: nextViews,
      earnedUsd: Number(nextEarned.toFixed(2)),
      status: nextStatus,
      updatedAt: now,
    })
    .where(eq(clippingBounties.id, id))
    .run();

  const eventId = `evt_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  db.insert(attributionEvents)
    .values({
      id: eventId,
      eventType: "bounty_payout",
      clipId: null,
      offerId: id,
      linkId: null,
      lpId: null,
      experimentId: null,
      armId: null,
      subscriberId: null,
      platform: existing.platform,
      subIdRaw: `bounty_${id}`,
      amountUsd: Number(input.amountUsd.toFixed(2)),
      isRecurring: false,
      isSimulated: false,
      metadataJson: {
        bountyId: id,
        brandName: existing.brandName,
        verifiedViews: nextViews,
        clipUrl: input.clipUrl ?? null,
        notes: input.notes ?? null,
      },
      occurredAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "bounty_payout_recorded",
    entityType: "clipping_bounty",
    entityId: id,
    status: "executed",
    details: { amountUsd: input.amountUsd, eventId, userId: actorUserId ?? null },
  });

  const updated = db.select().from(clippingBounties).where(eq(clippingBounties.id, id)).get()!;
  return { bounty: mapBountyRow(updated), eventId };
}

export function deleteBounty(id: string, actorUserId?: string): boolean {
  const res = db.delete(clippingBounties).where(eq(clippingBounties.id, id)).run();
  if (res.changes > 0) {
    writeAuditLog({
      actor: "user",
      action: "clipping_bounty_deleted",
      entityType: "clipping_bounty",
      entityId: id,
      status: "executed",
      details: { userId: actorUserId ?? null },
    });
    return true;
  }
  return false;
}
