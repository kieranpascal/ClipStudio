import { eq } from "drizzle-orm";
import type {
  PublishReadinessCheck,
  PublishReadinessResponse,
  PublishRecommendedSlot,
} from "../../../shared/types";
import { db } from "../../db/client";
import { clips } from "../../db/schema";
import { listClips, mapClipRow } from "../clips/service";
import { listClipAssets } from "../studio/studioService";

function buildPeakSlots(existingScheduledIso: Set<string>): PublishRecommendedSlot[] {
  const now = new Date();
  const candidates: Array<{ offsetHours: number; hourUtc: number; label: string; reason: string }> = [
    { offsetHours: 2, hourUtc: -1, label: "+2h Rapid Drop", reason: "Immediate next queue slot" },
    { offsetHours: 0, hourUtc: 17, label: "Today 17:00 UTC Peak", reason: "High Shorts & TikTok evening velocity" },
    { offsetHours: 24, hourUtc: 14, label: "Tomorrow 14:00 UTC Morning", reason: "Strong US East / EU afternoon overlap" },
    { offsetHours: 24, hourUtc: 21, label: "Tomorrow 21:00 UTC Prime", reason: "Prime evening binge & affiliate conversion" },
  ];

  const slots: PublishRecommendedSlot[] = [];
  for (const c of candidates) {
    const dt = new Date(now.getTime() + c.offsetHours * 3600_000);
    if (c.hourUtc >= 0) {
      dt.setUTCHours(c.hourUtc, 0, 0, 0);
      if (dt.getTime() <= now.getTime() + 15 * 60_000) {
        dt.setUTCDate(dt.getUTCDate() + 1);
      }
    } else {
      dt.setUTCMinutes(0, 0, 0);
    }
    const iso = dt.toISOString();
    if (!existingScheduledIso.has(iso)) {
      slots.push({ id: `slot_${slots.length + 1}`, label: c.label, isoTimestamp: iso, reason: c.reason });
    }
    if (slots.length >= 3) break;
  }
  return slots;
}

export function getClipPublishReadiness(
  clipId: string,
  targetPlatform?: string
): PublishReadinessResponse {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) {
    throw new Error(`Clip "${clipId}" not found.`);
  }
  const clip = mapClipRow(row);
  const platform = targetPlatform || clip.sourcePlatform || "YouTube Shorts";
  const assets = listClipAssets(clipId);
  const hasRenderedMp4 = assets.some((a) => a.assetRole === "rendered_mp4");

  const seo = (clip.seo || {}) as Record<string, unknown>;
  const smartCta = (seo.smartCta || null) as Record<string, unknown> | null;
  const expansion = (seo.expansionDefaults || null) as Record<string, unknown> | null;
  const ctaSlug =
    typeof seo.bridgePageSlug === "string" && seo.bridgePageSlug
      ? `/lp/${seo.bridgePageSlug}`
      : typeof seo.ctaLinkSlug === "string" && seo.ctaLinkSlug
        ? `/go/${seo.ctaLinkSlug}`
        : typeof expansion?.ctaUrl === "string" && expansion.ctaUrl
          ? expansion.ctaUrl
          : typeof seo.ctaSlug === "string"
            ? seo.ctaSlug
            : null;
  const hasSmartCta = Boolean(
    ctaSlug ||
      (typeof smartCta?.ctaCopy === "string" && smartCta.ctaCopy.trim().length > 0) ||
      (typeof seo.cta === "string" && seo.cta.trim().length > 0)
  );

  const combinedText = `${clip.title} ${clip.transcript || ""} ${JSON.stringify(seo)}`.toLowerCase();
  const complianceObj = (clip.complianceFlags || {}) as Record<string, unknown>;
  const hasDisclosure =
    Boolean(complianceObj.disclosurePresent) ||
    /#ad\b|affiliate|paid partnership|#sponsored|commission/i.test(combinedText);

  const checks: PublishReadinessCheck[] = [];

  checks.push({
    id: "rendered_mp4",
    label: "Rendered Media Asset",
    status: hasRenderedMp4 ? "pass" : "warn",
    detail: hasRenderedMp4
      ? "Rendered MP4 artifact verified in local asset registry."
      : "No rendered_mp4 asset yet — queue FFmpeg render in Cut Studio or publish dry-run.",
  });

  checks.push({
    id: "qa_status",
    label: "QA Gate Status",
    status: clip.qaStatus === "approved" ? "pass" : clip.qaStatus === "rejected" ? "fail" : "warn",
    detail:
      clip.qaStatus === "approved"
        ? "Approved in Studio QA review."
        : `Current QA status is "${clip.qaStatus}".`,
  });

  checks.push({
    id: "disclosure",
    label: "FTC / Platform Disclosure",
    status: hasDisclosure ? "pass" : "warn",
    detail: hasDisclosure
      ? "Affiliate / #ad disclosure marker detected."
      : "Missing #ad or Paid Partnership tag before live affiliate push.",
  });

  checks.push({
    id: "smart_cta",
    label: "Funnel & Affiliate CTA",
    status: hasSmartCta ? "pass" : "warn",
    detail: ctaSlug
      ? `Linked to high-EPC funnel CTA (${ctaSlug}).`
      : hasSmartCta
        ? "Custom CTA configured in clip SEO metadata."
        : "No /go or /lp CTA attached — run Smart CTA Auto-Injector.",
  });

  const dur = Number(clip.durationSec || 0);
  const isTikTok = platform.toLowerCase().includes("tiktok");
  const durOk = isTikTok ? dur >= 60 || (dur >= 15 && dur <= 58) : dur >= 12 && dur <= 60;
  checks.push({
    id: "duration_fit",
    label: "Platform Duration Fit",
    status: durOk ? "pass" : "warn",
    detail: durOk
      ? `${dur}s matches ${platform} pacing profile.`
      : `${dur}s is outside recommended ${platform} duration envelope.`,
  });

  const existingScheduled = new Set(
    listClips()
      .map((c) => c.scheduledFor)
      .filter((s): s is string => Boolean(s))
  );

  const passCount = checks.filter((c) => c.status === "pass").length;
  const hasFail = checks.some((c) => c.status === "fail");
  const score = Math.round((passCount / checks.length) * 100);
  const overallStatus = hasFail
    ? "blocked"
    : checks.every((c) => c.status === "pass")
      ? "ready"
      : "needs_attention";

  return {
    clipId: clip.id,
    clipTitle: clip.title,
    targetPlatform: platform,
    overallStatus,
    score,
    checks,
    hasDisclosure,
    hasSmartCta,
    hasRenderedMp4,
    ctaSlug,
    recommendedSlots: buildPeakSlots(existingScheduled),
  };
}
