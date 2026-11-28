import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import type { CaptionSegment, WhisperTranscribeResponse } from "../../shared/types";
import { db, resolveDataDir } from "../db/client";
import { clips, workspaceConfig } from "../db/schema";
import { hasTraversalPayload, resolveInsideBoundary } from "../middleware/pathSafety";
import { probeFfmpegCapabilities, runFfmpegCommand } from "./ffmpegProbe";

function resolveWhisperModelPath(): string | null {
  const envPath = process.env.WHISPER_MODEL_PATH?.trim();
  if (envPath && fs.existsSync(envPath)) return envPath;

  const rows = db.select().from(workspaceConfig).all();
  for (const row of rows) {
    if (row.key !== "pipeline" && row.key !== "compute_routing") continue;
    const raw = (row.valueJson || {}) as Record<string, unknown>;
    const candidate =
      typeof raw.whisperModelPath === "string" ? raw.whisperModelPath.trim() : "";
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function buildFallbackSegments(clipTitle: string, transcript: string | null, durationSec: number): CaptionSegment[] {
  const source = (transcript || clipTitle || "Broadcast Studio transcript cue").trim();
  const sentences = source
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 6);

  const count = Math.max(1, sentences.length);
  const step = Math.max(1.8, Math.min(5, durationSec / count));
  return sentences.map((text, idx) => ({
    id: `cap_wh_${idx + 1}`,
    startSec: Number((idx * step).toFixed(2)),
    endSec: Number(Math.min(durationSec, (idx + 1) * step).toFixed(2)),
    text: text.slice(0, 120),
  }));
}

export async function transcribeWithLocalWhisper(input: {
  clipId: string;
  mediaPath?: string | null;
}): Promise<WhisperTranscribeResponse> {
  const clip = db.select().from(clips).where(eq(clips.id, input.clipId)).get();
  if (!clip) {
    throw new Error(`Clip "${input.clipId}" not found.`);
  }

  const probe = await probeFfmpegCapabilities();
  const modelPath = resolveWhisperModelPath();
  let mediaPath: string | null = null;
  if (input.mediaPath && input.mediaPath.trim()) {
    if (hasTraversalPayload(input.mediaPath)) {
      throw new Error("INVALID_MEDIA_PATH");
    }
    const bounded = resolveInsideBoundary(resolveDataDir(), input.mediaPath.trim());
    if (!bounded) {
      throw new Error("INVALID_MEDIA_PATH");
    }
    mediaPath = fs.existsSync(bounded) ? bounded : null;
  }

  if (probe.ffmpegAvailable && probe.hasWhisperFilter && modelPath && mediaPath) {
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "clipstudio-whisper-"));
    const jsonOut = path.join(workDir, "transcript.json");
    try {
      await runFfmpegCommand(
        [
          "-hide_banner",
          "-y",
          "-i",
          mediaPath,
          "-vn",
          "-af",
          `whisper=model=${path.basename(modelPath)}:format=json:destination=${path.basename(jsonOut)}`,
          "-f",
          "null",
          "-",
        ],
        { cwd: workDir, timeoutMs: 120_000 }
      );

      if (fs.existsSync(jsonOut)) {
        const raw = JSON.parse(fs.readFileSync(jsonOut, "utf8")) as {
          text?: string;
          segments?: Array<{ start?: number; end?: number; text?: string }>;
        };
        const segments: CaptionSegment[] = (raw.segments || [])
          .filter((s) => typeof s.text === "string" && s.text.trim())
          .map((s, idx) => ({
            id: `cap_w_${idx + 1}`,
            startSec: Number((s.start || 0).toFixed(2)),
            endSec: Number((s.end || (s.start || 0) + 2).toFixed(2)),
            text: String(s.text).trim(),
          }));
        const fullText = raw.text?.trim() || segments.map((s) => s.text).join(" ");
        return {
          mode: "ffmpeg_whisper",
          whisperModelConfigured: true,
          whisperModelPath: modelPath,
          text: fullText,
          segments,
          note: "Transcribed locally with FFmpeg 9.0.1 built-in whisper filter.",
        };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const segments = buildFallbackSegments(clip.title, clip.transcript, clip.durationSec);
      return {
        mode: "fallback",
        whisperModelConfigured: true,
        whisperModelPath: modelPath,
        text: segments.map((s) => s.text).join(" "),
        segments,
        note: `Whisper execution fell back to structured clip transcript (${msg.slice(0, 120)}).`,
      };
    } finally {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  }

  const existingCaptions = Array.isArray(clip.captionsJson)
    ? (clip.captionsJson as CaptionSegment[])
    : [];
  const segments =
    existingCaptions.length > 0
      ? existingCaptions
      : buildFallbackSegments(clip.title, clip.transcript, clip.durationSec);

  return {
    mode: "fallback",
    whisperModelConfigured: Boolean(modelPath),
    whisperModelPath: modelPath,
    text: clip.transcript || segments.map((s) => s.text).join(" "),
    segments,
    note: modelPath
      ? "Local Whisper model detected; supply a local media file path to run live FFmpeg whisper transcription."
      : "FFmpeg whisper filter is compiled in; configure whisperModelPath in workspace_config (or WHISPER_MODEL_PATH) when local weights are installed. Returning structured transcript metadata cleanly.",
  };
}
