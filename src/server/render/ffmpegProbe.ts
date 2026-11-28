import { execFile } from "node:child_process";
import fs from "node:fs";
import { promisify } from "node:util";
import type { RenderProbeInfo } from "../../shared/types";

const execFileAsync = promisify(execFile);

const ENCODER_PRIORITY = ["h264_nvenc", "h264_amf", "h264_qsv", "libx264"] as const;

let cachedProbe: RenderProbeInfo | null = null;

export interface FfprobeMediaSummary {
  fileExists: boolean;
  fileSizeBytes: number;
  width: number;
  height: number;
  aspectRatio: string;
  hasVideo: boolean;
  hasAudio: boolean;
  videoCodec: string | null;
  audioCodec: string | null;
  videoDurationSec: number;
  audioDurationSec: number;
  formatDurationSec: number;
}

export async function runFfmpegCommand(
  args: string[],
  options?: { cwd?: string; timeoutMs?: number }
): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync("ffmpeg", args, {
    cwd: options?.cwd,
    timeout: options?.timeoutMs ?? 180_000,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
  });
}

export async function runFfprobeCommand(
  args: string[],
  options?: { cwd?: string; timeoutMs?: number }
): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync("ffprobe", args, {
    cwd: options?.cwd,
    timeout: options?.timeoutMs ?? 30_000,
    maxBuffer: 8 * 1024 * 1024,
    windowsHide: true,
  });
}

async function testEncoderWorks(encoder: string): Promise<{ ok: boolean; note: string }> {
  try {
    await runFfmpegCommand(
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=c=black:s=320x240:d=0.1",
        "-frames:v",
        "1",
        "-c:v",
        encoder,
        "-f",
        "null",
        "-",
      ],
      { timeoutMs: 8_000 }
    );
    return { ok: true, note: `${encoder}: runtime check passed` };
  } catch (err) {
    const raw =
      err && typeof err === "object" && "stderr" in err
        ? String((err as { stderr?: unknown }).stderr || "")
        : err instanceof Error
          ? err.message
          : String(err);
    const firstLine = raw.split(/\r?\n/).find((l) => l.trim().length > 0) || "unavailable";
    return { ok: false, note: `${encoder}: ${firstLine.slice(0, 120)}` };
  }
}

export async function probeFfmpegCapabilities(forceRefresh = false): Promise<RenderProbeInfo> {
  if (cachedProbe && !forceRefresh) return cachedProbe;

  const probeNotes: string[] = [];
  let ffmpegAvailable = false;
  let ffprobeAvailable = false;
  let compiledEncoders: string[] = [];
  let hasWhisperFilter = false;
  let hasLibass = false;
  let verifiedEncoder = "libx264";

  try {
    const encRes = await runFfmpegCommand(["-hide_banner", "-encoders"], { timeoutMs: 8_000 });
    ffmpegAvailable = true;
    const encText = `${encRes.stdout}\n${encRes.stderr}`;
    compiledEncoders = ENCODER_PRIORITY.filter((enc) => new RegExp(`\\b${enc}\\b`).test(encText));
    probeNotes.push(`Compiled H.264 encoders: ${compiledEncoders.join(", ") || "none"}`);
  } catch (err) {
    probeNotes.push(`FFmpeg probe failed: ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    await runFfprobeCommand(["-version"], { timeoutMs: 6_000 });
    ffprobeAvailable = true;
  } catch (err) {
    probeNotes.push(`FFprobe unavailable: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (ffmpegAvailable) {
    try {
      const fltRes = await runFfmpegCommand(["-hide_banner", "-filters"], { timeoutMs: 8_000 });
      const fltText = `${fltRes.stdout}\n${fltRes.stderr}`;
      hasWhisperFilter = /\bwhisper\b/.test(fltText);
      hasLibass = /\bass\b/.test(fltText) || /\bsubtitles\b/.test(fltText);
      probeNotes.push(`Filters: libass=${hasLibass}, whisper=${hasWhisperFilter}`);
    } catch {
      probeNotes.push("Filter list probe returned partial status");
    }

    for (const candidate of ENCODER_PRIORITY) {
      if (!compiledEncoders.includes(candidate)) continue;
      const check = await testEncoderWorks(candidate);
      probeNotes.push(check.note);
      if (check.ok) {
        verifiedEncoder = candidate;
        break;
      }
    }
  }

  cachedProbe = {
    ffmpegAvailable,
    ffprobeAvailable,
    compiledEncoders,
    verifiedEncoder,
    isHardwareAccelerated: verifiedEncoder !== "libx264",
    hasWhisperFilter,
    hasLibass,
    probeNotes,
  };
  return cachedProbe;
}

export async function probeMediaFile(filePath: string): Promise<FfprobeMediaSummary> {
  const exists = fs.existsSync(filePath);
  const fileSizeBytes = exists ? fs.statSync(filePath).size : 0;
  if (!exists || fileSizeBytes <= 0) {
    return {
      fileExists: exists,
      fileSizeBytes,
      width: 0,
      height: 0,
      aspectRatio: "0:0",
      hasVideo: false,
      hasAudio: false,
      videoCodec: null,
      audioCodec: null,
      videoDurationSec: 0,
      audioDurationSec: 0,
      formatDurationSec: 0,
    };
  }

  const { stdout } = await runFfprobeCommand([
    "-v",
    "quiet",
    "-print_format",
    "json",
    "-show_format",
    "-show_streams",
    filePath,
  ]);

  const parsed = JSON.parse(stdout || "{}") as {
    format?: { duration?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      duration?: string;
    }>;
  };

  const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
  const vStream = streams.find((s) => s.codec_type === "video");
  const aStream = streams.find((s) => s.codec_type === "audio");
  const width = Number(vStream?.width || 0);
  const height = Number(vStream?.height || 0);
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = width > 0 && height > 0 ? gcd(width, height) : 1;
  const aspectRatio = width > 0 && height > 0 ? `${width / divisor}:${height / divisor}` : "0:0";
  const formatDurationSec = Number(parsed.format?.duration || 0) || 0;

  return {
    fileExists: true,
    fileSizeBytes,
    width,
    height,
    aspectRatio,
    hasVideo: Boolean(vStream),
    hasAudio: Boolean(aStream),
    videoCodec: vStream?.codec_name ?? null,
    audioCodec: aStream?.codec_name ?? null,
    videoDurationSec: Number(vStream?.duration || formatDurationSec || 0),
    audioDurationSec: Number(aStream?.duration || formatDurationSec || 0),
    formatDurationSec,
  };
}

export async function measureAudioLoudness(filePath: string): Promise<{
  measuredLufs: number | null;
  truePeakDbtp: number | null;
}> {
  if (!fs.existsSync(filePath)) {
    return { measuredLufs: null, truePeakDbtp: null };
  }
  try {
    const res = await runFfmpegCommand(
      ["-hide_banner", "-i", filePath, "-af", "ebur128=peak=true", "-f", "null", "-"],
      { timeoutMs: 30_000 }
    );
    const log = `${res.stdout}\n${res.stderr}`;
    const integratedMatches = [...log.matchAll(/I:\s*(-?\d+(?:\.\d+)?)\s*LUFS/g)];
    const peakMatches = [...log.matchAll(/Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS/g)];
    const lastI = integratedMatches[integratedMatches.length - 1]?.[1];
    const lastPeak = peakMatches[peakMatches.length - 1]?.[1];
    return {
      measuredLufs: lastI !== undefined ? Number(lastI) : null,
      truePeakDbtp: lastPeak !== undefined ? Number(lastPeak) : null,
    };
  } catch {
    return { measuredLufs: null, truePeakDbtp: null };
  }
}
