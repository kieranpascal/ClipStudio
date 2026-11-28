import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import JSZip from "jszip";
import type {
  CarouselExportResult,
  CarouselPreset,
  CarouselSlide,
} from "../../shared/types";
import { db, resolveDataDir } from "../db/client";
import { clipMediaAssets, clips } from "../db/schema";
import { writeAuditLog } from "../modules/auth/audit";
import { probeFfmpegCapabilities, runFfmpegCommand } from "./ffmpegProbe";

const PRESET_THEMES: Record<
  CarouselPreset,
  { bgHex: string; assBg: string; accentHex: string; badge: string }
> = {
  tweet: { bgHex: "#0E1117", assBg: "c=#0E1117", accentHex: "#38BDF8", badge: "THREAD" },
  imessage: { bgHex: "#0B1120", assBg: "c=#0B1120", accentHex: "#10B981", badge: "DIRECT" },
  notebook: { bgHex: "#18140F", assBg: "c=#18140F", accentHex: "#F59E0B", badge: "NOTES" },
  data_card: { bgHex: "#151922", assBg: "c=#151922", accentHex: "#E1392B", badge: "METRICS" },
  checklist: { bgHex: "#0B0E14", assBg: "c=#0B0E14", accentHex: "#10B981", badge: "CHECKLIST" },
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length > maxChars && current) {
      lines.push(current);
      current = w;
    } else {
      current = (current + " " + w).trim();
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 8);
}

export function renderSlideSvg(
  slide: CarouselSlide,
  totalSlides: number,
  preset: CarouselPreset
): string {
  const theme = PRESET_THEMES[preset] || PRESET_THEMES.data_card;
  const accent = slide.accentColor || theme.accentHex;
  const headlineLines = wrapLines(slide.headline, 26);
  const bodyLines = wrapLines(slide.body, 40);

  const headSvg = headlineLines
    .map(
      (line, idx) =>
        `<text x="84" y="${300 + idx * 72}" fill="#F8FAFC" font-family="Arial, sans-serif" font-size="56" font-weight="700">${escapeXml(line)}</text>`
    )
    .join("\n  ");

  const bodyStartY = 330 + headlineLines.length * 72 + 40;
  const bodySvg = bodyLines
    .map(
      (line, idx) =>
        `<text x="84" y="${bodyStartY + idx * 48}" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="34">${escapeXml(line)}</text>`
    )
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
  <rect width="1080" height="1350" fill="${theme.bgHex}"/>
  <rect x="48" y="48" width="984" height="1254" rx="14" fill="#151922" stroke="#252C3B" stroke-width="3"/>
  <rect x="84" y="102" width="180" height="44" rx="6" fill="${accent}"/>
  <text x="174" y="132" text-anchor="middle" fill="#FFFFFF" font-family="monospace" font-size="22" font-weight="700">${escapeXml(slide.isCtaSlide ? "SAVE / CTA" : theme.badge)}</text>
  <text x="996" y="132" text-anchor="end" fill="#94A3B8" font-family="monospace" font-size="24">${slide.index} / ${totalSlides}</text>
  ${slide.eyebrow ? `<text x="84" y="218" fill="${accent}" font-family="monospace" font-size="26" font-weight="700">${escapeXml(slide.eyebrow)}</text>` : ""}
  ${headSvg}
  ${bodySvg}
  <line x1="84" y1="1180" x2="996" y2="1180" stroke="#252C3B" stroke-width="2"/>
  <text x="84" y="1236" fill="#94A3B8" font-family="monospace" font-size="24">${escapeXml(slide.footerNote || "ClipStudio V2 · 4:5 Carousel")}</text>
</svg>`;
}

function buildSlideAss(slide: CarouselSlide, total: number): string {
  const cleanHead = slide.headline.replace(/[{}]/g, "").slice(0, 120);
  const cleanBody = slide.body.replace(/[{}]/g, "").slice(0, 220);
  return `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1350

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Head,Arial,58,&H00FFFFFF,&H002B39E1,&H00000000,&H90000000,1,0,0,0,100,100,0,0,1,3,1,7,84,84,260,1
Style: Body,Arial,36,&H00E2E8F0,&H002B39E1,&H00000000,&H90000000,0,0,0,0,100,100,0,0,1,2,1,7,84,84,520,1
Style: Foot,Arial,26,&H0094A3B8,&H00000000,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,1,0,1,84,84,96,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:00.00,0:00:05.00,Head,,0,0,0,,${cleanHead}
Dialogue: 0,0:00:00.00,0:00:05.00,Body,,0,0,0,,${cleanBody}
Dialogue: 0,0:00:00.00,0:00:05.00,Foot,,0,0,0,,Slide ${slide.index}/${total} ${slide.footerNote || ""}
`;
}

export async function exportCarouselAssets(input: {
  clipId: string;
  preset?: CarouselPreset;
  exportSlideshowMp4?: boolean;
  secondsPerSlide?: number;
}): Promise<CarouselExportResult> {
  const clip = db.select().from(clips).where(eq(clips.id, input.clipId)).get();
  if (!clip) {
    throw new Error(`Carousel clip "${input.clipId}" not found.`);
  }

  const slides = Array.isArray(clip.carouselSlidesJson)
    ? (clip.carouselSlidesJson as CarouselSlide[])
    : [];
  if (slides.length === 0) {
    throw new Error("Carousel has no slides to export.");
  }

  const preset = input.preset || "data_card";
  const theme = PRESET_THEMES[preset] || PRESET_THEMES.data_card;
  const probe = await probeFfmpegCapabilities();

  const exportDir = path.join(resolveDataDir(), "carousels");
  fs.mkdirSync(exportDir, { recursive: true });
  const zipFileName = `carousel_${clip.id}_${Date.now().toString(36)}.zip`;
  const zipPath = path.join(exportDir, zipFileName);

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "clipstudio-carousel-"));
  const zip = new JSZip();
  const pngPaths: string[] = [];

  try {
    for (let i = 0; i < slides.length; i++) {
      const slide = { ...slides[i], index: i + 1 };
      const svg = renderSlideSvg(slide, slides.length, preset);
      zip.file(`slide_${String(i + 1).padStart(2, "0")}.svg`, svg);

      if (probe.ffmpegAvailable && probe.hasLibass) {
        const assName = `slide_${i + 1}.ass`;
        const pngName = `slide_${String(i + 1).padStart(2, "0")}.png`;
        const pngFull = path.join(workDir, pngName);
        fs.writeFileSync(path.join(workDir, assName), buildSlideAss(slide, slides.length), "utf8");
        await runFfmpegCommand(
          [
            "-y",
            "-f",
            "lavfi",
            "-i",
            `color=${theme.assBg}:s=1080x1350:d=0.1`,
            "-vf",
            `ass=${assName}`,
            "-frames:v",
            "1",
            pngName,
          ],
          { cwd: workDir, timeoutMs: 15_000 }
        );
        if (fs.existsSync(pngFull)) {
          zip.file(pngName, fs.readFileSync(pngFull));
          pngPaths.push(pngFull);
        }
      }
    }

    zip.file(
      "manifest.json",
      JSON.stringify(
        {
          clipId: clip.id,
          title: clip.title,
          preset,
          dimensions: "1080x1350",
          aspectRatio: "4:5",
          slideCount: slides.length,
          slides,
        },
        null,
        2
      )
    );

    const zipBuffer = await zip.generateAsync({ type: "nodebuffer" });
    fs.writeFileSync(zipPath, zipBuffer);

    const zipAssetId = `ast_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const now = new Date().toISOString();
    db.insert(clipMediaAssets)
      .values({
        id: zipAssetId,
        clipId: clip.id,
        assetRole: "carousel_zip",
        title: `4:5 Carousel Pack (${slides.length} slides · ${preset})`,
        filePath: zipPath,
        sourceUrl: `/api/studio/assets/${zipAssetId}/file`,
        license: "owned-studio",
        niche: clip.niche,
        metadataJson: {
          preset,
          width: 1080,
          height: 1350,
          slideCount: slides.length,
          pngCount: pngPaths.length,
          fileSizeBytes: zipBuffer.byteLength,
        },
        createdAt: now,
      })
      .run();

    let slideshowAssetId: string | null = null;
    let slideshowFilePath: string | null = null;

    if (input.exportSlideshowMp4 && probe.ffmpegAvailable && pngPaths.length > 0) {
      const secPerSlide = Math.max(1.5, Math.min(8, input.secondsPerSlide ?? 2.5));
      const concatTxt = pngPaths
        .map((p) => `file '${path.basename(p)}'\nduration ${secPerSlide}`)
        .join("\n")
        .concat(`\nfile '${path.basename(pngPaths[pngPaths.length - 1])}'`);
      fs.writeFileSync(path.join(workDir, "slides.txt"), concatTxt, "utf8");

      const mp4Name = `carousel_slideshow_${clip.id}_${Date.now().toString(36)}.mp4`;
      const mp4Full = path.join(exportDir, mp4Name);
      const totalDur = Number((pngPaths.length * secPerSlide).toFixed(2));

      await runFfmpegCommand(
        [
          "-y",
          "-f",
          "concat",
          "-safe",
          "0",
          "-i",
          "slides.txt",
          "-f",
          "lavfi",
          "-i",
          `sine=frequency=196:sample_rate=48000:duration=${totalDur}`,
          "-vf",
          "scale=1080:1350,fps=30,format=yuv420p",
          "-af",
          "volume=-16dB",
          "-c:v",
          probe.verifiedEncoder,
          "-c:a",
          "aac",
          "-b:a",
          "160k",
          "-shortest",
          mp4Full,
        ],
        { cwd: workDir, timeoutMs: 60_000 }
      );

      if (fs.existsSync(mp4Full)) {
        slideshowAssetId = `ast_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
        slideshowFilePath = mp4Full;
        db.insert(clipMediaAssets)
          .values({
            id: slideshowAssetId,
            clipId: clip.id,
            assetRole: "rendered_mp4",
            title: `4:5 Carousel Slideshow MP4 (${slides.length} slides)`,
            filePath: mp4Full,
            sourceUrl: `/api/studio/assets/${slideshowAssetId}/file`,
            license: "owned-studio",
            niche: clip.niche,
            metadataJson: {
              width: 1080,
              height: 1350,
              aspectRatio: "4:5",
              durationSec: totalDur,
              hasAudio: true,
              encoderUsed: probe.verifiedEncoder,
            },
            createdAt: now,
          })
          .run();
      }
    }

    writeAuditLog({
      actor: "user",
      action: "carousel_exported",
      entityType: "clip_media_asset",
      entityId: zipAssetId,
      status: "executed",
      details: {
        clipId: clip.id,
        slideCount: slides.length,
        pngCount: pngPaths.length,
        slideshowAssetId,
      },
    });

    return {
      clipId: clip.id,
      zipAssetId,
      zipFilePath: zipPath,
      slideshowAssetId,
      slideshowFilePath,
      slideCount: slides.length,
      width: 1080,
      height: 1350,
    };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}
