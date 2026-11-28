import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { desc, eq } from "drizzle-orm";
import type {
  CaptionSegment,
  PostRenderVerification,
  RenderProbeInfo,
  StudioLayout,
} from "../../shared/types";
import { db, resolveDataDir } from "../db/client";
import { clipMediaAssets, clips } from "../db/schema";
import { jobQueue } from "../jobs/queue";
import { writeAuditLog } from "../modules/auth/audit";
import { masterVoiceoverWav } from "./audioDsp";
import { exportCarouselAssets } from "./carouselRenderer";
import {
  measureAudioLoudness,
  probeFfmpegCapabilities,
  probeMediaFile,
  runFfmpegCommand,
} from "./ffmpegProbe";
import { buildAssSubtitleFile, evaluateSubtitleCollision } from "./subtitleGuard";
import { getRenderProfile } from "./renderProfiles";
import { buildUniquenessMutation } from "./uniquenessMutator";
import {
  type RenderEngine,
  type VideoRenderOutput,
  type VideoRenderRequest,
  getRenderEngine,
  registerRenderEngine,
} from "./types";

function buildEncoderArgs(encoder: string, isProxy = false): string[] {
  if (encoder === "h264_nvenc") {
    return ["-c:v", "h264_nvenc", "-preset", isProxy ? "p1" : "p4", "-cq", isProxy ? "28" : "21", "-pix_fmt", "yuv420p"];
  }
  if (encoder === "h264_amf") {
    return ["-c:v", "h264_amf", "-quality", isProxy ? "speed" : "balanced", "-pix_fmt", "yuv420p"];
  }
  if (encoder === "h264_qsv") {
    return ["-c:v", "h264_qsv", "-preset", "veryfast", "-pix_fmt", "yuv420p"];
  }
  return ["-c:v", "libx264", "-preset", isProxy ? "ultrafast" : "veryfast", "-crf", isProxy ? "28" : "21", "-pix_fmt", "yuv420p"];
}

export class FFmpegRenderEngine implements RenderEngine {
  readonly id = "ffmpeg-local";
  readonly label = "FFmpeg 9.0.1 Local Render Core";
  readonly supportsHardwareAccel = true;

  async probe(): Promise<RenderProbeInfo> {
    return probeFfmpegCapabilities();
  }

  async renderVideo(req: VideoRenderRequest): Promise<VideoRenderOutput> {
    const probe = await this.probe();
    if (!probe.ffmpegAvailable || !probe.ffprobeAvailable) {
      throw new Error("FFmpeg/FFprobe binaries are not available on PATH.");
    }

    const clipRow = db.select().from(clips).where(eq(clips.id, req.clipId)).get();
    const collisionReport = evaluateSubtitleCollision({
      sourcePlatform: clipRow?.sourcePlatform,
      sourceUrl: clipRow?.sourceUrl,
      layout: req.layout,
      captions: req.captions,
      autoShiftCollisionMargin: req.autoShiftCollisionMargin,
    });

    const rendersDir = path.join(resolveDataDir(), "renders");
    fs.mkdirSync(rendersDir, { recursive: true });
    const outputFileName = `render_${req.clipId}_${req.aspectRatio.replace(":", "x")}_${Date.now().toString(36)}.mp4`;
    const outputPath = path.join(rendersDir, outputFileName);

    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "clipstudio-render-"));
    try {
      const assContent = buildAssSubtitleFile({
        width: req.width,
        height: req.height,
        durationSec: req.durationSec,
        captions: req.captions,
        layout: req.layout,
        collisionReport,
        includeDisclosureOverlay: req.includeDisclosureOverlay,
        disclosureText: req.disclosureText,
      });
      fs.writeFileSync(path.join(workDir, "captions.ass"), assContent, "utf8");

      const hasSourceVideo = Boolean(req.sourceVideoPath && fs.existsSync(req.sourceVideoPath));
      const hasVoiceover = Boolean(req.voiceoverWavPath && fs.existsSync(req.voiceoverWavPath));

      const inputArgs: string[] = hasSourceVideo
        ? ["-y", "-i", req.sourceVideoPath!]
        : [
            "-y",
            "-f",
            "lavfi",
            "-i",
            `smptehdbars=size=${req.width}x${req.height}:rate=${req.fps}:duration=${req.durationSec}`,
            "-f",
            "lavfi",
            "-i",
            `sine=frequency=220:sample_rate=48000:duration=${req.durationSec}`,
          ];

      if (hasVoiceover) {
        inputArgs.push("-i", req.voiceoverWavPath!);
      }

      const uniquenessPlan = req.platformUniquenessProfile
        ? buildUniquenessMutation(req.platformUniquenessProfile, req.width, req.height, req.fps)
        : null;
      const scaleFilter = uniquenessPlan
        ? uniquenessPlan.videoFilterChain
        : `scale=${req.width}:${req.height}:force_original_aspect_ratio=increase,` +
          `crop=${req.width}:${req.height},setsar=1`;
      const subtitlePart = probe.hasLibass ? ",ass=captions.ass" : "";
      const videoFilter = `[0:v]${scaleFilter}${subtitlePart}[vout]`;

      const targetLufs = Number(req.layout.targetLufs ?? -14);
      const truePeak = Number(req.layout.truePeakDb ?? -1.0);
      const duckDb = Number(req.duckOriginalDb ?? -12);

      let audioFilter = "";
      if (hasSourceVideo && hasVoiceover) {
        audioFilter =
          `[0:a]volume=${duckDb}dB[bed];` +
          `[1:a]aresample=48000[vo];` +
          `[bed][vo]amix=inputs=2:duration=first:dropout_transition=2,` +
          `loudnorm=I=${targetLufs}:TP=${truePeak.toFixed(1)}:LRA=11[aout]`;
      } else if (!hasSourceVideo && hasVoiceover) {
        audioFilter =
          `[1:a]volume=${duckDb}dB[bed];` +
          `[2:a]aresample=48000[vo];` +
          `[bed][vo]amix=inputs=2:duration=first:dropout_transition=2,` +
          `loudnorm=I=${targetLufs}:TP=${truePeak.toFixed(1)}:LRA=11[aout]`;
      } else if (hasSourceVideo) {
        audioFilter = `[0:a]aresample=48000,loudnorm=I=${targetLufs}:TP=${truePeak.toFixed(1)}:LRA=11[aout]`;
      } else {
        audioFilter = `[1:a]volume=-14dB,aresample=48000,loudnorm=I=${targetLufs}:TP=${truePeak.toFixed(1)}:LRA=11[aout]`;
      }

      const commonTailArgs = [
        "-filter_complex",
        `${videoFilter};${audioFilter}`,
        "-map",
        "[vout]",
        "-map",
        "[aout]",
        "-t",
        req.durationSec.toFixed(2),
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-movflags",
        "+faststart",
        ...(uniquenessPlan ? uniquenessPlan.extraOutputArgs : []),
        outputPath,
      ];

      let encoderUsed = probe.verifiedEncoder;
      try {
        await runFfmpegCommand(
          [...inputArgs, ...buildEncoderArgs(encoderUsed, req.isProxy), ...commonTailArgs],
          { cwd: workDir, timeoutMs: 180_000 }
        );
      } catch (err) {
        if (encoderUsed !== "libx264") {
          encoderUsed = "libx264";
          await runFfmpegCommand(
            [...inputArgs, ...buildEncoderArgs("libx264", req.isProxy), ...commonTailArgs],
            { cwd: workDir, timeoutMs: 180_000 }
          );
        } else {
          throw err;
        }
      }

      const mediaInfo = await probeMediaFile(outputPath);
      const loudness = await measureAudioLoudness(outputPath);
      const avSyncDriftMs = Math.round(
        Math.abs(mediaInfo.videoDurationSec - mediaInfo.audioDurationSec) * 1000
      );
      const matchesRequestedDimensions =
        mediaInfo.width === req.width && mediaInfo.height === req.height;

      const verification: PostRenderVerification = {
        fileExists: mediaInfo.fileExists,
        fileSizeBytes: mediaInfo.fileSizeBytes,
        width: mediaInfo.width,
        height: mediaInfo.height,
        aspectRatio: mediaInfo.aspectRatio,
        matchesRequestedDimensions,
        hasVideo: mediaInfo.hasVideo,
        hasAudio: mediaInfo.hasAudio,
        videoDurationSec: Number(mediaInfo.videoDurationSec.toFixed(2)),
        audioDurationSec: Number(mediaInfo.audioDurationSec.toFixed(2)),
        avSyncDriftMs,
        measuredLufs: loudness.measuredLufs,
        truePeakDbtp: loudness.truePeakDbtp,
        encoderUsed,
        verifiedAt: new Date().toISOString(),
      };

      if (
        !verification.fileExists ||
        verification.fileSizeBytes <= 0 ||
        !verification.hasVideo ||
        !verification.hasAudio ||
        !verification.matchesRequestedDimensions ||
        verification.videoDurationSec <= 0
      ) {
        throw new Error(
          `Post-render FFprobe verification failed: ${JSON.stringify(verification)}`
        );
      }

      const assetId = `ast_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
      const now = new Date().toISOString();
      db.insert(clipMediaAssets)
        .values({
          id: assetId,
          clipId: req.clipId,
          assetRole: "rendered_mp4",
          title: `Rendered ${req.aspectRatio} MP4 (${encoderUsed})`,
          filePath: outputPath,
          sourceUrl: `/api/studio/assets/${assetId}/file`,
          license: "owned-studio",
          niche: clipRow?.niche ?? null,
          metadataJson: {
            ...verification,
            collisionReport,
            engineId: this.id,
          },
          createdAt: now,
        })
        .run();

      writeAuditLog({
        actor: "user",
        action: "ffmpeg_video_rendered",
        entityType: "clip_media_asset",
        entityId: assetId,
        status: "executed",
        details: {
          clipId: req.clipId,
          width: verification.width,
          height: verification.height,
          hasAudio: verification.hasAudio,
          durationSec: verification.videoDurationSec,
          encoderUsed,
          fileSizeBytes: verification.fileSizeBytes,
        },
      });

      return {
        engineId: this.id,
        assetId,
        filePath: outputPath,
        outputFileName,
        encoderUsed,
        collisionReport,
        verification,
      };
    } finally {
      fs.rmSync(workDir, { recursive: true, force: true });
    }
  }
}

const ffmpegEngine = new FFmpegRenderEngine();
registerRenderEngine(ffmpegEngine, true);

async function executeVideoRenderJob(
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const clipId = String(payload.clipId || "");
  if (!clipId) {
    throw new Error("video_render job requires payload.clipId");
  }
  const clip = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!clip) {
    throw new Error(`Clip "${clipId}" not found for render.`);
  }

  const fallbackAspect = payload.aspectRatio === "16:9" ? "16:9" : "9:16";
  const profile = getRenderProfile(
    typeof payload.renderProfileId === "string" ? payload.renderProfileId : null,
    fallbackAspect
  );
  const aspectRatio = profile.aspectRatio;
  const width = profile.width;
  const height = profile.height;
  const durationSec = Math.max(
    3,
    Math.min(1800, Number(payload.durationSec || clip.durationSec || 12))
  );

  let voiceoverWavPath =
    typeof payload.voiceoverWavPath === "string" ? payload.voiceoverWavPath : null;

  if (!voiceoverWavPath && payload.includeVoiceover !== false) {
    const existingVo = db
      .select()
      .from(clipMediaAssets)
      .where(eq(clipMediaAssets.clipId, clipId))
      .orderBy(desc(clipMediaAssets.createdAt))
      .all()
      .find((a) => a.assetRole === "voiceover_wav" && a.filePath && fs.existsSync(a.filePath));
    voiceoverWavPath = existingVo?.filePath ?? null;
  }

  const engine = getRenderEngine(
    typeof payload.engineId === "string" ? payload.engineId : "ffmpeg-local"
  );
  const layout = (clip.layoutJson || {}) as Partial<StudioLayout>;
  const captions = Array.isArray(clip.captionsJson)
    ? (clip.captionsJson as CaptionSegment[])
    : [];

  const result = await engine.renderVideo({
    clipId,
    title: clip.title,
    aspectRatio,
    width,
    height,
    durationSec,
    fps: profile.fps,
    isProxy: profile.isProxy,
    platformUniquenessProfile:
      payload.platformUniquenessProfile === "tiktok_native" ||
      payload.platformUniquenessProfile === "reels_native" ||
      payload.platformUniquenessProfile === "shorts_native" ||
      payload.platformUniquenessProfile === "fb_native"
        ? payload.platformUniquenessProfile
        : undefined,
    layout,
    captions,
    sourceVideoPath:
      typeof payload.sourceVideoPath === "string" ? payload.sourceVideoPath : null,
    voiceoverWavPath,
    autoShiftCollisionMargin: payload.autoShiftCollisionMargin !== false,
    includeDisclosureOverlay:
      typeof payload.includeDisclosureOverlay === "boolean"
        ? payload.includeDisclosureOverlay
        : Boolean(layout.disclosureOverlayEnabled),
    disclosureText: layout.disclosureOverlayText,
  });

  return {
    clipId,
    assetId: result.assetId,
    filePath: result.filePath,
    downloadUrl: `/api/studio/assets/${result.assetId}/file`,
    encoderUsed: result.encoderUsed,
    collisionReport: result.collisionReport,
    verification: result.verification,
  };
}

let handlersRegistered = false;

export function registerRenderJobHandlers(): void {
  if (handlersRegistered) return;
  handlersRegistered = true;

  jobQueue.registerHandler("video_render", executeVideoRenderJob);
  jobQueue.registerHandler("ffmpeg_render", executeVideoRenderJob);
  jobQueue.registerHandler("tts_master", async (payload) => {
    const clipId = String(payload.clipId || "");
    const script = String(payload.script || "Broadcast Studio voiceover track");
    const res = await masterVoiceoverWav({
      clipId,
      script,
      voiceName: (payload.voiceName as "Kore") || "Kore",
      presetId: (payload.presetId as "youtube_tiktok") || "youtube_tiktok",
    });
    return { ...res };
  });
  jobQueue.registerHandler("carousel_render", async (payload) => {
    const clipId = String(payload.clipId || "");
    const res = await exportCarouselAssets({
      clipId,
      preset: (payload.preset as "data_card") || "data_card",
      exportSlideshowMp4: Boolean(payload.exportSlideshowMp4),
    });
    return { ...res };
  });
}
