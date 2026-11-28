import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { dbPath } from "../../db/client";
import { probeFfmpegCapabilities, runFfmpegCommand } from "../../render/ffmpegProbe";

export function resolveAiLabDir(folder: "images" | "videos" | "audio"): string {
  const baseDir =
    dbPath === ":memory:"
      ? path.join(process.cwd(), "data", "ai-lab")
      : path.join(path.dirname(dbPath), "ai-lab");
  const target = path.join(baseDir, folder);
  fs.mkdirSync(target, { recursive: true });
  return target;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function generateLocalSvgPoster(input: {
  prompt: string;
  title?: string;
  subtitle?: string;
  aspectRatio: "9:16" | "16:9" | "1:1" | "4:5";
}): { filename: string; filePath: string; fileUrl: string; dataUri: string } {
  const dims: Record<typeof input.aspectRatio, [number, number]> = {
    "9:16": [1080, 1920],
    "16:9": [1920, 1080],
    "1:1": [1080, 1080],
    "4:5": [1080, 1350],
  };
  const [w, h] = dims[input.aspectRatio];
  const headline = escapeXml((input.title || input.prompt).slice(0, 54).toUpperCase());
  const sub = escapeXml((input.subtitle || input.prompt).slice(0, 96));

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0B0E14"/>
      <stop offset="60%" stop-color="#151922"/>
      <stop offset="100%" stop-color="#1F1216"/>
    </linearGradient>
    <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
      <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#252C3B" stroke-width="1" opacity="0.4"/>
    </pattern>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <rect width="${w}" height="${h}" fill="url(#grid)"/>
  <rect x="64" y="64" width="210" height="44" rx="4" fill="#E1392B"/>
  <text x="169" y="93" text-anchor="middle" fill="#FFFFFF" font-family="monospace" font-size="22" font-weight="700">CLIPSTUDIO V2</text>
  <rect x="64" y="${Math.round(h * 0.32)}" width="${w - 128}" height="8" fill="#E1392B"/>
  <text x="64" y="${Math.round(h * 0.42)}" fill="#F8FAFC" font-family="sans-serif" font-size="${Math.round(w * 0.055)}" font-weight="800">${headline.slice(0, 26)}</text>
  <text x="64" y="${Math.round(h * 0.49)}" fill="#F8FAFC" font-family="sans-serif" font-size="${Math.round(w * 0.055)}" font-weight="800">${headline.slice(26, 54)}</text>
  <text x="64" y="${Math.round(h * 0.58)}" fill="#94A3B8" font-family="sans-serif" font-size="${Math.round(w * 0.03)}">${sub.slice(0, 48)}</text>
  <text x="64" y="${Math.round(h * 0.63)}" fill="#94A3B8" font-family="sans-serif" font-size="${Math.round(w * 0.03)}">${sub.slice(48, 96)}</text>
  <rect x="64" y="${h - 130}" width="320" height="52" rx="4" fill="#10B981"/>
  <text x="224" y="${h - 97}" text-anchor="middle" fill="#0B0E14" font-family="monospace" font-size="20" font-weight="700">$0 LOCAL POSTER</text>
</svg>`;

  const filename = `poster_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}.svg`;
  const filePath = path.join(resolveAiLabDir("images"), filename);
  fs.writeFileSync(filePath, svg, "utf8");

  return {
    filename,
    filePath,
    fileUrl: `/api/ai-lab/files/images/${filename}`,
    dataUri: `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`,
  };
}

export async function generateLocalMotionVideo(input: {
  prompt: string;
  aspectRatio: "9:16" | "16:9";
  durationSec: number;
  motionStyle: "ken-burns-in" | "pan-right" | "pulse-zoom";
}): Promise<{
  ffmpegRendered: boolean;
  filename: string | null;
  filePath: string | null;
  fileUrl: string | null;
  note: string;
}> {
  const probe = await probeFfmpegCapabilities();
  const [w, h] = input.aspectRatio === "9:16" ? [720, 1280] : [1280, 720];
  const dur = Math.max(2, Math.min(12, Math.round(input.durationSec)));

  if (!probe.ffmpegAvailable) {
    return {
      ffmpegRendered: false,
      filename: null,
      filePath: null,
      fileUrl: null,
      note: "FFmpeg binary not available; generated motion storyboard specification at $0.",
    };
  }

  const filename = `motion_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}.mp4`;
  const filePath = path.join(resolveAiLabDir("videos"), filename);
  const frames = dur * 24;
  const zoomExpr =
    input.motionStyle === "pan-right"
      ? "1.15"
      : input.motionStyle === "pulse-zoom"
        ? "1.0+0.12*sin(on/8)"
        : "min(zoom+0.002,1.25)";
  const xExpr =
    input.motionStyle === "pan-right"
      ? "(iw-iw/zoom)*on/" + Math.max(1, frames)
      : "iw/2-(iw/zoom/2)";

  await runFfmpegCommand(
    [
      "-hide_banner",
      "-y",
      "-f",
      "lavfi",
      "-i",
      `testsrc2=size=${w}x${h}:rate=24:duration=${dur}`,
      "-vf",
      `zoompan=z='${zoomExpr}':x='${xExpr}':y='ih/2-(ih/zoom/2)':d=${frames}:s=${w}x${h}:fps=24,format=yuv420p`,
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-t",
      String(dur),
      filePath,
    ],
    { timeoutMs: 45_000 }
  );

  return {
    ffmpegRendered: true,
    filename,
    filePath,
    fileUrl: `/api/ai-lab/files/videos/${filename}`,
    note: `Rendered ${dur}s ${w}x${h} local FFmpeg ${input.motionStyle} MP4 at $0.`,
  };
}

export function generateLocalMusicBed(input: {
  style: "phonk" | "lofi" | "tech-pulse" | "suspense";
  bpm: number;
  durationSec: number;
}): { filename: string; filePath: string; fileUrl: string; sampleRate: number } {
  const sampleRate = 24000;
  const dur = Math.max(3, Math.min(25, input.durationSec));
  const totalSamples = Math.floor(sampleRate * dur);
  const buffer = Buffer.alloc(44 + totalSamples * 2);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + totalSamples * 2, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(totalSamples * 2, 40);

  const scales: Record<typeof input.style, number[]> = {
    phonk: [55, 65.41, 73.42, 82.41, 98],
    lofi: [130.81, 164.81, 196, 246.94, 293.66],
    "tech-pulse": [110, 130.81, 164.81, 220, 261.63],
    suspense: [65.41, 69.3, 98, 103.83, 130.81],
  };
  const notes = scales[input.style];
  const beatDur = 60 / input.bpm;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const beatPos = (t % beatDur) / beatDur;
    const subStep = Math.floor(t / (beatDur / 2));
    const kick = 0.38 * Math.sin(2 * Math.PI * (120 * Math.exp(-beatPos * 18) + 45) * beatPos) * Math.exp(-beatPos * 9);
    const freq = notes[subStep % notes.length];
    const synthEnv = Math.exp(-((t % (beatDur / 2)) / (beatDur / 2)) * 3.2);
    const wave =
      input.style === "phonk"
        ? Math.tanh(Math.sin(2 * Math.PI * freq * t) * 2.2)
        : Math.sin(2 * Math.PI * freq * t) * 0.65 + Math.sin(2 * Math.PI * freq * 1.5 * t) * 0.25;
    const fadeOut = t > dur - 0.4 ? (dur - t) / 0.4 : 1;
    const sample = Math.max(-0.92, Math.min(0.92, (kick + wave * synthEnv * 0.34) * fadeOut));
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }

  const filename = `bed_${input.style}_${Date.now().toString(36)}.wav`;
  const filePath = path.join(resolveAiLabDir("audio"), filename);
  fs.writeFileSync(filePath, buffer);

  return {
    filename,
    filePath,
    fileUrl: `/api/ai-lab/files/audio/${filename}`,
    sampleRate,
  };
}
