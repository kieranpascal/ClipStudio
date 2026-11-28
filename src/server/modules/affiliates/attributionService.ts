import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type { AttributionEventRecord, AttributionEventType } from "../../../shared/types";
import { db } from "../../db/client";
import { affiliateOffers, attributionEvents } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { getDecryptedVaultSecret } from "../auth/service";
import { recordConversionForArm } from "../experiments/routingService";
import { handlePostConversionHooks } from "../funnels/postConversionHookService";

function mapEventRow(row: typeof attributionEvents.$inferSelect): AttributionEventRecord {
  return {
    id: row.id,
    eventType: row.eventType as AttributionEventType,
    clipId: row.clipId,
    offerId: row.offerId,
    linkId: row.linkId,
    lpId: row.lpId,
    experimentId: row.experimentId,
    armId: row.armId,
    subscriberId: row.subscriberId,
    platform: row.platform,
    subIdRaw: row.subIdRaw,
    amountUsd: Number(row.amountUsd.toFixed(2)),
    isRecurring: row.isRecurring,
    isSimulated: row.isSimulated,
    metadata: row.metadataJson ?? null,
    occurredAt: row.occurredAt,
  };
}

export function listAttributionEvents(limit = 60, eventType?: string): {
  events: AttributionEventRecord[];
  summary: {
    totalEvents: number;
    clicks: number;
    conversions: number;
    clawbacks: number;
    netRevenueUsd: number;
  };
} {
  const rows = db
    .select()
    .from(attributionEvents)
    .orderBy(desc(attributionEvents.occurredAt))
    .all()
    .filter((r) => !r.isSimulated);

  const filtered = eventType ? rows.filter((r) => r.eventType === eventType) : rows;
  const clicks = rows.filter((r) => r.eventType === "link_click").length;
  const conversions = rows.filter((r) =>
    ["conversion_initial", "conversion_renewal", "coupon_redeem", "bounty_payout"].includes(
      r.eventType
    )
  ).length;
  const clawbacks = rows.filter((r) => r.eventType === "conversion_clawback").length;
  const netRevenueUsd = Number(rows.reduce((s, r) => s + r.amountUsd, 0).toFixed(2));

  return {
    events: filtered.slice(0, limit).map(mapEventRow),
    summary: { totalEvents: rows.length, clicks, conversions, clawbacks, netRevenueUsd },
  };
}

function getNetworkPostbackSecret(network: string): string | null {
  const key = `POSTBACK_SECRET_${network.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`;
  return getDecryptedVaultSecret(key) || getDecryptedVaultSecret("POSTBACK_SHARED_SECRET");
}

function safeEqualHexOrUtf8(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function findPriorClick(clickId?: string, subid?: string) {
  const recentClicks = db
    .select()
    .from(attributionEvents)
    .where(eq(attributionEvents.eventType, "link_click"))
    .orderBy(desc(attributionEvents.occurredAt))
    .limit(500)
    .all();

  if (clickId) {
    const byClick = recentClicks.find(
      (ev) => (ev.metadataJson as Record<string, unknown> | null)?.clickId === clickId
    );
    if (byClick) return byClick;
  }
  if (subid) {
    return recentClicks.find((ev) => ev.subIdRaw === subid) || null;
  }
  return null;
}

function isDuplicateExternalTx(externalTxId?: string): boolean {
  if (!externalTxId) return false;
  const existing = db
    .select({ id: attributionEvents.id, metadataJson: attributionEvents.metadataJson })
    .from(attributionEvents)
    .orderBy(desc(attributionEvents.occurredAt))
    .limit(1000)
    .all();

  return existing.some(
    (row) => (row.metadataJson as Record<string, unknown> | null)?.externalTxId === externalTxId
  );
}

export function processS2sPostback(input: {
  network: string;
  rawBody: string;
  payload: Record<string, unknown>;
  signatureHeader?: string;
  tokenHeaderOrQuery?: string;
}):
  | { ok: true; duplicate: boolean; event: AttributionEventRecord }
  | { ok: false; status: number; code: string; message: string } {
  const secret = getNetworkPostbackSecret(input.network);
  if (!secret) {
    return {
      ok: false,
      status: 403,
      code: "WEBHOOK_SECRET_NOT_CONFIGURED",
      message: `Configure POSTBACK_SECRET_${input.network.toUpperCase().replace(/[^A-Z0-9]+/g, "_")} or POSTBACK_SHARED_SECRET in Secrets Vault.`,
    };
  }

  const sigRaw = input.signatureHeader?.trim();
  const tokRaw = input.tokenHeaderOrQuery?.trim();
  if (!sigRaw && !tokRaw) {
    return {
      ok: false,
      status: 401,
      code: "MISSING_WEBHOOK_SIGNATURE",
      message: "Missing HMAC signature header or shared webhook token.",
    };
  }

  let verified = false;
  if (sigRaw) {
    const cleanedSig = sigRaw.replace(/^sha256=/i, "").toLowerCase();
    const expectedHmac = crypto
      .createHmac("sha256", secret)
      .update(input.rawBody)
      .digest("hex")
      .toLowerCase();
    verified = safeEqualHexOrUtf8(cleanedSig, expectedHmac);
  } else if (tokRaw) {
    verified = safeEqualHexOrUtf8(tokRaw, secret);
  }

  if (!verified) {
    return {
      ok: false,
      status: 403,
      code: "INVALID_WEBHOOK_SIGNATURE",
      message: "Invalid webhook HMAC signature or secret token.",
    };
  }

  const p = input.payload;
  const rawType = String(p.eventType || p.event_type || "conversion_initial");
  const normalizedType =
    rawType === "refund_clawback" || rawType === "conversion_clawback"
      ? "conversion_clawback"
      : rawType === "conversion_renewal"
        ? "conversion_renewal"
        : "conversion_initial";

  const rawAmount = Number(p.amountUsd ?? p.amount_usd ?? p.amount ?? 0);
  const signedAmount =
    normalizedType === "conversion_clawback" ? -Math.abs(rawAmount) : Math.abs(rawAmount);

  const clickId = p.clickId || p.click_id ? String(p.clickId || p.click_id) : undefined;
  const subid = p.subid || p.sub_id ? String(p.subid || p.sub_id) : undefined;
  const externalTxId =
    p.externalTxId || p.transaction_id || p.tx_id
      ? String(p.externalTxId || p.transaction_id || p.tx_id)
      : undefined;

  if (isDuplicateExternalTx(externalTxId)) {
    const existing = db
      .select()
      .from(attributionEvents)
      .orderBy(desc(attributionEvents.occurredAt))
      .limit(1000)
      .all()
      .find(
        (r) => (r.metadataJson as Record<string, unknown> | null)?.externalTxId === externalTxId
      )!;
    return { ok: true, duplicate: true, event: mapEventRow(existing) };
  }

  const matchedClick = findPriorClick(clickId, subid);
  const now = new Date().toISOString();
  const id = `evt_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
  const offerId =
    p.offerId || p.offer_id ? String(p.offerId || p.offer_id) : matchedClick?.offerId || null;
  const clipId =
    p.clipId || p.clip_id ? String(p.clipId || p.clip_id) : matchedClick?.clipId || null;

  db.insert(attributionEvents)
    .values({
      id,
      eventType: normalizedType,
      clipId,
      offerId,
      linkId: matchedClick?.linkId ?? null,
      lpId: matchedClick?.lpId ?? null,
      experimentId: matchedClick?.experimentId ?? null,
      armId: matchedClick?.armId ?? null,
      subscriberId: null,
      platform: (p.platform ? String(p.platform) : matchedClick?.platform) || input.network,
      subIdRaw: subid || matchedClick?.subIdRaw || null,
      amountUsd: Number(signedAmount.toFixed(2)),
      isRecurring: normalizedType === "conversion_renewal",
      isSimulated: false,
      metadataJson: {
        layer: "s2s_postback",
        network: input.network,
        clickId: clickId ?? null,
        externalTxId: externalTxId ?? null,
      },
      occurredAt: now,
    })
    .run();

  if (matchedClick?.armId && normalizedType !== "conversion_clawback") {
    recordConversionForArm(
      matchedClick.experimentId,
      matchedClick.armId,
      Number(signedAmount.toFixed(2))
    );
  }

  handlePostConversionHooks({
    normalizedType,
    offerId,
    attributionEventId: id,
    amountUsd: Number(signedAmount.toFixed(2)),
    platform: (p.platform ? String(p.platform) : matchedClick?.platform) || input.network,
    subid: subid || matchedClick?.subIdRaw,
    matchedClickMeta: (matchedClick?.metadataJson || null) as Record<string, unknown> | null,
    subscriberId: p.subscriberId || p.subscriber_id ? String(p.subscriberId || p.subscriber_id) : null,
    subscriberEmail:
      p.subscriberEmail || p.subscriber_email ? String(p.subscriberEmail || p.subscriber_email) : null,
    actor: "scheduler",
  });

  writeAuditLog({
    actor: "scheduler",
    action: "s2s_postback_attributed",
    entityType: "attribution_event",
    entityId: id,
    status: "executed",
    details: { network: input.network, eventType: normalizedType, amountUsd: signedAmount },
  });

  const saved = db.select().from(attributionEvents).where(eq(attributionEvents.id, id)).get()!;
  return { ok: true, duplicate: false, event: mapEventRow(saved) };
}

export function fireSignedTestPostback(
  input: {
    network: string;
    eventType: "conversion_initial" | "conversion_renewal" | "refund_clawback";
    amountUsd: number;
    clickId?: string;
    subid?: string;
    offerId?: string;
    clipId?: string;
    externalTxId?: string;
  },
  actorUserId?: string
) {
  const secret = getNetworkPostbackSecret(input.network);
  if (!secret) {
    throw new Error(
      `No postback secret found in Secrets Vault for "${input.network}". Save POSTBACK_SECRET_${input.network.toUpperCase()} or POSTBACK_SHARED_SECRET first.`
    );
  }
  const payload = {
    eventType: input.eventType,
    amountUsd: input.amountUsd,
    clickId: input.clickId,
    subid: input.subid,
    offerId: input.offerId,
    clipId: input.clipId,
    externalTxId: input.externalTxId || `test_${Date.now().toString(36)}`,
  };
  const rawBody = JSON.stringify(payload);
  const sig = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");

  writeAuditLog({
    actor: "user",
    action: "s2s_postback_test_fired",
    entityType: "webhook",
    entityId: input.network,
    status: "executed",
    details: { userId: actorUserId ?? null, eventType: input.eventType },
  });

  return processS2sPostback({
    network: input.network,
    rawBody,
    payload,
    signatureHeader: `sha256=${sig}`,
  });
}

export function recordCouponAttribution(
  input: {
    offerId: string;
    clipId?: string | null;
    couponCode: string;
    amountUsd: number;
    platform?: string;
    externalTxId?: string;
    isRecurring?: boolean;
    notes?: string;
    subscriberId?: string;
    subscriberEmail?: string;
  },
  actorUserId?: string
): { duplicate: boolean; event: AttributionEventRecord } {
  const offer = db.select().from(affiliateOffers).where(eq(affiliateOffers.id, input.offerId)).get();
  if (!offer) throw new Error("OFFER_NOT_FOUND");

  if (input.externalTxId && isDuplicateExternalTx(input.externalTxId)) {
    const existing = db
      .select()
      .from(attributionEvents)
      .orderBy(desc(attributionEvents.occurredAt))
      .limit(1000)
      .all()
      .find(
        (r) =>
          (r.metadataJson as Record<string, unknown> | null)?.externalTxId === input.externalTxId
      )!;
    return { duplicate: true, event: mapEventRow(existing) };
  }

  const now = new Date().toISOString();
  const id = `evt_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;

  db.insert(attributionEvents)
    .values({
      id,
      eventType: "coupon_redeem",
      clipId: input.clipId ?? null,
      offerId: offer.id,
      linkId: null,
      lpId: null,
      experimentId: null,
      armId: null,
      subscriberId: null,
      platform: input.platform || "Direct",
      subIdRaw: input.couponCode.toUpperCase(),
      amountUsd: Number(input.amountUsd.toFixed(2)),
      isRecurring: Boolean(input.isRecurring),
      isSimulated: false,
      metadataJson: {
        layer: "coupon_code",
        couponCode: input.couponCode.toUpperCase(),
        externalTxId: input.externalTxId ?? null,
        notes: input.notes ?? null,
      },
      occurredAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "coupon_attribution_recorded",
    entityType: "attribution_event",
    entityId: id,
    status: "executed",
    details: { couponCode: input.couponCode, amountUsd: input.amountUsd, userId: actorUserId ?? null },
  });

  handlePostConversionHooks({
    normalizedType: "coupon_redeem",
    offerId: offer.id,
    attributionEventId: id,
    amountUsd: Number(input.amountUsd.toFixed(2)),
    platform: input.platform || "Direct",
    subscriberId: input.subscriberId ?? null,
    subscriberEmail: input.subscriberEmail ?? null,
    actor: "user",
    userId: actorUserId,
  });

  return {
    duplicate: false,
    event: mapEventRow(db.select().from(attributionEvents).where(eq(attributionEvents.id, id)).get()!),
  };
}
