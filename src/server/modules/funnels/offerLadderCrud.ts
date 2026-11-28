import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type { AuditActor, OfferLadderRecord } from "../../../shared/types";
import { db } from "../../db/client";
import { affiliateOffers, attributionEvents, offerLadders } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

export function mapLadderRow(row: typeof offerLadders.$inferSelect): OfferLadderRecord {
  return {
    id: row.id,
    name: row.name,
    primaryOfferId: row.primaryOfferId,
    downsellOfferId: row.downsellOfferId,
    upsellOfferId: row.upsellOfferId ?? null,
    linkedSequenceId: row.linkedSequenceId ?? null,
    noClickPivotDays: row.noClickPivotDays,
    active: Boolean(row.active),
    pivotsTriggeredCount: row.pivotsTriggeredCount,
    recoveredRevenueUsd: Number(row.recoveredRevenueUsd.toFixed(2)),
    createdAt: row.createdAt,
  };
}

export function computeRealDownsellRevenue(downsellOfferId: string): number {
  const events = db
    .select()
    .from(attributionEvents)
    .where(eq(attributionEvents.offerId, downsellOfferId))
    .all()
    .filter((e) => !e.isSimulated && e.amountUsd > 0);
  return Number(events.reduce((s, e) => s + e.amountUsd, 0).toFixed(2));
}

export function listOfferLadders(): OfferLadderRecord[] {
  return db
    .select()
    .from(offerLadders)
    .orderBy(desc(offerLadders.createdAt))
    .all()
    .map((row) => ({
      ...mapLadderRow(row),
      recoveredRevenueUsd: Math.max(
        row.recoveredRevenueUsd,
        computeRealDownsellRevenue(row.downsellOfferId)
      ),
    }));
}

export function createOfferLadder(
  input: {
    name: string;
    primaryOfferId: string;
    downsellOfferId: string;
    upsellOfferId?: string | null;
    linkedSequenceId?: string | null;
    noClickPivotDays?: number;
    active?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): OfferLadderRecord {
  const primary = db
    .select()
    .from(affiliateOffers)
    .where(eq(affiliateOffers.id, input.primaryOfferId))
    .get();
  if (!primary) throw new Error("PRIMARY_OFFER_NOT_FOUND");
  const downsell = db
    .select()
    .from(affiliateOffers)
    .where(eq(affiliateOffers.id, input.downsellOfferId))
    .get();
  if (!downsell) throw new Error("DOWNSELL_OFFER_NOT_FOUND");

  const id = `lad_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();

  db.insert(offerLadders)
    .values({
      id,
      name: input.name,
      primaryOfferId: input.primaryOfferId,
      downsellOfferId: input.downsellOfferId,
      upsellOfferId: input.upsellOfferId ?? null,
      linkedSequenceId: input.linkedSequenceId ?? null,
      noClickPivotDays: input.noClickPivotDays ?? 4,
      active: input.active ?? true,
      pivotsTriggeredCount: 0,
      recoveredRevenueUsd: computeRealDownsellRevenue(input.downsellOfferId),
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor,
    action: "offer_ladder_created",
    entityType: "offer_ladder",
    entityId: id,
    status: "executed",
    details: { name: input.name, primaryOfferId: input.primaryOfferId, userId: userId ?? null },
  });

  return mapLadderRow(db.select().from(offerLadders).where(eq(offerLadders.id, id)).get()!);
}

export function updateOfferLadder(
  id: string,
  patch: Partial<{
    name: string;
    primaryOfferId: string;
    downsellOfferId: string;
    upsellOfferId: string | null;
    linkedSequenceId: string | null;
    noClickPivotDays: number;
    active: boolean;
  }>,
  actor: AuditActor = "user",
  userId?: string
): OfferLadderRecord | null {
  const existing = db.select().from(offerLadders).where(eq(offerLadders.id, id)).get();
  if (!existing) return null;

  db.update(offerLadders)
    .set({
      name: patch.name ?? existing.name,
      primaryOfferId: patch.primaryOfferId ?? existing.primaryOfferId,
      downsellOfferId: patch.downsellOfferId ?? existing.downsellOfferId,
      upsellOfferId: patch.upsellOfferId !== undefined ? patch.upsellOfferId : existing.upsellOfferId,
      linkedSequenceId:
        patch.linkedSequenceId !== undefined ? patch.linkedSequenceId : existing.linkedSequenceId,
      noClickPivotDays: patch.noClickPivotDays ?? existing.noClickPivotDays,
      active: patch.active ?? existing.active,
    })
    .where(eq(offerLadders.id, id))
    .run();

  writeAuditLog({
    actor,
    action: "offer_ladder_updated",
    entityType: "offer_ladder",
    entityId: id,
    status: "executed",
    details: { userId: userId ?? null },
  });

  return mapLadderRow(db.select().from(offerLadders).where(eq(offerLadders.id, id)).get()!);
}

export function deleteOfferLadder(id: string, actor: AuditActor = "user", userId?: string): boolean {
  const res = db.delete(offerLadders).where(eq(offerLadders.id, id)).run();
  if (res.changes > 0) {
    writeAuditLog({
      actor,
      action: "offer_ladder_deleted",
      entityType: "offer_ladder",
      entityId: id,
      status: "executed",
      details: { userId: userId ?? null },
    });
    return true;
  }
  return false;
}
