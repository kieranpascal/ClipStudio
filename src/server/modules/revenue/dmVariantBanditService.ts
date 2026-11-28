import crypto from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import type {
  AuditActor,
  DmTriggerVariantRecord,
  DmVariantSliceRow,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  contextualBanditSlices,
  dmTriggers,
  dmTriggerVariants,
} from "../../db/schema";
import { assertStrictPublicDestinationUrl } from "../affiliates/urlSafety";
import { writeAuditLog } from "../auth/audit";
import { createPrng, hashSeed, sampleBeta } from "../experiments/banditMath";
import {
  CONTEXT_SLICE_THRESHOLD,
  normalizeBanditContext,
  recordContextualSliceOutcome,
  type BanditContextInput,
} from "../experiments/contextualBanditService";

function mapVariantRow(row: typeof dmTriggerVariants.$inferSelect): DmTriggerVariantRecord {
  const rate = row.exposures > 0 ? (row.conversions / row.exposures) * 100 : 0;
  return {
    id: row.id,
    triggerId: row.triggerId,
    label: row.label,
    dmMessageBody: row.dmMessageBody,
    ctaPath: row.ctaPath ?? null,
    exposures: row.exposures,
    conversions: row.conversions,
    revenueUsd: Number(row.revenueUsd.toFixed(2)),
    conversionRatePct: Number(rate.toFixed(1)),
    active: Boolean(row.active),
    createdAt: row.createdAt,
  };
}

export function sanitizeVariantCtaPath(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (/[\s\r\n\0]/.test(trimmed) || trimmed.includes("..")) {
    throw new Error("UNSAFE_URL:DM Variant CTA Path cannot contain whitespace or path traversal.");
  }
  if (trimmed.startsWith("/lp/") || trimmed.startsWith("/go/") || trimmed.startsWith("/lm/")) {
    return trimmed;
  }
  return assertStrictPublicDestinationUrl(trimmed, "DM Variant CTA Path");
}

export function listDmTriggerVariants(triggerId: string): {
  triggerId: string;
  variants: DmTriggerVariantRecord[];
  contextualSlices: DmVariantSliceRow[];
} | null {
  const trigger = db.select().from(dmTriggers).where(eq(dmTriggers.id, triggerId)).get();
  if (!trigger) return null;

  const variants = db
    .select()
    .from(dmTriggerVariants)
    .where(eq(dmTriggerVariants.triggerId, triggerId))
    .orderBy(desc(dmTriggerVariants.createdAt))
    .all()
    .map(mapVariantRow);

  const variantMap = new Map(variants.map((v) => [v.id, v]));
  const expId = `exp_dm_${triggerId}`;
  const sliceRows = db
    .select()
    .from(contextualBanditSlices)
    .where(eq(contextualBanditSlices.experimentId, expId))
    .all();

  const contextualSlices: DmVariantSliceRow[] = sliceRows
    .map((r) => ({
      contextKey: r.contextKey,
      platform: r.platform,
      geoCountry: r.geoCountry,
      deviceType: r.deviceType,
      armId: r.armId,
      variantLabel: variantMap.get(r.armId)?.label || r.armId,
      exposures: r.exposures,
      conversions: r.conversions,
      revenueUsd: Number(r.revenueUsd.toFixed(2)),
      conversionRatePct: r.exposures > 0 ? Number(((r.conversions / r.exposures) * 100).toFixed(1)) : 0,
      fallbackState:
        r.exposures >= CONTEXT_SLICE_THRESHOLD
          ? ("active_slice" as const)
          : r.exposures > 0
            ? ("blended_prior" as const)
            : ("global_fallback" as const),
    }))
    .sort((a, b) => b.exposures - a.exposures);

  return { triggerId, variants, contextualSlices };
}

export function createDmTriggerVariant(
  triggerId: string,
  input: {
    label: string;
    dmMessageBody: string;
    ctaPath?: string | null;
    active?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): DmTriggerVariantRecord {
  const trigger = db.select().from(dmTriggers).where(eq(dmTriggers.id, triggerId)).get();
  if (!trigger) throw new Error("TRIGGER_NOT_FOUND");

  const safeCtaPath = sanitizeVariantCtaPath(input.ctaPath);
  const id = `dmv_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();

  db.insert(dmTriggerVariants)
    .values({
      id,
      triggerId,
      label: input.label.trim(),
      dmMessageBody: input.dmMessageBody.trim(),
      ctaPath: safeCtaPath,
      exposures: 0,
      conversions: 0,
      revenueUsd: 0,
      active: input.active ?? true,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor,
    action: "dm_trigger_variant_created",
    entityType: "dm_trigger_variant",
    entityId: id,
    status: "executed",
    details: { triggerId, label: input.label.trim(), userId: userId ?? null },
  });

  return mapVariantRow(db.select().from(dmTriggerVariants).where(eq(dmTriggerVariants.id, id)).get()!);
}

export function updateDmTriggerVariant(
  triggerId: string,
  variantId: string,
  patch: Partial<{ label: string; dmMessageBody: string; ctaPath: string | null; active: boolean }>,
  userId?: string
): DmTriggerVariantRecord | null {
  const existing = db
    .select()
    .from(dmTriggerVariants)
    .where(and(eq(dmTriggerVariants.id, variantId), eq(dmTriggerVariants.triggerId, triggerId)))
    .get();
  if (!existing) return null;

  const nextCta =
    patch.ctaPath !== undefined ? sanitizeVariantCtaPath(patch.ctaPath) : existing.ctaPath;

  db.update(dmTriggerVariants)
    .set({
      label: patch.label?.trim() || existing.label,
      dmMessageBody: patch.dmMessageBody?.trim() || existing.dmMessageBody,
      ctaPath: nextCta,
      active: patch.active ?? existing.active,
    })
    .where(eq(dmTriggerVariants.id, variantId))
    .run();

  writeAuditLog({
    actor: "user",
    action: "dm_trigger_variant_updated",
    entityType: "dm_trigger_variant",
    entityId: variantId,
    status: "executed",
    details: { triggerId, userId: userId ?? null },
  });

  return mapVariantRow(db.select().from(dmTriggerVariants).where(eq(dmTriggerVariants.id, variantId)).get()!);
}

export function deleteDmTriggerVariant(
  triggerId: string,
  variantId: string,
  userId?: string
): boolean {
  const res = db
    .delete(dmTriggerVariants)
    .where(and(eq(dmTriggerVariants.id, variantId), eq(dmTriggerVariants.triggerId, triggerId)))
    .run();
  if (res.changes > 0) {
    writeAuditLog({
      actor: "user",
      action: "dm_trigger_variant_deleted",
      entityType: "dm_trigger_variant",
      entityId: variantId,
      status: "executed",
      details: { triggerId, userId: userId ?? null },
    });
    return true;
  }
  return false;
}

export function selectDmVariantWithContextualBandit(
  triggerId: string,
  ctx: BanditContextInput
): {
  variant: DmTriggerVariantRecord;
  contextKey: string;
  fallbackState: "active_slice" | "blended_prior" | "global_fallback";
} | null {
  const variants = db
    .select()
    .from(dmTriggerVariants)
    .where(and(eq(dmTriggerVariants.triggerId, triggerId), eq(dmTriggerVariants.active, true)))
    .all();
  if (variants.length === 0) return null;

  const norm = normalizeBanditContext(ctx);
  const expId = `exp_dm_${triggerId}`;
  const sliceRows = db
    .select()
    .from(contextualBanditSlices)
    .where(
      and(
        eq(contextualBanditSlices.experimentId, expId),
        eq(contextualBanditSlices.contextKey, norm.contextKey)
      )
    )
    .all();

  const sliceByArm = new Map(sliceRows.map((s) => [s.armId, s]));
  const totalSliceExposures = sliceRows.reduce((s, r) => s + r.exposures, 0);
  const fallbackState: "active_slice" | "blended_prior" | "global_fallback" =
    totalSliceExposures >= CONTEXT_SLICE_THRESHOLD
      ? "active_slice"
      : totalSliceExposures > 0
        ? "blended_prior"
        : "global_fallback";

  const rng = createPrng(hashSeed(`${expId}:${norm.contextKey}:${Date.now()}:${Math.random()}`));
  let chosen = variants[0];
  let bestDraw = -1;

  for (const v of variants) {
    const slice = sliceByArm.get(v.id);
    const gAlpha = Math.max(1, v.conversions + 1);
    const gBeta = Math.max(1, Math.max(0, v.exposures - v.conversions) + 1);
    let effAlpha = gAlpha;
    let effBeta = gBeta;

    if (slice && slice.exposures >= CONTEXT_SLICE_THRESHOLD) {
      effAlpha = slice.conversions + 1;
      effBeta = Math.max(0, slice.exposures - slice.conversions) + 1;
    } else if (slice && slice.exposures > 0) {
      const ratio = slice.exposures / CONTEXT_SLICE_THRESHOLD;
      const gMean = gAlpha / (gAlpha + gBeta);
      const strength = Math.max(2, (1 - ratio) * 10);
      effAlpha = gMean * strength + slice.conversions;
      effBeta = (1 - gMean) * strength + Math.max(0, slice.exposures - slice.conversions);
    }

    const draw = sampleBeta(effAlpha, effBeta, rng);
    if (draw > bestDraw) {
      bestDraw = draw;
      chosen = v;
    }
  }

  db.update(dmTriggerVariants)
    .set({ exposures: sql`${dmTriggerVariants.exposures} + 1` })
    .where(eq(dmTriggerVariants.id, chosen.id))
    .run();

  recordContextualSliceOutcome({
    experimentId: expId,
    armId: chosen.id,
    context: norm,
    exposuresDelta: 1,
    conversionsDelta: 0,
    revenueUsdDelta: 0,
  });

  const updated = db.select().from(dmTriggerVariants).where(eq(dmTriggerVariants.id, chosen.id)).get()!;
  return {
    variant: mapVariantRow(updated),
    contextKey: norm.contextKey,
    fallbackState,
  };
}

export function extractDmVariantIdFromSubId(subIdRaw?: string | null): string | null {
  if (!subIdRaw) return null;
  const m = subIdRaw.match(/\bdmv_([a-z0-9_]+)/i);
  if (m) return `dmv_${m[1]}`;
  return null;
}

export function attributeDmVariantConversion(input: {
  variantId: string;
  revenueUsd?: number;
  context?: BanditContextInput;
  actor?: AuditActor;
  userId?: string;
}): DmTriggerVariantRecord | null {
  const existing = db
    .select()
    .from(dmTriggerVariants)
    .where(eq(dmTriggerVariants.id, input.variantId))
    .get();
  if (!existing) return null;

  const rev = Number(Math.max(0, input.revenueUsd ?? 0).toFixed(2));
  const now = new Date().toISOString();

  db.update(dmTriggerVariants)
    .set({
      conversions: sql`${dmTriggerVariants.conversions} + 1`,
      revenueUsd: sql`${dmTriggerVariants.revenueUsd} + ${rev}`,
    })
    .where(eq(dmTriggerVariants.id, existing.id))
    .run();

  db.update(dmTriggers)
    .set({
      conversionCount: sql`${dmTriggers.conversionCount} + 1`,
      updatedAt: now,
    })
    .where(eq(dmTriggers.id, existing.triggerId))
    .run();

  recordContextualSliceOutcome({
    experimentId: `exp_dm_${existing.triggerId}`,
    armId: existing.id,
    context: input.context,
    exposuresDelta: 0,
    conversionsDelta: 1,
    revenueUsdDelta: rev,
  });

  writeAuditLog({
    actor: input.actor || "user",
    action: "dm_variant_conversion_attributed",
    entityType: "dm_trigger_variant",
    entityId: existing.id,
    status: "executed",
    details: { triggerId: existing.triggerId, revenueUsd: rev, userId: input.userId ?? null },
  });

  return mapVariantRow(db.select().from(dmTriggerVariants).where(eq(dmTriggerVariants.id, existing.id)).get()!);
}
