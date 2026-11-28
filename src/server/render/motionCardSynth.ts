import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  GenerateMotionCardResponse,
  MotionCardGalleryItem,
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
      "drawbox=x=90:y=520:w=900:h=760:color=#151922@0.96:t=fill,drawbox=x=90:y=520:w=900:h=10:color={{ACCENT}}@1.0:t=fill",
  },
  stat_counter: {
    badge: "KINETIC METRIC",
    accentHex: "#E1392B",
    secondaryHex: "#0B0E14",
    assPrimary: "&H002B39E1",
    boxFilter:
      "drawbox=x=80:y=560:w=920:h=640:color=#151922@0.96:t=fill,drawbox=x=80:y=560:w=16:h=640:color={{ACCENT}}@1.0:t=fill",
  },
  imessage_bubble: {
    badge: "DM RECEIPT",
    accentHex: "#38BDF8",
    secondaryHex: "#0B1120",
    assPrimary: "&H00F8BD38",
    boxFilter:
      "drawbox=x=90:y=540:w=760:h=240:color=#1E293B@0.96:t=fill,drawbox=x=230:y=840:w=760:h=260:color={{ACCENT}}@0.92:t=fill",
  },
  vs_comparison: {
    badge: "SPLIT COMPARISON",
    accentHex: "#F59E0B",
    secondaryHex: "#0B0E14",
    assPrimary: "&H000B9EF5",
    boxFilter:
      "drawbox=x=80:y=520:w=440:h=700:color=#281216@0.96:t=fill,drawbox=x=560:y=520:w=440:h=700:color=#0D2620@0.96:t=fill",
  },
  dashboard_kpi_pop: {
    badge: "LIVE DASHBOARD KPI",
    accentHex: "#10B981",
    secondaryHex: "#0B0E14",
    assPrimary: "&H0081B910",
    boxFilter:
      "drawbox=x=80:y=500:w=920:h=780:color=#151922@0.96:t=fill,drawbox=x=140:y=1060:w=120:h=160:color=#252C3B@1:t=fill,drawbox=x=300:y=980:w=120:h=240:color=#38BDF8@0.9:t=fill,drawbox=x=460:y=880:w=120:h=340:color={{ACCENT}}@1:t=fill",
  },
  comment_reply_card: {
    badge: "COMMENT-TO-DM REPLY",
    accentHex: "#F43F5E",
    secondaryHex: "#0B0E14",
    assPrimary: "&H005E3FF4",
    boxFilter:
      "drawbox=x=80:y=520:w=920:h=280:color=#151922@0.96:t=fill,drawbox=x=140:y=840:w=860:h=360:color=#111827@0.96:t=fill,drawbox=x=140:y=840:w=14:h=360:color={{ACCENT}}@1:t=fill",
  },
};

function hexToAssColor(hex: string): string {
  const clean = hex.replace("#", "");
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return "&H0081B910";
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  return `&H00${b}${g}${r}`.toUpperCase();
}

function sanitizeAssText(raw: string, maxLen: number): string {
  return raw.replace(/[{}[\]\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function escapeXml(raw: string): string {
  return raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buildPreviewSvg(
  template: MotionCardTemplateId,
  headline: string,
  metricValue: string,
  subtitle: string,
  accentHex: string
): string {
  const theme = CARD_THEMES[template];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="960" viewBox="0 0 540 960">
  <rect width="540" height="960" fill="#0B0E14"/>
  <rect x="44" y="260" width="452" height="390" rx="10" fill="#151922" stroke="#252C3B" stroke-width="2"/>
  <rect x="44" y="260" width="452" height="8" fill="${accentHex}"/>
  <text x="68" y="308" fill="${accentHex}" font-family="monospace" font-size="16" font-weight="700">${theme.badge}</text>
  <text x="68" y="366" fill="#F8FAFC" font-family="sans-serif" font-size="26" font-weight="800">${escapeXml(headline.slice(0, 32))}</text>
  <text x="68" y="458" fill="${accentHex}" font-family="monospace" font-size="48" font-weight="800">${escapeXml(metricValue.slice(0, 22))}</text>
  <text x="68" y="520" fill="#CBD5E1" font-family="sans-serif" font-size="18">${escapeXml(subtitle.slice(0, 48))}</text>
  <text x="68" y="616" fill="#94A3B8" font-family="monospace" font-size="14">$0 PROCEDURAL HOOK PROP · 1080x1920</text>
</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

function buildAnimatedAss(
  template: MotionCardTemplateId,
  headline: string,
  metricValue: string,
  subtitle: string,
  durationSec: number,
  assPrimary: string
): string {
  const theme = CARD_THEMES[template];
  const h = sanitizeAssText(headline, 54);
  const m = sanitizeAssText(metricValue, 32);
  const s = sanitizeAssText(subtitle, 90);
  const durStr = `0:00:${String(Math.floor(durationSec)).padStart(2, "0")}.00`;
  const midSec = Math.max(0.5, durationSec * 0.35);
  const midStr = `0:00:0${Math.floor(midSec)}.${String(Math.round((midSec % 1) * 100)).padStart(2, "0")}`;

  const metricLine =
    template === "stat_counter" || template === "dashboard_kpi_pop"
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
Style: Badge,Arial,30,${assPrimary},&H00000000,&H00000000,&H80000000,1,0,0,0,100,100,2,0,1,1,0,7,130,130,580,1
Style: Head,Arial,52,&H00F8FAFC,&H00000000,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,2,1,7,130,130,660,1
Style: Metric,Arial,88,${assPrimary},&H00000000,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,3,2,7,130,130,830,1
Style: Sub,Arial,36,&H00CBD5E1,&H00000000,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,1,0,7,130,130,1020,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.00,${durStr},Badge,,0,0,0,,${theme.badge}
Dialogue: 0,0:00:00.00,${durStr},Head,,0,0,0,,{\\fad(160,120)}${h}
${metricLine}
Dialogue: 0,0:00:00.35,${durStr},Sub,,0,0,0,,{\\fad(220,120)}${s}
`;
}

export function listProceduralMotionCards(): MotionCardGalleryItem[] {
  const rows = db
    .select()
    .from(clipMediaAssets)
    .where(eq(clipMediaAssets.license, "owned-studio-procedural-0usd"))
    .orderBy(desc(clipMediaAssets.createdAt))
    .limit(40)
    .all();

  return rows.map((row) => {
    const meta = (row.metadataJson || {}) as Record<string, unknown>;
    return {
      assetId: row.id,
      clipId: row.clipId ?? null,
      template: (meta.template as MotionCardTemplateId) || "payout_receipt",
      headline: String(meta.headline || row.title),
      metricValue: String(meta.metricValue || "+$0"),
      subtitle: String(meta.subtitle || "Procedural $0 Prop"),
      accentColor: String(meta.accentColor || "#10B981"),
      durationSec: Number(meta.durationSec || 4),
      width: Number(meta.width || 1080),
      height: Number(meta.height || 1920),
      streamUrl: `/api/studio/media/${row.id}/stream`,
      posterThumbnailUrl:
        typeof meta.posterThumbnailUrl === "string" ? meta.posterThumbnailUrl : null,
      createdAt: row.createdAt,
    };
  });
}

export async function synthesizeMotionCard(
  input: {
    template: MotionCardTemplateId;
    headline: string;
    metricValue: string;
    subtitle: string;
    accentColor?: string;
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
  const accentColor = input.accentColor || theme.accentHex;
  const assPrimary = input.accentColor ? hexToAssColor(input.accentColor) : theme.assPrimary;

  const motionDir = path.join(resolveDataDir(), "motion-cards");
  const thumbsDir = path.join(motionDir, "thumbs");
  fs.mkdirSync(thumbsDir, { recursive: true });

  const baseId = `mcard_${input.template}_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`;
  const outputPath = path.join(motionDir, `${baseId}.mp4`);
  const thumbFileName = `${baseId}.png`;
  const thumbPath = path.join(thumbsDir, thumbFileName);
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "clipstudio-mcard-"));

  try {
    const assText = buildAnimatedAss(
      input.template,
      input.headline,
      input.metricValue,
      input.subtitle,
      durationSec,
      assPrimary
    );
    fs.writeFileSync(path.join(workDir, "card.ass"), assText, "utf8");

    const assPart = probe.hasLibass ? ",ass=card.ass" : "";
    const boxChain = theme.boxFilter.replaceAll("{{ACCENT}}", accentColor);
    const vf = `${boxChain}${assPart},format=yuv420p`;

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
        "sine=frequency=523.25:sample_rate=48000:duration=0.35",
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

    // Extract crisp PNG poster thumbnail for the visual gallery
    await runFfmpegCommand(
      [
        "-hide_banner",
        "-y",
        "-ss",
        "0.40",
        "-i",
        outputPath,
        "-frames:v",
        "1",
        "-vf",
        "scale=360:640",
        thumbPath,
      ],
      { timeoutMs: 20_000 }
    );

    const assetId = `ast_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const streamUrl = `/api/studio/media/${assetId}/stream`;
    const posterThumbnailUrl = `/api/ai-lab/motion-cards/thumbs/${encodeURIComponent(thumbFileName)}`;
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
          subtitle: input.subtitle,
          accentColor,
          posterFileName: thumbFileName,
          posterThumbnailUrl,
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
        accentColor,
        posterFileName: thumbFileName,
        clipId: input.clipId ?? null,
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
        input.subtitle,
        accentColor
      ),
      posterThumbnailUrl,
      accentColor,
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
