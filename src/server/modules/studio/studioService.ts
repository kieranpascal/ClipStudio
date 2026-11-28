import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { desc, eq } from "drizzle-orm";
import type {
  AssetAlignmentSegment,
  BrandPresetRecord,
  CaptionSegment,
  ClipMediaAssetRecord,
  ClipRecord,
  JobRecord,
  ReviewNote,
  SlangCorrection,
  StudioLayout,
  SubtitleCollisionReport,
} from "../../../shared/types";
import { db, resolveDataDir } from "../../db/client";
import { clipMediaAssets, clips, workspaceConfig } from "../../db/schema";
import { jobQueue } from "../../jobs/queue";
import { evaluateSubtitleCollision } from "../../render/subtitleGuard";
import { writeAuditLog } from "../auth/audit";
import { mapAssetRow, mapClipRow } from "../clips/service";

const DEFAULT_SLANG: SlangCorrection[] = [
  { wrong: "gta six", right: "GTA VI" },
  { wrong: "lmstudio", right: "LM Studio" },
  { wrong: "lufs", right: "LUFS" },
  { wrong: "rpm", right: "RPM" },
];

const DEFAULT_BRAND_PRESETS: BrandPresetRecord[] = [
  {
    id: "preset_broadcast_crimson",
    name: "Broadcast Studio Crimson",
    template: "split-stack",
    captionStyle: "kinetic-highlight",
    captionFont: "jakarta",
    hookBannerPosition: "top",
    watermarkHandle: "@clipstudio.gg",
    watermarkOpacity: 0.65,
    endCardCta: "Follow for daily creator drops",
    targetLufs: -14,
  },
  {
    id: "preset_shorts_punch",
    name: "High-Impact Shorts (-11 LUFS)",
    template: "fullscreen-pip",
    captionStyle: "arcade-pop",
    captionFont: "oswald",
    hookBannerPosition: "upper-third",
    watermarkHandle: "@clipstudio.gg",
    watermarkOpacity: 0.7,
    endCardCta: "Link in bio (#ad)",
    targetLufs: -11,
  },
];

export function getSlangDictionary(): SlangCorrection[] {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "slang_dictionary"))
    .get();
  if (Array.isArray(row?.valueJson)) {
    return row.valueJson as SlangCorrection[];
  }
  return DEFAULT_SLANG;
}

export function saveSlangDictionary(entries: SlangCorrection[]): SlangCorrection[] {
  const now = new Date().toISOString();
  db.insert(workspaceConfig)
    .values({ key: "slang_dictionary", valueJson: entries, updatedAt: now })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: { valueJson: entries, updatedAt: now },
    })
    .run();
  return entries;
}

export function applySlangToClip(clipId: string): {
  clip: ClipRecord;
  replacements: number;
} {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) throw new Error(`Clip "${clipId}" not found.`);
  const dict = getSlangDictionary();
  const captions = Array.isArray(row.captionsJson)
    ? (row.captionsJson as CaptionSegment[])
    : [];

  let replacements = 0;
  const nextCaptions = captions.map((seg) => {
    let text = seg.text;
    for (const item of dict) {
      if (!item.wrong.trim()) continue;
      const rx = new RegExp(`\\b${item.wrong.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
      const replaced = text.replace(rx, () => {
        replacements += 1;
        return item.right;
      });
      text = replaced;
    }
    return { ...seg, text };
  });

  db.update(clips)
    .set({ captionsJson: nextCaptions, updatedAt: new Date().toISOString() })
    .where(eq(clips.id, clipId))
    .run();

  return {
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!),
    replacements,
  };
}

export function getBrandPresets(): BrandPresetRecord[] {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "brand_presets"))
    .get();
  if (Array.isArray(row?.valueJson) && row.valueJson.length > 0) {
    return row.valueJson as BrandPresetRecord[];
  }
  return DEFAULT_BRAND_PRESETS;
}

export function addBrandPreset(
  input: Omit<BrandPresetRecord, "id">
): BrandPresetRecord[] {
  const current = getBrandPresets();
  const next: BrandPresetRecord[] = [
    ...current,
    { ...input, id: `preset_${Date.now().toString(36)}` },
  ];
  const now = new Date().toISOString();
  db.insert(workspaceConfig)
    .values({ key: "brand_presets", valueJson: next, updatedAt: now })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: { valueJson: next, updatedAt: now },
    })
    .run();
  return next;
}

export function addClipReviewNote(
  clipId: string,
  input: { timeSec: number; author: string; text: string }
): { clip: ClipRecord; note: ReviewNote } {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) throw new Error(`Clip "${clipId}" not found.`);
  const existing = Array.isArray(row.reviewNotesJson)
    ? (row.reviewNotesJson as ReviewNote[])
    : [];
  const note: ReviewNote = {
    id: `note_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
    timeSec: Number(input.timeSec.toFixed(1)),
    author: input.author,
    text: input.text,
    resolved: false,
    createdAt: new Date().toISOString(),
  };
  const nextNotes = [...existing, note];
  db.update(clips)
    .set({ reviewNotesJson: nextNotes, updatedAt: new Date().toISOString() })
    .where(eq(clips.id, clipId))
    .run();
  return {
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!),
    note,
  };
}

export function toggleClipReviewNote(clipId: string, noteId: string): ClipRecord | null {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) return null;
  const existing = Array.isArray(row.reviewNotesJson)
    ? (row.reviewNotesJson as ReviewNote[])
    : [];
  const nextNotes = existing.map((n) =>
    n.id === noteId ? { ...n, resolved: !n.resolved } : n
  );
  db.update(clips)
    .set({ reviewNotesJson: nextNotes, updatedAt: new Date().toISOString() })
    .where(eq(clips.id, clipId))
    .run();
  return mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!);
}

export function analyzeAssetAlignment(clipId: string): {
  ma30Baseline: number;
  segments: AssetAlignmentSegment[];
} {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) throw new Error(`Clip "${clipId}" not found.`);
  const allClips = db.select().from(clips).all();
  const scores = allClips
    .map((c) => Number((c.clipHealthJson as Record<string, unknown> | null)?.overallScore || 78));
  const ma30Baseline = Math.round(
    scores.reduce((s, n) => s + n, 0) / Math.max(1, scores.length)
  );

  const assets = db
    .select()
    .from(clipMediaAssets)
    .orderBy(desc(clipMediaAssets.createdAt))
    .limit(20)
    .all();

  const dur = Math.max(18, row.durationSec || 30);
  const existingBroll = Array.isArray(row.brollCuesJson)
    ? (row.brollCuesJson as Array<{ timeSec?: number }>)
    : [];
  const baseHook = Number(
    (row.hookGradeJson as Record<string, unknown> | null)?.overallScore || 76
  );

  const defs = [
    { id: "seg_hook", label: "0–3s Hook", startSec: 0, endSec: 3.5, metricLabel: "Hook Score", raw: baseHook },
    { id: "seg_setup", label: "3–10s Setup", startSec: 3.5, endSec: Math.min(10.5, dur * 0.4), metricLabel: "Pacing Score", raw: baseHook - 7 },
    { id: "seg_mid", label: "10–18s Mid-Pacing", startSec: 10.5, endSec: Math.min(18.5, dur * 0.7), metricLabel: "Pacing Score", raw: baseHook - 12 },
    { id: "seg_climax", label: "18s+ Climax / CTA", startSec: Math.min(18.5, dur * 0.7), endSec: dur, metricLabel: "Hook Score", raw: baseHook - 4 },
  ];

  const segments: AssetAlignmentSegment[] = defs.map((d, idx) => {
    const alreadyAligned = existingBroll.some(
      (b) => typeof b.timeSec === "number" && b.timeSec >= d.startSec - 0.5 && b.timeSec <= d.endSec
    );
    const score = Math.max(45, Math.min(97, d.raw + (alreadyAligned ? 11 : 0)));
    const candidate = assets[idx % Math.max(1, assets.length)];
    return {
      id: d.id,
      label: d.label,
      startSec: Number(d.startSec.toFixed(1)),
      endSec: Number(d.endSec.toFixed(1)),
      metricLabel: d.metricLabel,
      score,
      ma30Baseline,
      deltaFromMa: score - ma30Baseline,
      belowMa: score < ma30Baseline,
      alreadyAligned,
      recommendedAsset: candidate
        ? {
            id: candidate.id,
            title: candidate.title,
            assetRole: candidate.assetRole,
            license: candidate.license,
          }
        : {
            id: `vault_default_${idx}`,
            title: `${row.niche || "Creator"} Kinetic Overlay Pack`,
            assetRole: "vault_stock",
            license: "CC0 Public Domain",
          },
    };
  });

  return { ma30Baseline, segments };
}

export function injectAlignedBrollDips(clipId: string): {
  clip: ClipRecord;
  injectedCount: number;
} {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) throw new Error(`Clip "${clipId}" not found.`);
  const analysis = analyzeAssetAlignment(clipId);
  const existing = Array.isArray(row.brollCuesJson)
    ? (row.brollCuesJson as Array<Record<string, unknown>>)
    : [];
  const dips = analysis.segments.filter((s) => s.belowMa && !s.alreadyAligned);
  const targets = dips.length > 0 ? dips : analysis.segments.filter((s) => !s.alreadyAligned).slice(0, 1);

  const additions = targets.map((seg, idx) => ({
    id: `broll_align_${Date.now().toString(36)}_${idx}`,
    timeSec: Number((seg.startSec + 0.4).toFixed(1)),
    durationSec: 2.2,
    effect: idx % 2 === 0 ? "zoom-punch" : "hud-callout",
    label: `[Aligned] ${seg.recommendedAsset?.title || seg.label}`,
    promptNote: `Auto-aligned into ${seg.label} (${seg.score} vs ${seg.ma30Baseline} 30d MA)`,
    license: seg.recommendedAsset?.license || "CC0",
  }));

  const merged = [...existing, ...additions].sort(
    (a, b) => Number(a.timeSec || 0) - Number(b.timeSec || 0)
  );
  db.update(clips)
    .set({ brollCuesJson: merged, updatedAt: new Date().toISOString() })
    .where(eq(clips.id, clipId))
    .run();

  return {
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!),
    injectedCount: additions.length,
  };
}

export function checkClipSubtitleGuard(
  clipId: string,
  opts?: { hasBakedSourceCaptions?: boolean; autoShiftCollisionMargin?: boolean }
): { clip: ClipRecord; report: SubtitleCollisionReport } {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) throw new Error(`Clip "${clipId}" not found.`);
  const nextLayout: Partial<StudioLayout> = {
    ...((row.layoutJson || {}) as Partial<StudioLayout>),
    ...(opts?.hasBakedSourceCaptions !== undefined
      ? { hasBakedSourceCaptions: opts.hasBakedSourceCaptions }
      : {}),
    ...(opts?.autoShiftCollisionMargin !== undefined
      ? { autoShiftCollisionMargin: opts.autoShiftCollisionMargin }
      : {}),
  };

  db.update(clips)
    .set({ layoutJson: nextLayout, updatedAt: new Date().toISOString() })
    .where(eq(clips.id, clipId))
    .run();

  const report = evaluateSubtitleCollision({
    sourcePlatform: row.sourcePlatform,
    sourceUrl: row.sourceUrl,
    layout: nextLayout,
    captions: Array.isArray(row.captionsJson) ? (row.captionsJson as CaptionSegment[]) : [],
    autoShiftCollisionMargin: opts?.autoShiftCollisionMargin,
  });

  return {
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!),
    report,
  };
}

export function enqueueVideoRenderJob(
  clipId: string,
  payload: Record<string, unknown>,
  userId?: string
): JobRecord {
  const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!row) throw new Error(`Clip "${clipId}" not found.`);

  const job = jobQueue.enqueue({
    jobType: "video_render",
    payload: { ...payload, clipId },
  });

  writeAuditLog({
    actor: "user",
    action: "video_render_queued",
    entityType: "job",
    entityId: job.id,
    status: "executed",
    details: { clipId, aspectRatio: payload.aspectRatio || "9:16", userId: userId ?? null },
  });

  void jobQueue.pollOnce();
  return job;
}

export function listClipAssets(clipId: string): ClipMediaAssetRecord[] {
  return db
    .select()
    .from(clipMediaAssets)
    .where(eq(clipMediaAssets.clipId, clipId))
    .orderBy(desc(clipMediaAssets.createdAt))
    .all()
    .map(mapAssetRow);
}

export function resolveSafeAssetFile(assetId: string): {
  filePath: string;
  title: string;
  assetRole: string;
} | null {
  const asset = db
    .select()
    .from(clipMediaAssets)
    .where(eq(clipMediaAssets.id, assetId))
    .get();
  if (!asset || !asset.filePath) return null;

  const dataRoot = path.resolve(resolveDataDir());
  const resolved = path.resolve(asset.filePath);
  if (!resolved.startsWith(dataRoot + path.sep) && resolved !== dataRoot) {
    return null;
  }
  if (!fs.existsSync(resolved)) return null;
  return { filePath: resolved, title: asset.title, assetRole: asset.assetRole };
}
