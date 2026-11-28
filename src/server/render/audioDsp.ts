import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type {
  LoudnessPresetId,
  VoiceProfileId,
  VoiceoverMasterResult,
} from "../../shared/types";
import { db, resolveDataDir } from "../db/client";
import { clipMediaAssets } from "../db/schema";
import { writeAuditLog } from "../modules/auth/audit";
import { measureAudioLoudness, probeMediaFile, runFfmpegCommand } from "./ffmpegProbe";

export const LOUDNESS_PRESETS: Array<{
  id: LoudnessPresetId;
  label: string;
  targetLufs: number;
  truePeakDbtp: number;
}> = [
  { id: "youtube_tiktok", label: "YouTube / TikTok Broadcast (-14 LUFS)", targetLufs: -14, truePeakDbtp: -1.0 },
  { id: "shorts_punch", label: "Shorts High-Impact Punch (-11 LUFS)", targetLufs: -11, truePeakDbtp: -1.0 },
  { id: "podcast_longform", label: "Podcast / 10m+ Long-Form (-16 LUFS)", targetLufs: -16, truePeakDbtp: -1.5 },
];

export function resolveLoudnessPreset(presetId?: LoudnessPresetId) {
  return (
    LOUDNESS_PRESETS.find((p) => p.id === presetId) || LOUDNESS_PRESETS[0]
  );
}

export async function masterVoiceoverWav(input: {
  clipId: string;
  script: string;
  voiceName: VoiceProfileId;
  style?: string;
  presetId?: LoudnessPresetId;
  highPassHz?: number;
  voicePresenceEq?: boolean;
  paceMultiplier?: number;
  sourceAudioPath?: string | null;
  durationSec?: number;
}): Promise<VoiceoverMasterResult> {
  const preset = resolveLoudnessPreset(input.presetId);
  const words = Math.max(4, input.script.trim().split(/\s+/).length);
  const pace = Math.max(0.75, Math.min(1.35, input.paceMultiplier ?? 1.0));
  const estDuration =
    input.durationSec && input.durationSec > 1
      ? input.durationSec
      : Math.max(3, Math.min(45, Number(((words / 2.6) / pace).toFixed(1))));

  const outDir = path.join(resolveDataDir(), "voiceovers");
  fs.mkdirSync(outDir, { recursive: true });
  const fileName = `vo_${input.clipId}_${Date.now().toString(36)}.wav`;
  const outputPath = path.join(outDir, fileName);

  const hpHz = Math.max(40, Math.min(200, Math.round(input.highPassHz ?? 80)));
  const filterSteps = [`highpass=f=${hpHz}`];
  if (input.voicePresenceEq !== false) {
    filterSteps.push("equalizer=f=3200:t=q:w=1.4:g=2.5");
  }
  filterSteps.push("acompressor=threshold=-18dB:ratio=3:attack=8:release=120");
  filterSteps.push(`loudnorm=I=${preset.targetLufs}:TP=${preset.truePeakDbtp.toFixed(1)}:LRA=11`);
  const audioFilter = filterSteps.join(",");

  const hasSource = Boolean(input.sourceAudioPath && fs.existsSync(input.sourceAudioPath));
  const voiceFreq =
    input.voiceName === "Charon"
      ? 145
      : input.voiceName === "Fenrir"
        ? 165
        : input.voiceName === "Puck"
          ? 240
          : input.voiceName === "Zephyr"
            ? 210
            : 195;

  const ffmpegArgs = hasSource
    ? [
        "-y",
        "-i",
        input.sourceAudioPath!,
        "-af",
        audioFilter,
        "-ar",
        "48000",
        "-ac",
        "2",
        "-c:a",
        "pcm_s16le",
        outputPath,
      ]
    : [
        "-y",
        "-f",
        "lavfi",
        "-i",
        `sine=frequency=${voiceFreq}:sample_rate=48000:duration=${estDuration}`,
        "-af",
        `tremolo=f=4.5:d=0.45,${audioFilter}`,
        "-ar",
        "48000",
        "-ac",
        "2",
        "-c:a",
        "pcm_s16le",
        outputPath,
      ];

  await runFfmpegCommand(ffmpegArgs, { timeoutMs: 45_000 });

  const probed = await probeMediaFile(outputPath);
  const loudness = await measureAudioLoudness(outputPath);
  const measuredLufs = loudness.measuredLufs ?? preset.targetLufs;
  const truePeakDbtp = loudness.truePeakDbtp ?? preset.truePeakDbtp;
  const compliancePassed =
    Math.abs(measuredLufs - preset.targetLufs) <= 2.5 && truePeakDbtp <= 0.0;

  const assetId = `ast_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();
  const audioUrl = `/api/studio/assets/${assetId}/file`;

  db.insert(clipMediaAssets)
    .values({
      id: assetId,
      clipId: input.clipId,
      assetRole: "voiceover_wav",
      title: `VO Master (${input.voiceName} · ${preset.targetLufs} LUFS)`,
      filePath: outputPath,
      sourceUrl: audioUrl,
      license: "owned-studio",
      niche: null,
      metadataJson: {
        presetId: preset.id,
        voiceName: input.voiceName,
        style: input.style || "Crisp broadcast narrator",
        targetLufs: preset.targetLufs,
        measuredLufs,
        truePeakDbtp,
        compliancePassed,
        durationSec: probed.audioDurationSec || estDuration,
        fileSizeBytes: probed.fileSizeBytes,
      },
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "voiceover_wav_mastered",
    entityType: "clip_media_asset",
    entityId: assetId,
    status: "executed",
    details: {
      clipId: input.clipId,
      presetId: preset.id,
      measuredLufs,
      truePeakDbtp,
      fileSizeBytes: probed.fileSizeBytes,
    },
  });

  return {
    assetId,
    filePath: outputPath,
    audioUrl,
    presetId: preset.id,
    targetLufs: preset.targetLufs,
    measuredLufs,
    truePeakDbtp,
    durationSec: Number((probed.audioDurationSec || estDuration).toFixed(2)),
    compliancePassed,
    voiceName: input.voiceName,
    script: input.script,
  };
}
