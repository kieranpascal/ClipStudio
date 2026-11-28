import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type { AuditActor } from "../../../shared/types";
import { db } from "../../db/client";
import { subscribers } from "../../db/schema";
import {
  attributeDmVariantConversion,
  extractDmVariantIdFromSubId,
} from "../revenue/dmVariantBanditService";
import { triggerUpsellForConversionSync } from "./offerLadderUpsellService";

export function resolveBuyerSubscriber(
  subscriberId?: string | null,
  subscriberEmail?: string | null,
  offerId?: string
): typeof subscribers.$inferSelect {
  if (subscriberId) {
    const sub = db.select().from(subscribers).where(eq(subscribers.id, subscriberId)).get();
    if (sub) return sub;
  }
  const cleanEmail = subscriberEmail?.trim().toLowerCase();
  if (cleanEmail) {
    const existing = db.select().from(subscribers).where(eq(subscribers.email, cleanEmail)).get();
    if (existing) return existing;
    const now = new Date().toISOString();
    const id = `sub_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    db.insert(subscribers)
      .values({
        id,
        email: cleanEmail,
        firstName: "Creator",
        tagsJson: ["post_purchase_buyer"],
        status: "active",
        unsubscribeToken: crypto.randomBytes(16).toString("hex"),
        createdAt: now,
      })
      .run();
    return db.select().from(subscribers).where(eq(subscribers.id, id)).get()!;
  }

  const latestActive = db
    .select()
    .from(subscribers)
    .where(eq(subscribers.status, "active"))
    .orderBy(desc(subscribers.createdAt))
    .get();
  if (latestActive) return latestActive;

  const fallbackEmail = `buyer+${(offerId || "offer").replace(/[^a-z0-9]/gi, "").slice(0, 12)}@clipstudio.local`;
  const existingFallback = db
    .select()
    .from(subscribers)
    .where(eq(subscribers.email, fallbackEmail))
    .get();
  if (existingFallback) return existingFallback;

  const now = new Date().toISOString();
  const id = `sub_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  db.insert(subscribers)
    .values({
      id,
      email: fallbackEmail,
      firstName: "Creator",
      tagsJson: ["post_purchase_buyer"],
      status: "active",
      unsubscribeToken: crypto.randomBytes(16).toString("hex"),
      createdAt: now,
    })
    .run();
  return db.select().from(subscribers).where(eq(subscribers.id, id)).get()!;
}

export function handlePostConversionHooks(input: {
  normalizedType: "conversion_initial" | "conversion_renewal" | "conversion_clawback" | "coupon_redeem";
  offerId: string | null;
  attributionEventId: string;
  amountUsd: number;
  platform: string;
  subid?: string | null;
  matchedClickMeta?: Record<string, unknown> | null;
  subscriberId?: string | null;
  subscriberEmail?: string | null;
  actor: AuditActor;
  userId?: string;
}): void {
  if (input.normalizedType === "conversion_clawback") return;

  const meta = input.matchedClickMeta || null;
  const dmVariantId =
    (typeof meta?.dmVariantId === "string" ? meta.dmVariantId : null) ||
    extractDmVariantIdFromSubId(input.subid);
  if (dmVariantId) {
    attributeDmVariantConversion({
      variantId: dmVariantId,
      revenueUsd: input.amountUsd,
      context: {
        platform: input.platform,
        geoCountry: typeof meta?.geoCountry === "string" ? meta.geoCountry : undefined,
        deviceType:
          meta?.deviceType === "mobile" || meta?.deviceType === "desktop"
            ? meta.deviceType
            : undefined,
      },
      actor: input.actor,
      userId: input.userId,
    });
  }

  if (
    (input.normalizedType === "conversion_initial" || input.normalizedType === "coupon_redeem") &&
    input.offerId
  ) {
    triggerUpsellForConversionSync({
      offerId: input.offerId,
      subscriberId: input.subscriberId ?? null,
      subscriberEmail: input.subscriberEmail ?? null,
      attributionEventId: input.attributionEventId,
      liveSend: false,
      actor: input.actor,
      userId: input.userId,
    });
  }
}
