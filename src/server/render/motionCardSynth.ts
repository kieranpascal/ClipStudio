import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import type {
  AuditActor,
  GenerateMotionCardResponse,
  MotionCardTemplateId,
} from "../../shared/types";
import { db, resolveDataDir } from "../db/client";
import { clipMediaAssets } from "../db/schema";
import { writeAuditLog } from "../modules/auth/audit";
import { mapAssetRow } from "../modules/clips/service";
import { probeFfmpegCapabilities, probeMediaFile, runFfmpegCommand } from "./ffmpegProbe";

interface TemplateTheme {
  badge: string;
  accentHex: string;
  secondaryHex: string;
  assPrimary: string;
  boxFilter: string;
}

const CARD_THEMES: Record<MotionCardTemplateId, TemplateTheme> = {
  payout_receipt: {
    badge: "VERIFIED PAYOUT",
    accentHex: "#10B981",
    secondaryHex: "#0E1117",
    assPrimary: "&H0081B910",
    boxFilter:
      "drawbox=x=90:y=520:w=900:h=760:color=#151922@0.96:t=fill,drawbox=x=90:y=520:w=900:h=10:color=#10B981@1.0:t=fill",
  },
  stat_counter: {
    badge: "KINETIC METRIC",
    accentHex: "#E1392B",
    secondaryHex: "#0B0E14",
    assPrimary: "&H002B39E1",
    boxFilter:
      "drawbox=x=80:y=560:w=920:h=640:color=#151922@0.96:t=fill,drawbox=x=80:y=560:w=16:h=640:color=#E1392B@1.0:t=fill",
  },
  imessage_bubble: {
    badge: "DM RECEIPT",
    accentHex: "#38BDF8",
    secondaryHex: "#0B1120",
    assPrimary: "&H00F8BD38",
    boxFilter:
      "drawbox=x=90:y=540:w=760:h=240:color=#1E293B@0.96:t=fill,drawbox=x=230:y=840:w=760:h=260:color=#0EA5E9@0.92:t=fill",
  },
  vs_comparison: {
    badge: "SPLIT COMPARISON",
    accentHex: "#F59E0B",
    secondaryHex: "#0B0E14",
    assPrimary: "&H000B9EF5",
    boxFilter:
      "drawbox=x=80:y=520:w=440:h=700:color=#281216@0.96:t=fill,drawbox=x=560:y=520:w=440:h=700:color=#0D2620@0.96:t=fill",
  },
};

function sanitizeAssText(raw: string, maxLen: number): string {
  return raw.replace(/[{}[\]\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildPreviewSvg(
  template: MotionCardTemplateId,
  headline: string,
  metricValue: string,
  subtitle: string
): string {
  const theme = CARD_THEMES[template];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="960" viewBox="0 0 540 960">
  <rect width="540" height="960" fill="#0B0E14"/>
  <rect x="44" y="260" width="452" height="390" rx="10" fill="#151922" stroke="#252C3B" stroke-width="2"/>
  <rect x="44" y="260" width="452" height="8" fill="${theme.accentHex}"/>
  <text x="68" y="308" fill="${theme.accentHex}" font-family="monospace" font-size="16" font-weight="700">${theme.badge}</text>
  <text x="68" y="366" fill="#F8FAFC" font-family="sans-serif" font-size="26" font-weight="800">${escapeXml(headline.slice(0, 32))}</text>
  <text x="68" y="458" fill="${theme.accentHex}" font-family="monospace" font-size="48" font-weight="800">${escapeXml(metricValue.slice(0, 22))}</text>
  <text x="68" y="520" fill="#CBD5E1" font-family="sans-serif" font-size="18">${escapeXml(subtitle.slice(0, 48))}</text>
  <text x="68" y="616" fill="#94A3B8" font-family="monospace" font-size="14">$0 PROCEDURAL MOTION CARD · 1080x1920</text>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

function buildAnimatedAss(
  template: MotionCardTemplateId,
  headline: string,
  metricValue: string,
  subtitle: string,
  durationSec: number
): string {
  const theme = CARD_THEMES[template];
  const h = sanitizeAssText(headline, 54);
  const m = sanitizeAssText(metricValue, 32);
  const s = sanitizeAssText(subtitle, 90);
  const durStr = `0:00:${String(Math.floor(durationSec)).padStart(2, "0")}.00`;

  const midSec = Math.max(0.5, durationSec * 0.35);
  const midStr = `0:00:0${Math.floor(midSec)}.${String(Math.round((midSec % 1) * 100)).padStart(2, "0")}`;

  const metricLine =
    template === "stat_counter"
      ? `Dialogue: 0,0:00:00.00,${midStr},Metric,,0,0,0,,{\\fad(120,80)}0 -> ${m}\nDialogue: 0,${midStr},${durStr},Metric,,0,0,0,,{\\t(0,220,\\fscx110\\fscy110)}${m}`
      : template === "vs_comparison"
        ? `Dialogue: 0,0:00:00.00,${durStr},Metric,,0,0,0,,{\\fad(180,120)}OLD WAY  VS  ${m}`
        : `Dialogue: 0,0:00:00.20,${durStr},Metric,,0,0,0,,{\\fad(200,150)}${m}`;

  return `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Badge,Arial,30,${theme.assPrimary},&H00000000,&H00000000,&H80000000,1,0,0,0,100,100,2,0,1,1,0,7,130,130,580,1
Style: Head,Arial,52,&H00F8FAFC,&H00000000,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,2,1,7,130,130,660,1
Style: Metric,Arial,88,${theme.assPrimary},&H00000000,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,3,2,7,130,130,830,1
Style: Sub,Arial,36,&H00CBD5E1,&H00000000,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,1,0,7,130,130,1020,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.00,${durStr},Badge,,0,0,0,,${theme.badge}
Dialogue: 0,0:00:00.00,${durStr},Head,,0,0,0,,{\\fad(160,120)}${h}
${metricLine}
Dialogue: 0,0:00:00.35,${durStr},Sub,,0,0,0,,{\\fad(220,120)}${s}
`;
}

export async function synthesizeMotionCard(
  input: {
    template: MotionCardTemplateId;
    headline: string;
    metricValue: string;
    subtitle: string;
    clipId?: string;
    durationSec?: number;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<GenerateMotionCardResponse> {
  const probe = await probeFfmpegCapabilities();
  if (!probe.ffmpegAvailable) {
    throw new Error("FFmpeg binary is required for $0 Procedural Motion-Card synthesis.");
  }

  const durationSec = Math.max(2, Math.min(8, Number(input.durationSec ?? 4)));
  const theme = CARD_THEMES[input.template];
  const motionDir = path.join(resolveDataDir(), "motion-cards");
  fs.mkdirSync(motionDir, { recursive: true });

  const fileName = `mcard_${input.template}_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}.mp4`;
  const outputPath = path.join(motionDir, fileName);
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "clipstudio-mcard-"));

  try {
    const assText = buildAnimatedAss(
      input.template,
      input.headline,
      input.metricValue,
      input.subtitle,
      durationSec
    );
    fs.writeFileSync(path.join(workDir, "card.ass"), assText, "utf8");

    const assPart = probe.hasLibass ? ",ass=card.ass" : "";
    const vf = `${theme.boxFilter}${assPart},format=yuv420p`;

    await runFfmpegCommand(
      [
        "-hide_banner",
        "-y",
        "-f",
        "lavfi",
        "-i",
        `color=c=${theme.secondaryHex}:s=1080x1920:r=30:d=${durationSec}`,
        "-f",
        "lavfi",
        "-i",
        `sine=frequency=523.25:sample_rate=48000:duration=0.35`,
        "-vf",
        vf,
        "-af",
        `volume=-18dB,apad=whole_dur=${durationSec}`,
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "22",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-t",
        durationSec.toFixed(2),
        "-movflags",
        "+faststart",
        outputPath,
      ],
      { cwd: workDir, timeoutMs: 45_000 }
    );

    const media = await probeMediaFile(outputPath);
    if (!media.fileExists || media.fileSizeBytes <= 0 || media.width !== 1080 || media.height !== 1920) {
      throw new Error("Synthesized Motion Card failed FFprobe verification.");
    }

    const assetId = `ast_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const streamUrl = `/api/studio/media/${assetId}/stream`;
    const now = new Date().toISOString();

    db.insert(clipMediaAssets)
      .values({
        id: assetId,
        clipId: input.clipId ?? null,
        assetRole: "ai_video",
        title: `[Motion Card · ${input.template}] ${input.headline.slice(0, 48)}`,
        filePath: outputPath,
        sourceUrl: streamUrl,
        license: "owned-studio-procedural-0usd",
        niche: "tech-ai",
        metadataJson: {
          template: input.template,
          headline: input.headline,
          metricValue: input.metricValue,
          width: media.width,
          height: media.height,
          durationSec: media.formatDurationSec,
          fileSizeBytes: media.fileSizeBytes,
          providerCostUsd: 0,
        },
        createdAt: now,
      })
      .run();

    const row = db.select().from(clipMediaAssets).where(eq(clipMediaAssets.id, assetId)).get()!;
    writeAuditLog({
      actor,
      action: "motion_card_synthesized",
      entityType: "clip_media_asset",
      entityId: assetId,
      status: "executed",
      details: {
        template: input.template,
        clipId: input.clipId ?? null,
        width: media.width,
        height: media.height,
        fileSizeBytes: media.fileSizeBytes,
        userId: userId ?? null,
      },
    });

    return {
      asset: mapAssetRow(row),
      template: input.template,
      streamUrl,
      previewSvgDataUri: buildPreviewSvg(
        input.template,
        input.headline,
        input.metricValue,
        input.subtitle
      ),
      width: media.width,
      height: media.height,
      durationSec: Number(media.formatDurationSec.toFixed(2)),
      ffmpegRendered: true,
      providerCostUsd: 0,
    };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}
