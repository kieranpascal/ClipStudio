import { desc } from "drizzle-orm";
import type { ExportableEntity } from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  attributionEvents,
  auditLogs,
  clippingBounties,
  clips,
  subscribers,
} from "../../db/schema";

const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let raw =
    typeof value === "object" ? JSON.stringify(value) : String(value);

  // Neutralize Excel/Sheets formula injection before RFC-4180 quoting
  if (FORMULA_TRIGGER_RE.test(raw)) {
    raw = `'${raw}`;
  }

  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function serializeRowsToCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map((h) => sanitizeCsvCell(h)).join(","),
    ...rows.map((row) => headers.map((h) => sanitizeCsvCell(row[h])).join(",")),
  ];
  return `${lines.join("\r\n")}\r\n`;
}

export function readExportableRows(entity: ExportableEntity): Array<Record<string, unknown>> {
  if (entity === "clips") {
    return db
      .select()
      .from(clips)
      .orderBy(desc(clips.updatedAt))
      .all()
      .map((c) => ({
        id: c.id,
        title: c.title,
        contentFormat: c.contentFormat,
        sourcePlatform: c.sourcePlatform,
        niche: c.niche ?? "",
        durationSec: c.durationSec,
        qaStatus: c.qaStatus,
        publishStatus: c.publishStatus,
        parentClipId: c.parentClipId ?? "",
        variantLabel: c.variantLabel ?? "",
        tags: Array.isArray(c.tagsJson) ? c.tagsJson.join("|") : "",
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      }));
  }

  if (entity === "offers") {
    return db
      .select()
      .from(affiliateOffers)
      .orderBy(desc(affiliateOffers.createdAt))
      .all()
      .map((o) => ({
        id: o.id,
        partnerName: o.partnerName,
        niche: o.niche ?? "",
        track: o.track,
        payoutModel: o.payoutModel,
        offerHook: o.offerHook,
        destinationUrl: o.destinationUrl,
        commissionPct: o.commissionPct,
        estEpcUsd: o.estEpcUsd,
        est12mLtvUsd: o.est12mLtvUsd,
        amazonAsin: o.amazonAsin ?? "",
        tiktokShopSku: o.tiktokShopSku ?? "",
        couponCode: o.couponCode ?? "",
        status: o.status,
        createdAt: o.createdAt,
      }));
  }

  if (entity === "bounties") {
    return db
      .select()
      .from(clippingBounties)
      .orderBy(desc(clippingBounties.updatedAt))
      .all()
      .map((b) => ({
        id: b.id,
        brandName: b.brandName,
        platform: b.platform,
        cpmRateUsd: b.cpmRateUsd,
        totalBudgetUsd: b.totalBudgetUsd,
        maxPayoutPerClipUsd: b.maxPayoutPerClipUsd,
        verifiedViews: b.verifiedViews,
        earnedUsd: b.earnedUsd,
        status: b.status,
        createdAt: b.createdAt,
      }));
  }

  if (entity === "subscribers") {
    return db
      .select()
      .from(subscribers)
      .orderBy(desc(subscribers.createdAt))
      .all()
      .map((s) => ({
        id: s.id,
        email: s.email,
        firstName: s.firstName ?? "",
        sourceLpId: s.sourceLpId ?? "",
        sourceClipId: s.sourceClipId ?? "",
        tags: Array.isArray(s.tagsJson) ? s.tagsJson.join("|") : "",
        status: s.status,
        createdAt: s.createdAt,
      }));
  }

  if (entity === "attribution_events") {
    return db
      .select()
      .from(attributionEvents)
      .orderBy(desc(attributionEvents.occurredAt))
      .all()
      .map((e) => ({
        id: e.id,
        eventType: e.eventType,
        clipId: e.clipId ?? "",
        offerId: e.offerId ?? "",
        linkId: e.linkId ?? "",
        lpId: e.lpId ?? "",
        experimentId: e.experimentId ?? "",
        armId: e.armId ?? "",
        platform: e.platform ?? "",
        subIdRaw: e.subIdRaw ?? "",
        amountUsd: e.amountUsd,
        isRecurring: e.isRecurring,
        isSimulated: e.isSimulated,
        occurredAt: e.occurredAt,
      }));
  }

  return db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(500)
    .all()
    .map((a) => ({
      id: a.id,
      actor: a.actor,
      action: a.action,
      entityType: a.entityType ?? "",
      entityId: a.entityId ?? "",
      status: a.status,
      details: a.detailsJson ? JSON.stringify(a.detailsJson) : "",
      createdAt: a.createdAt,
    }));
}
