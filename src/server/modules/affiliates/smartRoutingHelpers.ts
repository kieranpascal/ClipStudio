import crypto from "node:crypto";
import { eq, or, sql } from "drizzle-orm";
import { db } from "../../db/client";
import {
  affiliateOffers,
  attributionEvents,
  cloakedLinks,
} from "../../db/schema";
import { selectArmForExperiment } from "../experiments/routingService";
import {
  appendSubIdParams,
  assertSafeHttpUrl,
  assertStrictPublicDestinationUrl,
  isSafeHttpUrl,
  normalizeSlug,
} from "./urlSafety";

export interface RedirectRequestMeta {
  countryHeader?: string;
  acceptLanguage?: string;
  userAgent?: string;
}

export function sanitizeGeoRouting(
  raw: Record<string, string> | null | undefined
): Record<string, string> | null {
  if (!raw) return null;
  const out: Record<string, string> = {};
  for (const [code, url] of Object.entries(raw)) {
    const cleanCode = code.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(cleanCode)) {
      throw new Error(`INVALID_GEO_CODE: "${code}" must be a 2-letter ISO country code.`);
    }
    out[cleanCode] = assertStrictPublicDestinationUrl(url, `Geo routing URL (${cleanCode})`);
  }
  return Object.keys(out).length > 0 ? out : null;
}

export function sanitizeDeviceRouting(
  raw: { mobile?: string; desktop?: string } | null | undefined
): { mobile?: string; desktop?: string } | null {
  if (!raw) return null;
  const out: { mobile?: string; desktop?: string } = {};
  if (raw.mobile) {
    out.mobile = assertStrictPublicDestinationUrl(raw.mobile, "Mobile routing URL");
  }
  if (raw.desktop) {
    out.desktop = assertStrictPublicDestinationUrl(raw.desktop, "Desktop routing URL");
  }
  return out.mobile || out.desktop ? out : null;
}

export function detectGeoCountry(
  query: Record<string, unknown>,
  meta?: RedirectRequestMeta
): string {
  const qGeo = typeof query.geo === "string" ? query.geo.trim().toUpperCase() : "";
  if (/^[A-Z]{2}$/.test(qGeo)) return qGeo;

  const hdr = (meta?.countryHeader || "").trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(hdr) && hdr !== "XX" && hdr !== "T1") return hdr;

  const lang = (meta?.acceptLanguage || "").split(",")[0]?.trim() || "";
  const regionMatch = lang.match(/^[a-z]{2,3}[-_]([A-Za-z]{2})\b/);
  if (regionMatch) return regionMatch[1].toUpperCase();

  const baseLang = lang.slice(0, 2).toLowerCase();
  const langMap: Record<string, string> = {
    de: "DE",
    fr: "FR",
    es: "ES",
    ja: "JP",
    pt: "BR",
    it: "IT",
    ko: "KR",
  };
  return langMap[baseLang] || "US";
}

export function detectDeviceType(userAgent?: string): "mobile" | "desktop" {
  const ua = (userAgent || "").toLowerCase();
  if (/(iphone|ipad|ipod|android|mobile|blackberry|iemobile|opera mini)/i.test(ua)) {
    return "mobile";
  }
  return "desktop";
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
  query: Record<string, unknown>,
  reqMeta?: RedirectRequestMeta
): {
  redirectUrl: string;
  clickId: string;
  linkId: string;
  offerId: string;
  armId: string | null;
  geoCountry: string;
  deviceType: "mobile" | "desktop";
  failoverUsed: boolean;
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

  const platform =
    typeof query.platform === "string" && query.platform.trim()
      ? query.platform.trim().slice(0, 40)
      : "web";
  const geoCountry = detectGeoCountry(query, reqMeta);
  const deviceType = detectDeviceType(reqMeta?.userAgent);

  let selectedArmId: string | null = null;
  let targetOfferId = link.defaultOfferId;
  let targetUrlOverride: string | null = null;
  let armVariantLabel: string | null = null;
  let contextKey: string | null = null;

  if (link.experimentId) {
    const picked = selectArmForExperiment(link.experimentId, {
      platform,
      geoCountry,
      deviceType,
    });
    if (picked) {
      const chosen = picked.arm;
      selectedArmId = chosen.id;
      armVariantLabel = chosen.label;
      contextKey = picked.contextKey ?? null;
      const payload = (chosen.payloadJson || {}) as Record<string, unknown>;
      if (typeof payload.offerId === "string" && payload.offerId.trim()) {
        targetOfferId = payload.offerId.trim();
      }
      if (typeof payload.destinationUrl === "string" && payload.destinationUrl.trim()) {
        targetUrlOverride = payload.destinationUrl.trim();
      }
    }
  }

  const offer = db
    .select()
    .from(affiliateOffers)
    .where(eq(affiliateOffers.id, targetOfferId))
    .get();

  let failoverUsed = false;
  let routingMode = "default";
  let rawDestination = targetUrlOverride || offer?.destinationUrl || "";

  const primaryBroken =
    Boolean(link.failoverActive) ||
    !offer ||
    offer.status === "paused" ||
    offer.status === "expired" ||
    !isSafeHttpUrl(offer.destinationUrl);

  if (primaryBroken && !targetUrlOverride) {
    const fbOffer = link.fallbackOfferId
      ? db.select().from(affiliateOffers).where(eq(affiliateOffers.id, link.fallbackOfferId)).get()
      : null;
    if (
      fbOffer &&
      fbOffer.status !== "paused" &&
      fbOffer.status !== "expired" &&
      isSafeHttpUrl(fbOffer.destinationUrl)
    ) {
      rawDestination = fbOffer.destinationUrl;
      targetOfferId = fbOffer.id;
      failoverUsed = true;
      routingMode = "failover_offer";
    } else if (link.fallbackUrl) {
      rawDestination = assertStrictPublicDestinationUrl(link.fallbackUrl, "Fallback URL");
      failoverUsed = true;
      routingMode = "failover_url";
    }
  } else if (!targetUrlOverride) {
    const geoTarget = link.geoRoutingJson?.[geoCountry];
    const deviceTarget = link.deviceRoutingJson?.[deviceType];
    if (geoTarget) {
      rawDestination = assertStrictPublicDestinationUrl(geoTarget, `Geo URL (${geoCountry})`);
      routingMode = `geo_${geoCountry}`;
    } else if (deviceTarget) {
      rawDestination = assertStrictPublicDestinationUrl(deviceTarget, `Device URL (${deviceType})`);
      routingMode = `device_${deviceType}`;
    }
  }

  if (!rawDestination) {
    throw new Error("OFFER_NOT_FOUND");
  }

  const safeDestination = assertSafeHttpUrl(rawDestination, "Redirect destination");

  const clipId =
    typeof query.clip_id === "string" && query.clip_id.trim()
      ? query.clip_id.trim().slice(0, 80)
      : typeof query.clipId === "string" && query.clipId.trim()
        ? query.clipId.trim().slice(0, 80)
        : null;
  const variant =
    typeof query.variant === "string" && query.variant.trim()
      ? query.variant.trim().slice(0, 40)
      : armVariantLabel || "default";
  const dmVariantId =
    typeof query.dmv === "string" && query.dmv.trim()
      ? query.dmv.trim().slice(0, 60)
      : variant.startsWith("dmv_")
        ? variant
        : null;
  const lmSlug =
    typeof query.lm_slug === "string" && query.lm_slug.trim()
      ? normalizeSlug(query.lm_slug)
      : null;

  const clickId = crypto.randomUUID();
  const subid = buildSubId(
    link.subIdTemplate,
    clipId,
    platform,
    dmVariantId ? dmVariantId : variant
  );
  const redirectUrl = appendSubIdParams(safeDestination, {
    subid,
    clickId,
    extra: { geo: geoCountry, device: deviceType },
  });

  const now = new Date().toISOString();
  const eventId = `evt_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;

  db.insert(attributionEvents)
    .values({
      id: eventId,
      eventType: "link_click",
      clipId,
      offerId: targetOfferId,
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
        dmVariantId,
        lmSlug,
        geoCountry,
        deviceType,
        contextKey,
        failoverUsed,
        routingMode,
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
    offerId: targetOfferId,
    armId: selectedArmId,
    geoCountry,
    deviceType,
    failoverUsed,
  };
}
