import { eq } from "drizzle-orm";
import type {
  AuditActor,
  ClipRecord,
  ComplianceCheckItem,
  ComplianceCheckResult,
} from "../../../shared/types";
import { db } from "../../db/client";
import { clips } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { mapClipRow } from "../clips/service";

export function runCompliancePreflight(
  clipId: string,
  opts?: {
    targetPlatform?: string;
    durationTargetMode?: "shorts_rapid_25_58" | "tiktok_rewards_65_90";
    audioRoyaltyFreeVerified?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): { clip: ClipRecord; compliance: ComplianceCheckResult } {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) throw new Error(`Clip "${clipId}" not found.`);

  const targetPlatform = opts?.targetPlatform || row.sourcePlatform || "YouTube Shorts";
  const isTikTok = targetPlatform.toLowerCase().includes("tiktok");
  const mode =
    opts?.durationTargetMode ||
    (isTikTok && row.durationSec >= 60 ? "tiktok_rewards_65_90" : "shorts_rapid_25_58");
  const dur = Number(row.durationSec || 0);
  const layout = (row.layoutJson || {}) as Record<string, unknown>;
  const seo = (row.seoJson || {}) as Record<string, unknown>;
  const captions = Array.isArray(row.captionsJson) ? row.captionsJson : [];

  let durationStatus: ComplianceCheckResult["durationStatus"] = "optimal";
  let durationWarning: string | null = null;
  if (mode === "tiktok_rewards_65_90") {
    if (dur < 60) {
      durationStatus = "mismatch";
      durationWarning = `Clip is ${dur}s — TikTok Creator Rewards requires >60s (target 65–90s).`;
    } else if (dur > 95) {
      durationStatus = "warning";
      durationWarning = `Clip is ${dur}s — avoid padded loops beyond 90s.`;
    }
  } else {
    if (dur > 58) {
      durationStatus = "warning";
      durationWarning = `Clip is ${dur}s — rapid Shorts target 25–58s; >60s triggers stricter Content ID checks.`;
    } else if (dur < 20) {
      durationStatus = "warning";
      durationWarning = `Clip is ${dur}s — 25–58s is optimal for Shorts retention.`;
    }
  }

  const audioSafe = Boolean(
    opts?.audioRoyaltyFreeVerified ??
      (layout.isolateVocalsDmca === true || layout.musicBedId === "none" || !layout.musicBedId)
  );
  const ytOver60sContentIdRisk = dur > 60 && !audioSafe;

  const visualOriginalityScore = Math.min(
    98,
    54 +
      (layout.template ? 12 : 0) +
      (Array.isArray(row.brollCuesJson) && row.brollCuesJson.length > 0 ? 12 : 0) +
      (captions.length >= 2 ? 10 : 0) +
      (row.duplicateCrossPosts === 0 ? 10 : 2)
  );

  const disclosureTextCombined = `${String(seo.caption || "")} ${String(seo.disclosure || "")} ${String(layout.disclosureOverlayText || "")}`;
  const disclosurePresent =
    Boolean(layout.disclosureOverlayEnabled) ||
    /(#ad\b|#affiliate\b|paid partnership|affiliate link)/i.test(disclosureTextCombined);

  const checks: ComplianceCheckItem[] = [
    {
      id: "duration_split",
      label: "Duration Target Split",
      status: durationStatus === "optimal" ? "pass" : durationStatus === "warning" ? "warn" : "fail",
      detail:
        durationWarning ||
        `${dur}s fits ${mode === "tiktok_rewards_65_90" ? "65–90s TikTok Rewards" : "25–58s Rapid Shorts"}.`,
    },
    {
      id: "yt_content_id",
      label: "YouTube >60s Content ID Guard",
      status: ytOver60sContentIdRisk ? "fail" : "pass",
      detail: ytOver60sContentIdRisk
        ? "Duration >60s with unverified/non-royalty-free audio risks global Content ID block."
        : dur > 60
          ? "Duration >60s with royalty-free / vocal-isolated audio verified."
          : "Under 60s threshold.",
    },
    {
      id: "originality",
      label: "Visual Originality Diversity",
      status: visualOriginalityScore >= 72 ? "pass" : "warn",
      detail: `Originality score ${visualOriginalityScore}/100 (template + B-roll + captions).`,
    },
    {
      id: "disclosure",
      label: "UK ASA / US FTC Upfront Disclosure",
      status: disclosurePresent ? "pass" : "fail",
      detail: disclosurePresent
        ? "Upfront #ad / affiliate disclosure detected."
        : "Missing upfront #ad / affiliate disclosure overlay & caption tag.",
    },
  ];

  const failCount = checks.filter((c) => c.status === "fail").length;
  const warnCount = checks.filter((c) => c.status === "warn").length;
  const score = Math.max(20, 100 - failCount * 24 - warnCount * 10);
  const now = new Date().toISOString();

  const compliance: ComplianceCheckResult = {
    passed: failCount === 0,
    score,
    targetPlatform,
    durationTargetMode: mode,
    durationStatus,
    durationWarning,
    ytOver60sContentIdRisk,
    visualOriginalityScore,
    disclosurePresent,
    disclosureRecommendedText: "#ad · Affiliate Partner Link",
    checks,
    checkedAt: now,
  };

  db.update(clips)
    .set({
      complianceFlagsJson: compliance as unknown as Record<string, unknown>,
      updatedAt: now,
    })
    .where(eq(clips.id, clipId))
    .run();

  writeAuditLog({
    actor,
    action: "clip_compliance_checked",
    entityType: "clip",
    entityId: clipId,
    status: "executed",
    details: {
      passed: compliance.passed,
      score,
      ytOver60sContentIdRisk,
      disclosurePresent,
      userId: userId ?? null,
    },
  });

  return {
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!),
    compliance,
  };
}

export function applyComplianceDisclosure(
  clipId: string,
  jurisdiction: "UK" | "US" | "EU" = "UK",
  customText?: string,
  actor: AuditActor = "user",
  userId?: string
): { clip: ClipRecord; compliance: ComplianceCheckResult } {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) throw new Error(`Clip "${clipId}" not found.`);

  const text =
    customText?.trim() ||
    (jurisdiction === "UK"
      ? "#ad · Paid / Affiliate Partner"
      : jurisdiction === "EU"
        ? "#ad · Werbehinweis / Affiliate"
        : "#ad #affiliate");

  const nextLayout = {
    ...(row.layoutJson || {}),
    disclosureOverlayEnabled: true,
    disclosureOverlayText: text,
  };
  const existingSeo = (row.seoJson || {}) as Record<string, unknown>;
  const prevCaption = String(existingSeo.caption || row.title);
  const nextCaption = prevCaption.includes("#ad") ? prevCaption : `${prevCaption} ${text}`;

  db.update(clips)
    .set({
      layoutJson: nextLayout,
      seoJson: { ...existingSeo, disclosure: text, caption: nextCaption },
      updatedAt: new Date().toISOString(),
    })
    .where(eq(clips.id, clipId))
    .run();

  return runCompliancePreflight(clipId, undefined, actor, userId);
}
