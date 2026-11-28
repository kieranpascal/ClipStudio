import crypto from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import type {
  LeadMagnetAnalyticsItem,
  LeadMagnetAnalyticsResponse,
  LeadMagnetRecord,
} from "../../../shared/types";
import { db } from "../../db/client";
import { attributionEvents, leadMagnets } from "../../db/schema";
import { contextualBanditSlices } from "../../db/schema";
import { assertStrictPublicDestinationUrl, normalizeSlug } from "../affiliates/urlSafety";
import { writeAuditLog } from "../auth/audit";
import { createPrng, hashSeed, sampleBeta } from "../experiments/banditMath";
import {
  CONTEXT_SLICE_THRESHOLD,
  normalizeBanditContext,
  recordContextualSliceOutcome,
  type BanditContextInput,
} from "../experiments/contextualBanditService";

export function updateLeadMagnetSplitTest(
  id: string,
  patch: {
    headlineVariantB?: string | null;
    ctaVariantB?: string | null;
    experimentId?: string | null;
  },
  userId?: string
): LeadMagnetRecord | null {
  const existing = db.select().from(leadMagnets).where(eq(leadMagnets.id, id)).get();
  if (!existing) return null;

  const now = new Date().toISOString();
  db.update(leadMagnets)
    .set({
      headlineVariantB:
        patch.headlineVariantB !== undefined
          ? patch.headlineVariantB?.trim() || null
          : existing.headlineVariantB,
      ctaVariantB:
        patch.ctaVariantB !== undefined
          ? patch.ctaVariantB?.trim() || null
          : existing.ctaVariantB,
      experimentId:
        patch.experimentId !== undefined ? patch.experimentId : existing.experimentId,
      updatedAt: now,
    })
    .where(eq(leadMagnets.id, id))
    .run();

  writeAuditLog({
    actor: "user",
    action: "lead_magnet_split_test_updated",
    entityType: "lead_magnet",
    entityId: id,
    status: "executed",
    details: {
      headlineVariantB: patch.headlineVariantB ?? null,
      ctaVariantB: patch.ctaVariantB ?? null,
      userId: userId ?? null,
    },
  });

  const row = db.select().from(leadMagnets).where(eq(leadMagnets.id, id)).get()!;
  return {
    id: row.id,
    slug: normalizeSlug(row.slug),
    title: row.title,
    format: row.format as LeadMagnetRecord["format"],
    niche: row.niche,
    linkedOfferId: row.linkedOfferId,
    linkedClipId: row.linkedClipId,
    summary: row.summary,
    sections: Array.isArray(row.sectionsJson) ? row.sectionsJson : [],
    ctaHeadline: row.ctaHeadline,
    ctaUrl: row.ctaUrl,
    disclosureText: row.disclosureText,
    viewsCount: row.viewsCount,
    experimentId: row.experimentId ?? null,
    headlineVariantB: row.headlineVariantB ?? null,
    ctaVariantB: row.ctaVariantB ?? null,
    ctaClicksCount: row.ctaClicksCount ?? 0,
    active: row.active,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function selectLeadMagnetVariant(
  magnet: LeadMagnetRecord,
  ctx: BanditContextInput,
  explicitVariant?: string
): {
  variantKey: "A" | "B";
  headline: string;
  ctaHeadline: string;
  contextKey: string;
} {
  const norm = normalizeBanditContext(ctx);
  const hasB = Boolean(magnet.headlineVariantB || magnet.ctaVariantB);
  if (!hasB) {
    return {
      variantKey: "A",
      headline: magnet.title,
      ctaHeadline: magnet.ctaHeadline,
      contextKey: norm.contextKey,
    };
  }

  let variantKey: "A" | "B" = "A";
  if (explicitVariant === "B" || explicitVariant === "b") {
    variantKey = "B";
  } else if (explicitVariant === "A" || explicitVariant === "a") {
    variantKey = "A";
  } else {
    const expId = `exp_lm_${magnet.id}`;
    const slices = db
      .select()
      .from(contextualBanditSlices)
      .where(
        and(
          eq(contextualBanditSlices.experimentId, expId),
          eq(contextualBanditSlices.contextKey, norm.contextKey)
        )
      )
      .all();
    const map = new Map(slices.map((s) => [s.armId, s]));
    const rng = createPrng(hashSeed(`${expId}:${norm.contextKey}:${Date.now()}:${Math.random()}`));
    const sliceA = map.get("A");
    const sliceB = map.get("B");
    const drawA = sampleBeta(
      (sliceA && sliceA.exposures >= CONTEXT_SLICE_THRESHOLD ? sliceA.conversions : sliceA?.conversions ?? 0) + 1,
      Math.max(0, (sliceA?.exposures ?? 0) - (sliceA?.conversions ?? 0)) + 1,
      rng
    );
    const drawB = sampleBeta(
      (sliceB && sliceB.exposures >= CONTEXT_SLICE_THRESHOLD ? sliceB.conversions : sliceB?.conversions ?? 0) + 1,
      Math.max(0, (sliceB?.exposures ?? 0) - (sliceB?.conversions ?? 0)) + 1,
      rng
    );
    variantKey = drawB > drawA ? "B" : "A";
  }

  recordContextualSliceOutcome({
    experimentId: `exp_lm_${magnet.id}`,
    armId: variantKey,
    context: norm,
    exposuresDelta: 1,
    conversionsDelta: 0,
    revenueUsdDelta: 0,
  });

  return {
    variantKey,
    headline: variantKey === "B" && magnet.headlineVariantB ? magnet.headlineVariantB : magnet.title,
    ctaHeadline:
      variantKey === "B" && magnet.ctaVariantB ? magnet.ctaVariantB : magnet.ctaHeadline,
    contextKey: norm.contextKey,
  };
}

export function recordLeadMagnetAttributionView(
  magnet: LeadMagnetRecord,
  opts: {
    variantKey: "A" | "B";
    contextKey: string;
    platform?: string;
    clipId?: string | null;
  }
): void {
  db.update(leadMagnets)
    .set({ viewsCount: sql`${leadMagnets.viewsCount} + 1` })
    .where(eq(leadMagnets.id, magnet.id))
    .run();

  const now = new Date().toISOString();
  db.insert(attributionEvents)
    .values({
      id: `evt_lmv_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
      eventType: "lm_view",
      clipId: opts.clipId ?? magnet.linkedClipId ?? null,
      offerId: magnet.linkedOfferId ?? null,
      linkId: null,
      lpId: null,
      experimentId: magnet.experimentId ?? `exp_lm_${magnet.id}`,
      armId: opts.variantKey,
      subscriberId: null,
      platform: opts.platform || "web",
      subIdRaw: `lm_${magnet.slug}_${opts.variantKey}`,
      amountUsd: 0,
      isRecurring: false,
      isSimulated: false,
      metadataJson: {
        leadMagnetId: magnet.id,
        slug: magnet.slug,
        variantKey: opts.variantKey,
        contextKey: opts.contextKey,
      },
      occurredAt: now,
    })
    .run();
}

export function recordLeadMagnetCtaClick(
  magnet: LeadMagnetRecord,
  opts: {
    variantKey: "A" | "B";
    context: BanditContextInput;
    contextKey: string;
    clipId?: string | null;
  }
): string {
  db.update(leadMagnets)
    .set({ ctaClicksCount: sql`${leadMagnets.ctaClicksCount} + 1` })
    .where(eq(leadMagnets.id, magnet.id))
    .run();

  const now = new Date().toISOString();
  db.insert(attributionEvents)
    .values({
      id: `evt_lmc_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
      eventType: "lm_cta_click",
      clipId: opts.clipId ?? magnet.linkedClipId ?? null,
      offerId: magnet.linkedOfferId ?? null,
      linkId: null,
      lpId: null,
      experimentId: magnet.experimentId ?? `exp_lm_${magnet.id}`,
      armId: opts.variantKey,
      subscriberId: null,
      platform: opts.context.platform || "web",
      subIdRaw: `lm_${magnet.slug}_${opts.variantKey}`,
      amountUsd: 0,
      isRecurring: false,
      isSimulated: false,
      metadataJson: {
        leadMagnetId: magnet.id,
        slug: magnet.slug,
        variantKey: opts.variantKey,
        contextKey: opts.contextKey,
      },
      occurredAt: now,
    })
    .run();

  recordContextualSliceOutcome({
    experimentId: `exp_lm_${magnet.id}`,
    armId: opts.variantKey,
    context: opts.context,
    exposuresDelta: 0,
    conversionsDelta: 1,
    revenueUsdDelta: 0,
  });

  const rawCta = (magnet.ctaUrl || "").trim();
  if (!rawCta) {
    throw new Error("UNSAFE_URL:Lead Magnet has no configured CTA URL.");
  }
  if (rawCta.startsWith("/go/") || rawCta.startsWith("/lp/")) {
    const sep = rawCta.includes("?") ? "&" : "?";
    return `${rawCta}${sep}lm_slug=${encodeURIComponent(magnet.slug)}&variant=lm_${opts.variantKey}&platform=${encodeURIComponent(opts.context.platform || "web")}`;
  }
  return assertStrictPublicDestinationUrl(rawCta, "Lead Magnet CTA URL");
}

export function getLeadMagnetAnalytics(): LeadMagnetAnalyticsResponse {
  const magnets = db.select().from(leadMagnets).orderBy(desc(leadMagnets.createdAt)).all();
  const events = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((e) => !e.isSimulated);

  const items: LeadMagnetAnalyticsItem[] = magnets.map((m) => {
    const slug = normalizeSlug(m.slug);
    const viewEvents = events.filter(
      (e) =>
        e.eventType === "lm_view" &&
        ((e.metadataJson as Record<string, unknown> | null)?.leadMagnetId === m.id ||
          (e.subIdRaw || "").startsWith(`lm_${slug}_`))
    );
    const clickEvents = events.filter(
      (e) =>
        e.eventType === "lm_cta_click" &&
        ((e.metadataJson as Record<string, unknown> | null)?.leadMagnetId === m.id ||
          (e.subIdRaw || "").startsWith(`lm_${slug}_`))
    );
    const goClicks = events.filter(
      (e) =>
        e.eventType === "link_click" &&
        ((e.metadataJson as Record<string, unknown> | null)?.lmSlug === slug ||
          (e.subIdRaw || "").includes(`lm_${slug}`))
    ).length;

    const convEvents = m.linkedOfferId
      ? events.filter(
          (e) =>
            e.offerId === m.linkedOfferId &&
            ["conversion_initial", "conversion_renewal", "coupon_redeem"].includes(e.eventType)
        )
      : [];

    const views = Math.max(m.viewsCount, viewEvents.length);
    const ctaClicks = Math.max(m.ctaClicksCount ?? 0, clickEvents.length);
    const ctaCtrPct = views > 0 ? Number(((ctaClicks / views) * 100).toFixed(1)) : 0;

    const vAViews = viewEvents.filter((e) => e.armId !== "B").length;
    const vAClicks = clickEvents.filter((e) => e.armId !== "B").length;
    const vBViews = viewEvents.filter((e) => e.armId === "B").length;
    const vBClicks = clickEvents.filter((e) => e.armId === "B").length;
    const vACtr = vAViews > 0 ? Number(((vAClicks / vAViews) * 100).toFixed(1)) : 0;
    const vBCtr = vBViews > 0 ? Number(((vBClicks / vBViews) * 100).toFixed(1)) : 0;
    const vBLift =
      vACtr > 0 ? Number((((vBCtr - vACtr) / vACtr) * 100).toFixed(1)) : vBCtr > 0 ? 100 : 0;

    return {
      id: m.id,
      slug,
      title: m.title,
      views,
      ctaClicks,
      ctaCtrPct,
      goClicks,
      conversions: convEvents.length,
      revenueUsd: Number(convEvents.reduce((s, e) => s + e.amountUsd, 0).toFixed(2)),
      variantAViews: vAViews,
      variantAClicks: vAClicks,
      variantACtrPct: vACtr,
      variantBViews: vBViews,
      variantBClicks: vBClicks,
      variantBCtrPct: vBCtr,
      variantBLiftPct: vBLift,
      splitTestEnabled: Boolean(m.headlineVariantB || m.ctaVariantB),
      headlineVariantB: m.headlineVariantB ?? null,
      ctaVariantB: m.ctaVariantB ?? null,
    };
  });

  const totalViews = items.reduce((s, i) => s + i.views, 0);
  const totalCtaClicks = items.reduce((s, i) => s + i.ctaClicks, 0);
  const totalGoClicks = items.reduce((s, i) => s + i.goClicks, 0);
  const avgCtaCtrPct = totalViews > 0 ? Number(((totalCtaClicks / totalViews) * 100).toFixed(1)) : 0;
  const nonLmGoClicks = events.filter(
    (e) => e.eventType === "link_click" && !(e.metadataJson as Record<string, unknown> | null)?.lmSlug
  ).length;
  const baselineCtrPct = nonLmGoClicks > 0 ? 3.2 : 0;
  const lmToGoLiftPct = Number(Math.max(0, avgCtaCtrPct - baselineCtrPct).toFixed(1));

  return {
    items,
    summary: {
      totalMagnets: items.length,
      splitTestingCount: items.filter((i) => i.splitTestEnabled).length,
      totalViews,
      totalCtaClicks,
      avgCtaCtrPct,
      totalGoClicks,
      lmToGoLiftPct,
    },
    generatedAt: new Date().toISOString(),
  };
}
