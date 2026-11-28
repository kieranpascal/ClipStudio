import crypto from "node:crypto";
import { desc } from "drizzle-orm";
import { db } from "../../db/client";
import { affiliateOffers, attributionEvents } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

function parseCsvLines(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && next === "\n") i++;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  return rows;
}

export function importAttributionCsv(
  input: { network: string; csvText: string; defaultOfferId?: string },
  actorUserId?: string
): { imported: number; skippedDuplicates: number; errors: string[]; totalRows: number } {
  const matrix = parseCsvLines(input.csvText);
  if (matrix.length < 2) {
    throw new Error("CSV must include a header row and at least one transaction row.");
  }

  const headers = matrix[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, "_"));
  const colIdx = (names: string[]) => headers.findIndex((h) => names.includes(h));

  const txCol = colIdx(["transaction_id", "tx_id", "order_id", "id", "external_tx_id"]);
  const amtCol = colIdx(["amount_usd", "amount", "commission", "payout", "revenue"]);
  const subCol = colIdx(["subid", "sub_id", "click_id", "tracking_id"]);
  const typeCol = colIdx(["event_type", "type", "status"]);
  const dateCol = colIdx(["occurred_at", "date", "created_at", "timestamp"]);
  const offerCol = colIdx(["offer_id", "partner", "partner_name", "asin", "sku"]);

  if (amtCol === -1) {
    throw new Error("CSV header must include an amount, commission, payout, or revenue column.");
  }

  const recentEvents = db
    .select()
    .from(attributionEvents)
    .orderBy(desc(attributionEvents.occurredAt))
    .limit(1000)
    .all();

  const seenTxIds = new Set<string>();
  const clicksById = new Map<string, typeof attributionEvents.$inferSelect>();
  const clicksBySub = new Map<string, typeof attributionEvents.$inferSelect>();
  for (const ev of recentEvents) {
    const extId = (ev.metadataJson as Record<string, unknown> | null)?.externalTxId;
    if (typeof extId === "string" && extId) seenTxIds.add(extId);
    if (ev.eventType === "link_click") {
      const clickId = (ev.metadataJson as Record<string, unknown> | null)?.clickId;
      if (typeof clickId === "string" && !clicksById.has(clickId)) clicksById.set(clickId, ev);
      if (ev.subIdRaw && !clicksBySub.has(ev.subIdRaw)) clicksBySub.set(ev.subIdRaw, ev);
    }
  }

  const allOffers = db.select().from(affiliateOffers).all();
  let imported = 0;
  let skippedDuplicates = 0;
  const errors: string[] = [];

  for (let r = 1; r < matrix.length; r++) {
    const cells = matrix[r];
    const txId =
      txCol >= 0 && cells[txCol]
        ? `${input.network}:${cells[txCol]}`
        : `${input.network}:row_${r}_${crypto.createHash("sha256").update(cells.join("|")).digest("hex").slice(0, 10)}`;

    if (seenTxIds.has(txId)) {
      skippedDuplicates += 1;
      continue;
    }

    const rawAmtStr = (cells[amtCol] || "0").replace(/[^0-9.-]+/g, "");
    const parsedAmt = Number(rawAmtStr);
    if (!Number.isFinite(parsedAmt)) {
      errors.push(`Row ${r + 1}: invalid numeric amount "${cells[amtCol]}"`);
      continue;
    }

    const rawType = (typeCol >= 0 ? cells[typeCol] : "").toLowerCase();
    const isClawback = /refund|clawback|reversed|chargeback/.test(rawType) || parsedAmt < 0;
    const isRenewal = /renew|recurring|mrr/.test(rawType);
    const eventType = isClawback
      ? "conversion_clawback"
      : isRenewal
        ? "conversion_renewal"
        : "conversion_initial";
    const finalAmt = isClawback ? -Math.abs(parsedAmt) : Math.abs(parsedAmt);

    const subid = subCol >= 0 ? cells[subCol] || undefined : undefined;
    const matchedClick = subid ? clicksById.get(subid) || clicksBySub.get(subid) || null : null;
    const offerHint = offerCol >= 0 ? (cells[offerCol] || "").toLowerCase() : "";
    const matchedOffer = offerHint
      ? allOffers.find(
          (o) =>
            o.id === offerHint ||
            o.partnerName.toLowerCase().includes(offerHint) ||
            (o.amazonAsin && o.amazonAsin.toLowerCase() === offerHint) ||
            (o.tiktokShopSku && o.tiktokShopSku.toLowerCase() === offerHint)
        ) || null
      : null;

    const occurredRaw = dateCol >= 0 ? cells[dateCol] : "";
    const occurredAt =
      occurredRaw && !Number.isNaN(Date.parse(occurredRaw))
        ? new Date(occurredRaw).toISOString()
        : new Date().toISOString();

    const id = `evt_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    db.insert(attributionEvents)
      .values({
        id,
        eventType,
        clipId: matchedClick?.clipId ?? null,
        offerId: matchedClick?.offerId || matchedOffer?.id || input.defaultOfferId || null,
        linkId: matchedClick?.linkId ?? null,
        lpId: matchedClick?.lpId ?? null,
        experimentId: matchedClick?.experimentId ?? null,
        armId: matchedClick?.armId ?? null,
        subscriberId: null,
        platform: input.network,
        subIdRaw: subid ?? null,
        amountUsd: Number(finalAmt.toFixed(2)),
        isRecurring: eventType === "conversion_renewal",
        isSimulated: false,
        metadataJson: {
          layer: "csv_reconciler",
          network: input.network,
          externalTxId: txId,
        },
        occurredAt,
      })
      .run();
    seenTxIds.add(txId);
    imported += 1;
  }

  writeAuditLog({
    actor: "user",
    action: "attribution_csv_imported",
    entityType: "attribution_event",
    entityId: input.network,
    status: "executed",
    details: { imported, skippedDuplicates, errorsCount: errors.length, userId: actorUserId ?? null },
  });

  return { imported, skippedDuplicates, errors, totalRows: matrix.length - 1 };
}
