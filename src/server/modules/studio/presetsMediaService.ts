import fs from "node:fs";
import path from "node:path";
import type { Request, Response } from "express";
import { eq } from "drizzle-orm";
import type {
  BrandPresetRecord,
  SlangCorrection,
  StudioComplianceDefaults,
  StudioPresetPack,
} from "../../../shared/types";
import { db } from "../../db/client";
import { workspaceConfig } from "../../db/schema";
import { sendError } from "../../middleware/validate";
import { writeAuditLog } from "../auth/audit";
import {
  getBrandPresets,
  getSlangDictionary,
  resolveSafeAssetFile,
  saveSlangDictionary,
} from "./studioService";

const DEFAULT_COMPLIANCE: StudioComplianceDefaults = {
  defaultJurisdiction: "UK",
  autoShiftCollisionMargin: true,
  defaultDurationMode: "shorts_rapid_25_58",
  disclosureTemplate: "#ad · Paid Partnership",
};

const MIME_BY_EXT: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
};

export function getStudioComplianceDefaults(): StudioComplianceDefaults {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "studio_compliance_defaults"))
    .get();
  if (row?.valueJson && typeof row.valueJson === "object" && !Array.isArray(row.valueJson)) {
    return { ...DEFAULT_COMPLIANCE, ...(row.valueJson as Partial<StudioComplianceDefaults>) };
  }
  return { ...DEFAULT_COMPLIANCE };
}

export function exportStudioPresetPack(): StudioPresetPack {
  return {
    version: "2.0-phase9a",
    exportedAt: new Date().toISOString(),
    slangDictionary: getSlangDictionary(),
    brandPresets: getBrandPresets(),
    complianceDefaults: getStudioComplianceDefaults(),
  };
}

export function importStudioPresetPack(
  input: {
    version: string;
    slangDictionary: SlangCorrection[];
    brandPresets: Array<Omit<BrandPresetRecord, "id"> & { id?: string }>;
    complianceDefaults?: Partial<StudioComplianceDefaults>;
    mode: "merge" | "replace";
  },
  userId?: string
): StudioPresetPack {
  const now = new Date().toISOString();

  // 1. Slang dictionary
  const nextSlang: SlangCorrection[] =
    input.mode === "replace"
      ? input.slangDictionary
      : (() => {
          const map = new Map<string, SlangCorrection>();
          for (const item of getSlangDictionary()) map.set(item.wrong.toLowerCase(), item);
          for (const item of input.slangDictionary) map.set(item.wrong.toLowerCase(), item);
          return Array.from(map.values()).slice(0, 200);
        })();
  saveSlangDictionary(nextSlang);

  // 2. Brand presets
  const normalizedImported: BrandPresetRecord[] = input.brandPresets.map((p, idx) => ({
    ...p,
    id: p.id?.trim() || `preset_imp_${Date.now().toString(36)}_${idx}`,
  }));
  const nextPresets: BrandPresetRecord[] =
    input.mode === "replace"
      ? normalizedImported
      : (() => {
          const map = new Map<string, BrandPresetRecord>();
          for (const p of getBrandPresets()) map.set(p.name.toLowerCase(), p);
          for (const p of normalizedImported) map.set(p.name.toLowerCase(), p);
          return Array.from(map.values()).slice(0, 50);
        })();

  db.insert(workspaceConfig)
    .values({ key: "brand_presets", valueJson: nextPresets, updatedAt: now })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: { valueJson: nextPresets, updatedAt: now },
    })
    .run();

  // 3. Compliance defaults
  const nextCompliance: StudioComplianceDefaults = {
    ...(input.mode === "replace" ? DEFAULT_COMPLIANCE : getStudioComplianceDefaults()),
    ...(input.complianceDefaults || {}),
  };

  db.insert(workspaceConfig)
    .values({ key: "studio_compliance_defaults", valueJson: nextCompliance, updatedAt: now })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: { valueJson: nextCompliance, updatedAt: now },
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "studio_preset_pack_imported",
    entityType: "workspace_config",
    entityId: "studio_presets",
    status: "executed",
    details: {
      mode: input.mode,
      slangCount: nextSlang.length,
      brandPresetCount: nextPresets.length,
      userId: userId ?? null,
    },
  });

  return {
    version: input.version,
    exportedAt: now,
    slangDictionary: nextSlang,
    brandPresets: nextPresets,
    complianceDefaults: nextCompliance,
  };
}

export function streamSafeMediaAsset(assetId: string, req: Request, res: Response): void {
  const resolved = resolveSafeAssetFile(assetId);
  if (!resolved) {
    sendError(res, 404, "NOT_FOUND", "Media asset not found inside data directory");
    return;
  }

  const ext = path.extname(resolved.filePath).toLowerCase();
  const contentType = MIME_BY_EXT[ext];
  if (!contentType) {
    sendError(res, 403, "UNSUPPORTED_MEDIA_TYPE", "Only audio/video media files can be streamed");
    return;
  }

  const stat = fs.statSync(resolved.filePath);
  const fileSize = stat.size;
  if (fileSize <= 0) {
    sendError(res, 404, "EMPTY_MEDIA", "Media asset file is empty");
    return;
  }

  const rangeHeader = req.headers.range;
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", "private, max-age=300");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (!rangeHeader) {
    res.status(200);
    res.setHeader("Content-Length", String(fileSize));
    fs.createReadStream(resolved.filePath).pipe(res);
    return;
  }

  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) {
    res.status(416).setHeader("Content-Range", `bytes */${fileSize}`).end();
    return;
  }

  const startStr = match[1];
  const endStr = match[2];
  let start = startStr ? Number.parseInt(startStr, 10) : 0;
  let end = endStr ? Number.parseInt(endStr, 10) : fileSize - 1;

  if (!startStr && endStr) {
    const suffixLen = Number.parseInt(endStr, 10);
    start = Math.max(0, fileSize - suffixLen);
    end = fileSize - 1;
  }

  if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start >= fileSize || end < start) {
    res.status(416).setHeader("Content-Range", `bytes */${fileSize}`).end();
    return;
  }

  end = Math.min(end, fileSize - 1);
  const chunkSize = end - start + 1;

  res.status(206);
  res.setHeader("Content-Range", `bytes ${start}-${end}/${fileSize}`);
  res.setHeader("Content-Length", String(chunkSize));
  fs.createReadStream(resolved.filePath, { start, end }).pipe(res);
}
