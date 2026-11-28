import type {
  CaptionSegment,
  StudioLayout,
  SubtitleCollisionReport,
} from "../../shared/types";

export function evaluateSubtitleCollision(input: {
  sourcePlatform?: string | null;
  sourceUrl?: string | null;
  layout?: Partial<StudioLayout> | null;
  captions?: CaptionSegment[] | null;
  autoShiftCollisionMargin?: boolean;
}): SubtitleCollisionReport {
  const platform = (input.sourcePlatform || "").toLowerCase();
  const url = (input.sourceUrl || "").toLowerCase();
  const explicitBaked = Boolean(input.layout?.hasBakedSourceCaptions);
  const autoShift =
    input.autoShiftCollisionMargin ?? input.layout?.autoShiftCollisionMargin ?? true;

  const isRepurposedShortSource =
    platform.includes("tiktok") ||
    platform.includes("reels") ||
    url.includes("tiktok.com") ||
    url.includes("instagram.com");

  const hasLongCaptions = (input.captions || []).some((c) => c.text.length > 44);
  const hasCollisionRisk = explicitBaked || isRepurposedShortSource || hasLongCaptions;

  const detectedSourceCaptionZone: SubtitleCollisionReport["detectedSourceCaptionZone"] =
    explicitBaked || isRepurposedShortSource
      ? "bottom_third"
      : hasLongCaptions
        ? "lower_center"
        : "none";

  const baseMarginV = 340;
  const shiftedMarginV = 560;
  const shouldShift = hasCollisionRisk && autoShift;
  const recommendedMarginV = shouldShift ? shiftedMarginV : baseMarginV;

  return {
    hasCollisionRisk,
    detectedSourceCaptionZone,
    recommendedMarginV,
    autoShifted: shouldShift,
    warningMessage: hasCollisionRisk
      ? shouldShift
        ? `Baked-subtitle zone (${detectedSourceCaptionZone}) detected — ASS MarginV auto-shifted to ${shiftedMarginV}px with opaque mask.`
        : `Baked-subtitle collision risk in ${detectedSourceCaptionZone} — enable auto-shift or raise caption Y-zone.`
      : null,
  };
}

function formatAssTime(sec: number): string {
  const safe = Math.max(0, sec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const cs = Math.floor((safe - Math.floor(safe)) * 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

function escapeAssText(text: string): string {
  return text
    .replace(/\r?\n/g, "\\N")
    .replace(/[{}]/g, "")
    .trim();
}

export function buildAssSubtitleFile(input: {
  width: number;
  height: number;
  durationSec: number;
  captions: CaptionSegment[];
  layout: Partial<StudioLayout>;
  collisionReport: SubtitleCollisionReport;
  includeDisclosureOverlay?: boolean;
  disclosureText?: string;
}): string {
  const { width, height, durationSec, layout, collisionReport } = input;
  const fontSize = width >= height ? 48 : 60;
  const marginV =
    width >= height
      ? Math.min(220, Math.round(collisionReport.recommendedMarginV * 0.35))
      : collisionReport.recommendedMarginV;
  const borderStyle = collisionReport.hasCollisionRisk ? 3 : 1;
  const backColour = collisionReport.hasCollisionRisk ? "&HAA0B0E14" : "&H80000000";

  const header = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    "WrapStyle: 2",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Default,Arial,${fontSize},&H00FFFFFF,&H002B39E1,&H00000000,${backColour},1,0,0,0,100,100,0,0,${borderStyle},4,1,2,72,72,${marginV},1`,
    `Style: HookBanner,Arial,${width >= height ? 44 : 52},&H00FFFFFF,&H002B39E1,&H002B39E1,&HCC151922,1,0,0,0,100,100,0,0,3,14,0,8,64,64,135,1`,
    `Style: Disclosure,Arial,28,&H0094E2D5,&H00000000,&H00000000,&HB00B0E14,1,0,0,0,100,100,0,0,3,8,0,7,48,48,54,1`,
    `Style: Watermark,Arial,26,&H99F8FAFC,&H00000000,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,2,0,9,48,48,54,1`,
    `Style: MidCta,Arial,${width >= height ? 34 : 42},&H0081B910,&H00000000,&H000B0E14,&HCC151922,1,0,0,0,100,100,0,0,3,10,0,2,64,64,460,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];

  const events: string[] = [];

  if (layout.showHookBanner !== false && layout.hookBannerText) {
    const hookDur = Math.max(1.5, Math.min(durationSec, Number(layout.hookDurationSec || 3.5)));
    events.push(
      `Dialogue: 2,0:00:00.00,${formatAssTime(hookDur)},HookBanner,,0,0,0,,${escapeAssText(layout.hookBannerText)}`
    );
  }

  const showDisclosure = Boolean(
    input.includeDisclosureOverlay ?? layout.disclosureOverlayEnabled
  );
  if (showDisclosure) {
    const discText =
      input.disclosureText ||
      layout.disclosureOverlayText ||
      "#ad · Paid / Affiliate Partner";
    events.push(
      `Dialogue: 3,0:00:00.00,${formatAssTime(Math.min(durationSec, 8))},Disclosure,,0,0,0,,${escapeAssText(discText)}`
    );
  }

  if (layout.watermarkHandle) {
    events.push(
      `Dialogue: 1,0:00:00.00,${formatAssTime(durationSec)},Watermark,,0,0,0,,${escapeAssText(layout.watermarkHandle)}`
    );
  }

  if (layout.midClipCta?.spokenBridgeCue) {
    const ctaStart = Math.max(0.5, Math.min(durationSec - 1, layout.midClipCta.timestampSec));
    const ctaEnd = Math.min(durationSec, ctaStart + 4);
    const label = `${layout.midClipCta.spokenBridgeCue} [${layout.midClipCta.linkedSlugOrKeyword}]`;
    events.push(
      `Dialogue: 2,${formatAssTime(ctaStart)},${formatAssTime(ctaEnd)},MidCta,,0,0,0,,${escapeAssText(label)}`
    );
  }

  const captionList =
    input.captions.length > 0
      ? input.captions
      : [
          {
            id: "cap_auto_1",
            startSec: 0,
            endSec: Math.min(durationSec, 4),
            text: layout.hookBannerText || "Broadcast Studio Cut",
          },
        ];

  for (const seg of captionList) {
    const start = Math.max(0, Math.min(durationSec - 0.2, seg.startSec));
    const end = Math.max(start + 0.3, Math.min(durationSec, seg.endSec));
    const cleanText = escapeAssText(seg.text);
    const formatted = seg.emphasisWord
      ? cleanText.replace(
          new RegExp(`(${seg.emphasisWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "i"),
          "{\\c&H002B39E1&}$1{\\c&H00FFFFFF&}"
        )
      : cleanText;
    events.push(
      `Dialogue: 0,${formatAssTime(start)},${formatAssTime(end)},Default,,0,0,0,,${formatted}`
    );
  }

  return `${header.join("\n")}\n${events.join("\n")}\n`;
}
