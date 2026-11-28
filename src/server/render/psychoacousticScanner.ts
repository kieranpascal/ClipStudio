import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  DeadZoneCutItem,
  PsychoacousticScanResponse,
  SilenceZone,
  StudioTelemetryScanRecord,
} from "../../shared/types";
import { db, resolveDataDir } from "../db/client";
import { clipMediaAssets, clips, studioTelemetryScans } from "../db/schema";
import { writeAuditLog } from "../modules/auth/audit";
import { probeFfmpegCapabilities, runFfmpegCommand } from "./ffmpegProbe";
import { runFirstFrameAudit } from "./firstFrameAudit";

function mapScanRow(row: typeof studioTelemetryScans.$inferSelect): StudioTelemetryScanRecord {
  return {
    id: row.id,
    clipId: row.clipId,
    assetId: row.assetId ?? null,
    silenceZones: Array.isArray(row.silenceZonesJson) ? row.silenceZonesJson : [],
    sceneCutTimestamps: Array.isArray(row.sceneCutTimestampsJson) ? row.sceneCutTimestampsJson : [],
    deadZoneCutList: Array.isArray(row.deadZoneCutListJson) ? row.deadZoneCutListJson : [],
    firstFrameContrastScore: row.firstFrameContrastScore,
    firstFrameLegibilityVerdict:
      row.firstFrameLegibilityVerdict as StudioTelemetryScanRecord["firstFrameLegibilityVerdict"],
    pacingScore: row.pacingScore,
    scannedAt: row.scannedAt,
  };
}

export function getClipTelemetryScans(clipId: string): StudioTelemetryScanRecord[] {
  return db
    .select()
    .from(studioTelemetryScans)
    .where(eq(studioTelemetryScans.clipId, clipId))
    .orderBy(desc(studioTelemetryScans.scannedAt))
    .limit(10)
    .all()
    .map(mapScanRow);
}

async function createSyntheticProbeMp4(workDir: string): Promise<string> {
  const probePath = path.join(workDir, "synthetic_probe.mp4");
  await runFfmpegCommand(
    [
      "-hide_banner",
      "-y",
      "-f",
      "lavfi",
      "-i",
      "smptehdbars=size=360x640:rate=12:duration=2.0",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=360x640:rate=12:duration=4.0",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:sample_rate=48000:duration=6",
      "-filter_complex",
      "[0:v][1:v]concat=n=2:v=1:a=0,format=yuv420p[v];[2:a]volume='if(between(t,2.0,2.75),0,0.5)':eval=frame[a]",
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
      "-t",
      "6",
      probePath,
    ],
    { timeoutMs: 25_000 }
  );
  return probePath;
}

function parseSilenceZones(log: string, durationSec: number): SilenceZone[] {
  const zones: SilenceZone[] = [];
  const lines = log.split(/\r?\n/);
  let currentStart: number | null = null;

  for (const line of lines) {
    const startMatch = /silence_start:\s*(-?\d+(?:\.\d+)?)/.exec(line);
    if (startMatch) {
      currentStart = Math.max(0, Number(startMatch[1]));
      continue;
    }
    const endMatch = /silence_end:\s*(-?\d+(?:\.\d+)?)\s*\|\s*silence_duration:\s*(-?\d+(?:\.\d+)?)/.exec(
      line
    );
    if (endMatch) {
      const endSec = Number(endMatch[1]);
      const dur = Number(endMatch[2]);
      const startSec = currentStart ?? Math.max(0, endSec - dur);
      zones.push({
        startSec: Number(startSec.toFixed(2)),
        endSec: Number(endSec.toFixed(2)),
        durationSec: Number(dur.toFixed(2)),
      });
      currentStart = null;
    }
  }
  if (currentStart !== null && durationSec > currentStart + 0.4) {
    zones.push({
      startSec: Number(currentStart.toFixed(2)),
      endSec: Number(durationSec.toFixed(2)),
      durationSec: Number((durationSec - currentStart).toFixed(2)),
    });
  }
  return zones;
}

function parseSceneTimestamps(log: string): number[] {
  const cuts: number[] = [];
  for (const match of log.matchAll(/pts_time:(\d+(?:\.\d+)?)/g)) {
    const t = Number(Number(match[1]).toFixed(2));
    if (Number.isFinite(t) && (cuts.length === 0 || Math.abs(t - cuts[cuts.length - 1]) >= 0.2)) {
      cuts.push(t);
    }
  }
  return cuts;
}

export async function runPsychoacousticScan(
  clipId: string,
  opts?: { assetId?: string },
  actor: AuditActor = "user",
  userId?: string
): Promise<PsychoacousticScanResponse> {
  const clipRow = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!clipRow) {
    throw new Error("CLIP_NOT_FOUND");
  }

  const probe = await probeFfmpegCapabilities();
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
  let targetPath: string | null = chosenAsset?.filePath ? path.resolve(chosenAsset.filePath) : null;
  let usedSyntheticProbe = false;

  try {
    if (!targetPath && probe.ffmpegAvailable) {
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "clipstudio-psycho-"));
      targetPath = await createSyntheticProbeMp4(tempDir);
      usedSyntheticProbe = true;
    }

    let silenceZones: SilenceZone[] = [];
    let sceneCuts: number[] = [];
    let flatAudioSegment = false;

    if (targetPath && probe.ffmpegAvailable) {
      const audioRes = await runFfmpegCommand(
        [
          "-hide_banner",
          "-i",
          targetPath,
          "-af",
          "silencedetect=noise=-35dB:d=0.4,astats=metadata=1:reset=1",
          "-f",
          "null",
          "-",
        ],
        { timeoutMs: 30_000 }
      );
      const audioLog = `${audioRes.stdout}\n${audioRes.stderr}`;
      silenceZones = parseSilenceZones(audioLog, Math.max(6, clipRow.durationSec || 6));
      const rmsMatches = [...audioLog.matchAll(/RMS level dB:\s*(-?\d+(?:\.\d+)?)/g)].map((m) =>
        Number(m[1])
      );
      if (rmsMatches.length > 0 && rmsMatches.every((dbVal) => dbVal < -42)) {
        flatAudioSegment = true;
      }

      const sceneRes = await runFfmpegCommand(
        [
          "-hide_banner",
          "-i",
          targetPath,
          "-vf",
          "select='gt(scene,0.35)',showinfo",
          "-f",
          "null",
          "-",
        ],
        { timeoutMs: 30_000 }
      );
      sceneCuts = parseSceneTimestamps(`${sceneRes.stdout}\n${sceneRes.stderr}`);
    }

    const firstFrameAudit = await runFirstFrameAudit(targetPath, clipRow);
    const deadZoneCutList: DeadZoneCutItem[] = [];

    silenceZones.forEach((sz, idx) => {
      deadZoneCutList.push({
        id: `dz_sil_${idx + 1}`,
        kind: "dead_air",
        startSec: sz.startSec,
        endSec: sz.endSec,
        durationSec: sz.durationSec,
        severity: sz.durationSec >= 0.8 ? "crimson" : "amber",
        recommendation: `Trim ${sz.durationSec.toFixed(2)}s dead air (${sz.startSec}s–${sz.endSec}s) or inject kinetic SFX punch.`,
      });
    });

    if (flatAudioSegment) {
      deadZoneCutList.push({
        id: "dz_flat_audio",
        kind: "flat_audio",
        startSec: 0,
        endSec: Number(Math.min(6, clipRow.durationSec || 6).toFixed(2)),
        durationSec: Number(Math.min(6, clipRow.durationSec || 6).toFixed(2)),
        severity: "amber",
        recommendation: "Audio RMS stayed below -42 dBFS; run -14 LUFS Voiceover Mastering DSP.",
      });
    }

    const probeDur = usedSyntheticProbe ? 6 : Math.max(6, clipRow.durationSec || 12);
    const anchors = [0, ...sceneCuts, probeDur];
    for (let i = 1; i < anchors.length; i++) {
      const span = Number((anchors[i] - anchors[i - 1]).toFixed(2));
      if (span > 3.5) {
        deadZoneCutList.push({
          id: `dz_vis_${i}`,
          kind: "static_visual",
          startSec: Number(anchors[i - 1].toFixed(2)),
          endSec: Number(anchors[i].toFixed(2)),
          durationSec: span,
          severity: span > 5 ? "crimson" : "amber",
          recommendation: `No scene cut for ${span.toFixed(1)}s (${anchors[i - 1].toFixed(1)}s–${anchors[i].toFixed(1)}s) — inject Motion Card or B-roll cutaway.`,
        });
      }
    }

    const penalty =
      deadZoneCutList.filter((d) => d.severity === "crimson").length * 14 +
      deadZoneCutList.filter((d) => d.severity === "amber").length * 7;
    const pacingScore = Math.max(25, Math.min(98, Math.round(92 - penalty + (sceneCuts.length > 0 ? 4 : -5))));

    const scanId = `scan_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const now = new Date().toISOString();
    db.insert(studioTelemetryScans)
      .values({
        id: scanId,
        clipId,
        assetId: chosenAsset?.id ?? null,
        silenceZonesJson: silenceZones,
        sceneCutTimestampsJson: sceneCuts,
        deadZoneCutListJson: deadZoneCutList,
        firstFrameContrastScore: firstFrameAudit.contrastScore,
        firstFrameLegibilityVerdict: firstFrameAudit.legibilityVerdict,
        pacingScore,
        scannedAt: now,
      })
      .run();

    const row = db
      .select()
      .from(studioTelemetryScans)
      .where(eq(studioTelemetryScans.id, scanId))
      .get()!;

    writeAuditLog({
      actor,
      action: "psychoacoustic_scan_completed",
      entityType: "studio_telemetry_scan",
      entityId: scanId,
      status: "executed",
      details: {
        clipId,
        usedSyntheticProbe,
        silenceCount: silenceZones.length,
        sceneCutCount: sceneCuts.length,
        deadZonesCount: deadZoneCutList.length,
        pacingScore,
        contrastScore: firstFrameAudit.contrastScore,
        userId: userId ?? null,
      },
    });

    return {
      scan: mapScanRow(row),
      firstFrameAudit,
      usedSyntheticProbe,
      ffmpegAvailable: probe.ffmpegAvailable,
    };
  } finally {
    if (tempDir) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  }
}
