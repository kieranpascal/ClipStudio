import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  AutoJumpCutResponse,
  JumpCutKeepSegment,
  SilenceZone,
} from "../../shared/types";
import { db, resolveDataDir } from "../db/client";
import { clipMediaAssets, clips } from "../db/schema";
import { writeAuditLog } from "../modules/auth/audit";
import { mapAssetRow } from "../modules/clips/service";
import { probeFfmpegCapabilities, probeMediaFile, runFfmpegCommand } from "./ffmpegProbe";

async function createSyntheticTalkingHeadMp4(workDir: string): Promise<string> {
  const probePath = path.join(workDir, "jumpcut_source.mp4");
  // 6.0s video with two clear silence zones: 1.5s-2.6s and 4.0s-5.2s
  await runFfmpegCommand(
    [
      "-hide_banner",
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=360x640:rate=24:duration=6.0",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:sample_rate=48000:duration=6.0",
      "-filter_complex",
      "[0:v]format=yuv420p[v];[1:a]volume='if(between(t,1.5,2.6)+between(t,4.0,5.2),0,0.45)':eval=frame[a]",
      "-map",
      "[v]",
      "-map",
      "[a]",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-c:a",
      "aac",
      "-ar",
      "48000",
      "-t",
      "6.0",
      probePath,
    ],
    { timeoutMs: 30_000 }
  );
  return probePath;
}

function parseSilenceZonesSafe(log: string, durationSec: number, minSilenceSec: number): SilenceZone[] {
  const zones: SilenceZone[] = [];
  const lines = log.split(/\r?\n/);
  let currentStart: number | null = null;

  for (const line of lines) {
    const startMatch = /silence_start:\s*(-?\d+(?:\.\d+)?)/.exec(line);
    if (startMatch) {
      currentStart = Math.max(0, Number(startMatch[1]));
      continue;
    }
    const endMatch =
      /silence_end:\s*(-?\d+(?:\.\d+)?)\s*\|\s*silence_duration:\s*(-?\d+(?:\.\d+)?)/.exec(line);
    if (endMatch) {
      const endSec = Math.min(durationSec, Number(endMatch[1]));
      const dur = Number(endMatch[2]);
      const startSec = Math.max(0, currentStart ?? Math.max(0, endSec - dur));
      if (endSec - startSec >= minSilenceSec * 0.85) {
        zones.push({
          startSec: Number(startSec.toFixed(3)),
          endSec: Number(endSec.toFixed(3)),
          durationSec: Number((endSec - startSec).toFixed(3)),
        });
      }
      currentStart = null;
    }
  }
  // Safely handle trailing silence_start with no silence_end
  if (currentStart !== null && durationSec - currentStart >= minSilenceSec * 0.85) {
    zones.push({
      startSec: Number(currentStart.toFixed(3)),
      endSec: Number(durationSec.toFixed(3)),
      durationSec: Number((durationSec - currentStart).toFixed(3)),
    });
  }
  return zones;
}

function invertToKeepSegments(
  silenceZones: SilenceZone[],
  totalDurationSec: number,
  breathPadSec: number,
  alternatingPunchZoom: boolean
): JumpCutKeepSegment[] {
  const halfBreath = Math.max(0.02, Math.min(0.2, breathPadSec / 2));
  const rawSegments: Array<{ start: number; end: number }> = [];
  let cursor = 0;

  for (const z of silenceZones) {
    const cutStart = Math.min(totalDurationSec, z.startSec + halfBreath);
    const cutEnd = Math.max(cutStart, z.endSec - halfBreath);
    if (cutStart - cursor >= 0.12) {
      rawSegments.push({ start: cursor, end: cutStart });
    }
    cursor = Math.max(cursor, cutEnd);
  }

  if (totalDurationSec - cursor >= 0.12) {
    rawSegments.push({ start: cursor, end: totalDurationSec });
  }

  if (rawSegments.length === 0) {
    rawSegments.push({ start: 0, end: totalDurationSec });
  }

  return rawSegments.map((seg, idx) => ({
    index: idx,
    startSec: Number(seg.start.toFixed(3)),
    endSec: Number(seg.end.toFixed(3)),
    durationSec: Number((seg.end - seg.start).toFixed(3)),
    punchZoomApplied: alternatingPunchZoom && idx % 2 === 1,
  }));
}

export async function runAutoJumpCut(
  clipId: string,
  opts?: {
    assetId?: string;
    minSilenceSec?: number;
    breathPadSec?: number;
    alternatingPunchZoom?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<AutoJumpCutResponse> {
  const clipRow = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!clipRow) throw new Error("CLIP_NOT_FOUND");

  const probe = await probeFfmpegCapabilities();
  if (!probe.ffmpegAvailable || !probe.ffprobeAvailable) {
    throw new Error("FFmpeg and FFprobe binaries are required for Psychoacoustic Auto Jump-Cut.");
  }

  const minSilenceSec = Number(opts?.minSilenceSec ?? 0.4);
  const breathPadSec = Number(opts?.breathPadSec ?? 0.18);
  const alternatingPunchZoom = opts?.alternatingPunchZoom !== false;

  const dataRoot = path.resolve(resolveDataDir());
  const assets = db
    .select()
    .from(clipMediaAssets)
    .where(eq(clipMediaAssets.clipId, clipId))
    .orderBy(desc(clipMediaAssets.createdAt))
    .all();

  const chosenAsset =
    (opts?.assetId ? assets.find((a) => a.id === opts.assetId) : undefined) ||
    assets.find(
      (a) =>
        (a.assetRole === "rendered_mp4" || a.assetRole === "ai_video") &&
        a.filePath &&
        path.resolve(a.filePath).startsWith(dataRoot + path.sep) &&
        fs.existsSync(a.filePath)
    );

  let tempDir: string | null = null;
  let sourcePath = chosenAsset?.filePath ? path.resolve(chosenAsset.filePath) : null;
  let usedSyntheticProbe = false;

  try {
    if (!sourcePath) {
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "clipstudio-jumpcut-"));
      sourcePath = await createSyntheticTalkingHeadMp4(tempDir);
      usedSyntheticProbe = true;
    }

    const srcMedia = await probeMediaFile(sourcePath);
    const beforeDurationSec = Number(Math.max(1, srcMedia.formatDurationSec || clipRow.durationSec || 6).toFixed(2));
    const width = srcMedia.width > 0 ? srcMedia.width : 360;
    const height = srcMedia.height > 0 ? srcMedia.height : 640;

    const silRes = await runFfmpegCommand(
      [
        "-hide_banner",
        "-i",
        sourcePath,
        "-af",
        `silencedetect=noise=-35dB:d=${minSilenceSec.toFixed(2)}`,
        "-f",
        "null",
        "-",
      ],
      { timeoutMs: 30_000 }
    );
    const silenceZones = parseSilenceZonesSafe(
      `${silRes.stdout}\n${silRes.stderr}`,
      beforeDurationSec,
      minSilenceSec
    );

    const keepSegments = invertToKeepSegments(
      silenceZones,
      beforeDurationSec,
      breathPadSec,
      alternatingPunchZoom
    );

    const rendersDir = path.join(dataRoot, "renders");
    fs.mkdirSync(rendersDir, { recursive: true });
    const outName = `jumpcut_${clipId.replace(/[^a-zA-Z0-9_-]/g, "")}_${Date.now().toString(36)}.mp4`;
    const outPath = path.join(rendersDir, outName);

    const filterParts: string[] = [];
    const concatInputs: string[] = [];
    const zoomW = Math.round((width * 1.04) / 2) * 2;
    const zoomH = Math.round((height * 1.04) / 2) * 2;

    keepSegments.forEach((seg, idx) => {
      const zoomPart = seg.punchZoomApplied
        ? `,scale=${zoomW}:${zoomH},crop=${width}:${height},setsar=1`
        : ",setsar=1";
      filterParts.push(
        `[0:v]trim=start=${seg.startSec.toFixed(3)}:end=${seg.endSec.toFixed(3)},setpts=PTS-STARTPTS${zoomPart}[v${idx}]`
      );
      const fadeIn = idx > 0 && seg.durationSec > 0.04 ? ",afade=t=in:st=0:d=0.015" : "";
      const fadeOutSt = Math.max(0, seg.durationSec - 0.015).toFixed(3);
      const fadeOut =
        idx < keepSegments.length - 1 && seg.durationSec > 0.04
          ? `,afade=t=out:st=${fadeOutSt}:d=0.015`
          : "";
      filterParts.push(
        `[0:a]atrim=start=${seg.startSec.toFixed(3)}:end=${seg.endSec.toFixed(3)},asetpts=PTS-STARTPTS${fadeIn}${fadeOut}[a${idx}]`
      );
      concatInputs.push(`[v${idx}][a${idx}]`);
    });

    filterParts.push(`${concatInputs.join("")}concat=n=${keepSegments.length}:v=1:a=1[vout][aout]`);

    await runFfmpegCommand(
      [
        "-hide_banner",
        "-y",
        "-i",
        sourcePath,
        "-filter_complex",
        filterParts.join(";"),
        "-map",
        "[vout]",
        "-map",
        "[aout]",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "23",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "160k",
        "-ar",
        "48000",
        "-movflags",
        "+faststart",
        outPath,
      ],
      { timeoutMs: 60_000 }
    );

    const outMedia = await probeMediaFile(outPath);
    if (!outMedia.fileExists || outMedia.fileSizeBytes <= 0) {
      throw new Error("Auto Jump-Cut render failed FFprobe verification.");
    }

    const afterDurationSec = Number(outMedia.formatDurationSec.toFixed(2));
    const secondsTrimmed = Number(Math.max(0, beforeDurationSec - afterDurationSec).toFixed(2));
    const cutsApplied = Math.max(0, keepSegments.length - 1);

    const assetId = `ast_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const streamUrl = `/api/studio/media/${assetId}/stream`;
    const now = new Date().toISOString();

    db.insert(clipMediaAssets)
      .values({
        id: assetId,
        clipId,
        assetRole: "rendered_mp4",
        title: `[Auto Jump-Cut · -${secondsTrimmed}s] ${clipRow.title.slice(0, 48)}`,
        filePath: outPath,
        sourceUrl: streamUrl,
        license: "owned-studio-jumpcut",
        niche: clipRow.niche,
        metadataJson: {
          mode: "psychoacoustic_auto_jumpcut",
          beforeDurationSec,
          afterDurationSec,
          secondsTrimmed,
          cutsApplied,
          alternatingPunchZoom,
          width: outMedia.width,
          height: outMedia.height,
          fileSizeBytes: outMedia.fileSizeBytes,
        },
        createdAt: now,
      })
      .run();

    const row = db.select().from(clipMediaAssets).where(eq(clipMediaAssets.id, assetId)).get()!;
    writeAuditLog({
      actor,
      action: "auto_jumpcut_rendered",
      entityType: "clip_media_asset",
      entityId: assetId,
      status: "executed",
      details: {
        clipId,
        beforeDurationSec,
        afterDurationSec,
        secondsTrimmed,
        cutsApplied,
        usedSyntheticProbe,
        userId: userId ?? null,
      },
    });

    return {
      assetId,
      asset: mapAssetRow(row),
      streamUrl,
      beforeDurationSec,
      afterDurationSec,
      secondsTrimmed,
      cutsApplied,
      silenceZonesRemoved: silenceZones,
      keepSegments,
      alternatingPunchZoom,
      usedSyntheticProbe,
    };
  } finally {
    if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });
  }
}
