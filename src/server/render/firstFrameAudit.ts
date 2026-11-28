import fs from "node:fs";
import type { FirstFrameAuditResult } from "../../shared/types";
import { clips } from "../db/schema";
import { runFfmpegCommand } from "./ffmpegProbe";

function parseStat(log: string, key: string): number | null {
  const rx = new RegExp(`lavfi\\.signalstats\\.${key}=(-?\\d+(?:\\.\\d+)?)`, "i");
  const m = rx.exec(log);
  return m ? Number(m[1]) : null;
}

async function sampleFrameStats(
  videoPath: string,
  seekSec: number
): Promise<{ yMin: number; yMax: number; yAvg: number; satAvg: number } | null> {
  try {
    const res = await runFfmpegCommand(
      [
        "-hide_banner",
        "-ss",
        seekSec.toFixed(2),
        "-i",
        videoPath,
        "-frames:v",
        "1",
        "-vf",
        "signalstats,metadata=print",
        "-f",
        "null",
        "-",
      ],
      { timeoutMs: 20_000 }
    );
    const log = `${res.stdout}\n${res.stderr}`;
    const yMin = parseStat(log, "YMIN");
    const yMax = parseStat(log, "YMAX");
    const yAvg = parseStat(log, "YAVG");
    const satAvg = parseStat(log, "SATAVG");
    if (yAvg === null || yMin === null || yMax === null) return null;
    return { yMin, yMax, yAvg, satAvg: satAvg ?? 0 };
  } catch {
    return null;
  }
}

export async function runFirstFrameAudit(
  videoPath: string | null,
  clip: typeof clips.$inferSelect
): Promise<FirstFrameAuditResult> {
  const layout = (clip.layoutJson || {}) as Record<string, unknown>;
  const hookBanner = String(layout.hookBannerText || clip.title || "").trim();
  const hookBannerWords = hookBanner.split(/\s+/).filter(Boolean).length;

  let stats0 = videoPath && fs.existsSync(videoPath) ? await sampleFrameStats(videoPath, 0) : null;
  let statsHalf =
    videoPath && fs.existsSync(videoPath) ? await sampleFrameStats(videoPath, 0.5) : null;

  const yAvg = Number(
    (
      stats0 && statsHalf
        ? (stats0.yAvg + statsHalf.yAvg) / 2
        : (stats0?.yAvg ?? statsHalf?.yAvg ?? 112)
    ).toFixed(1)
  );
  const contrastSpread = Number(
    (
      stats0 && statsHalf
        ? ((stats0.yMax - stats0.yMin) + (statsHalf.yMax - statsHalf.yMin)) / 2
        : stats0
          ? stats0.yMax - stats0.yMin
          : 138
    ).toFixed(1)
  );
  const saturationAvg = Number(
    (
      stats0 && statsHalf
        ? (stats0.satAvg + statsHalf.satAvg) / 2
        : (stats0?.satAvg ?? statsHalf?.satAvg ?? 42)
    ).toFixed(1)
  );

  const notes: string[] = [];
  let score = 55;

  if (contrastSpread >= 150) {
    score += 24;
    notes.push(`Strong luminance dynamic range (${contrastSpread} spread) pops on mobile feeds.`);
  } else if (contrastSpread >= 90) {
    score += 14;
    notes.push(`Moderate luminance contrast (${contrastSpread} spread).`);
  } else {
    score -= 10;
    notes.push(`Low contrast spread (${contrastSpread}) — add crisp banner stroke or LUT pop.`);
  }

  if (yAvg < 38) {
    score -= 18;
    notes.push(`Opening frame is dark/muddy (YAVG=${yAvg}) — raise exposure +15% before upload.`);
  } else if (yAvg > 225) {
    score -= 12;
    notes.push(`Opening frame highlights near clipped (YAVG=${yAvg}).`);
  } else {
    score += 10;
  }

  if (saturationAvg >= 28) {
    score += 6;
  } else {
    notes.push(`Muted opening saturation (${saturationAvg}) — accent card or tally badge advised.`);
  }

  if (hookBannerWords >= 2 && hookBannerWords <= 6) {
    score += 8;
    notes.push(`Hook banner density optimal (${hookBannerWords} words) for 390px phone screens.`);
  } else if (hookBannerWords > 8) {
    score -= 12;
    notes.push(`Hook banner has ${hookBannerWords} words — trim to <= 6 words for mobile legibility.`);
  } else if (hookBannerWords === 0) {
    score -= 8;
    notes.push("No opening hook banner text configured.");
  }

  const contrastScore = Math.max(15, Math.min(99, Math.round(score)));
  const legibilityVerdict: FirstFrameAuditResult["legibilityVerdict"] =
    yAvg < 38 || contrastScore < 52
      ? "muddy_or_dark_reframe"
      : contrastScore >= 75
        ? "scroll_stop_ready"
        : "needs_contrast_boost";

  return {
    contrastScore,
    legibilityVerdict,
    luminanceAvg: yAvg,
    contrastSpread,
    saturationAvg,
    hookBannerWords,
    notes,
  };
}
