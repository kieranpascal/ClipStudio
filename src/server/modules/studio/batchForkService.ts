import crypto from "node:crypto";
import { desc, eq, or } from "drizzle-orm";
import type {
  AuditActor,
  ClipBatchOperation,
  ClipBatchOperationItemResult,
  ClipBatchOperationResponse,
  ClipForkResponse,
  ClipRecord,
  ExperimentWithMetrics,
} from "../../../shared/types";
import { db } from "../../db/client";
import { clips } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { mapClipRow } from "../clips/service";
import { createExperiment } from "../experiments/service";
import { gradeClipHook } from "./clipScoringService";
import { runCompliancePreflight } from "./studioAiService";

export async function executeClipBatchOperation(
  input: {
    clipIds: string[];
    operation: ClipBatchOperation;
    qaStatus?: "pending" | "approved" | "review" | "rejected";
    tags?: string[];
    confirmDelete?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<ClipBatchOperationResponse> {
  if (input.operation === "delete" && !input.confirmDelete) {
    throw new Error("CONFIRM_DELETE_REQUIRED");
  }

  const results: ClipBatchOperationItemResult[] = [];
  const now = new Date().toISOString();

  for (const clipId of input.clipIds) {
    const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
    if (!row) {
      results.push({ clipId, title: clipId, ok: false, summary: "Clip not found" });
      continue;
    }

    try {
      if (input.operation === "promote_qa") {
        const nextStatus = input.qaStatus ?? "approved";
        db.update(clips)
          .set({ qaStatus: nextStatus, updatedAt: now })
          .where(eq(clips.id, clipId))
          .run();
        results.push({
          clipId,
          title: row.title,
          ok: true,
          summary: `QA status set to ${nextStatus}`,
        });
      } else if (input.operation === "compliance_scan") {
        const res = runCompliancePreflight(clipId, {}, actor, userId);
        results.push({
          clipId,
          title: row.title,
          ok: true,
          summary: `Compliance ${res.compliance.score}/100 (${res.compliance.passed ? "PASS" : "WARN"})`,
        });
      } else if (input.operation === "hook_grade") {
        const res = await gradeClipHook(clipId, actor, userId);
        results.push({
          clipId,
          title: row.title,
          ok: true,
          summary: `Hook ${res.overallScore}/100 · Health ${res.clipHealth.overallScore}/100`,
        });
      } else if (input.operation === "assign_tags") {
        const existingTags = Array.isArray(row.tagsJson) ? row.tagsJson : [];
        const merged = Array.from(
          new Set([
            ...existingTags,
            ...(input.tags || []).map((t) => t.trim().toLowerCase()).filter(Boolean),
          ])
        ).slice(0, 20);
        db.update(clips)
          .set({ tagsJson: merged, updatedAt: now })
          .where(eq(clips.id, clipId))
          .run();
        results.push({
          clipId,
          title: row.title,
          ok: true,
          summary: `Tags: ${merged.join(", ") || "none"}`,
        });
      } else if (input.operation === "delete") {
        db.delete(clips).where(eq(clips.id, clipId)).run();
        results.push({
          clipId,
          title: row.title,
          ok: true,
          summary: "Deleted from Media Bin",
        });
      }
    } catch (err) {
      results.push({
        clipId,
        title: row.title,
        ok: false,
        summary: err instanceof Error ? err.message : "Operation failed",
      });
    }
  }

  const succeededCount = results.filter((r) => r.ok).length;
  const failedCount = results.length - succeededCount;

  writeAuditLog({
    actor,
    action: `studio_batch_${input.operation}`,
    entityType: "clip_batch",
    entityId: `${input.clipIds.length}_clips`,
    status: failedCount === results.length ? "failed" : "executed",
    details: {
      operation: input.operation,
      processedCount: results.length,
      succeededCount,
      failedCount,
      userId: userId ?? null,
    },
  });

  return {
    operation: input.operation,
    processedCount: results.length,
    succeededCount,
    failedCount,
    results,
  };
}

export function forkClipVariant(
  clipId: string,
  input: {
    variantLabel?: string;
    hookBannerText?: string;
    transcript?: string;
    createExperiment?: boolean;
    experimentName?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): ClipForkResponse {
  const parentRow = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!parentRow) {
    throw new Error(`Clip "${clipId}" not found.`);
  }

  const existingChildren = db
    .select()
    .from(clips)
    .where(eq(clips.parentClipId, parentRow.id))
    .all();

  const variantLabel =
    input.variantLabel?.trim() || `Variant ${String.fromCharCode(66 + existingChildren.length)}`;
  const now = new Date().toISOString();
  const newId = `clip_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  const parentLayout = { ...(parentRow.layoutJson || {}) } as Record<string, unknown>;
  const nextHookBanner =
    input.hookBannerText?.trim() ||
    (typeof parentLayout.hookBannerText === "string"
      ? parentLayout.hookBannerText
      : parentRow.title.slice(0, 34).toUpperCase());

  const nextLayout = {
    ...parentLayout,
    hookBannerText: nextHookBanner,
  };

  const baseCaptions = Array.isArray(parentRow.captionsJson)
    ? parentRow.captionsJson.map((c, idx) => {
        if (idx === 0 && c && typeof c === "object") {
          return { ...(c as Record<string, unknown>), text: nextHookBanner };
        }
        return c;
      })
    : [];

  db.insert(clips)
    .values({
      id: newId,
      contentFormat: parentRow.contentFormat,
      sourcePlatform: parentRow.sourcePlatform,
      sourceUrl: parentRow.sourceUrl,
      title: `${parentRow.title} [${variantLabel}]`,
      gameCategory: parentRow.gameCategory,
      niche: parentRow.niche,
      streamerName: parentRow.streamerName,
      streamerHandle: parentRow.streamerHandle,
      views: 0,
      durationSec: parentRow.durationSec,
      gameplayThumbnail: parentRow.gameplayThumbnail,
      facecamThumbnail: parentRow.facecamThumbnail,
      transcript: input.transcript?.trim() || parentRow.transcript,
      isFaceless: parentRow.isFaceless,
      facelessStyle: parentRow.facelessStyle,
      qaStatus: "pending",
      layoutJson: nextLayout,
      captionsJson: baseCaptions,
      carouselSlidesJson: parentRow.carouselSlidesJson,
      sfxCuesJson: parentRow.sfxCuesJson,
      brollCuesJson: parentRow.brollCuesJson,
      seoJson: parentRow.seoJson,
      complianceFlagsJson: parentRow.complianceFlagsJson,
      parentClipId: parentRow.id,
      variantLabel,
      tagsJson: Array.isArray(parentRow.tagsJson) ? parentRow.tagsJson : [],
      activeLocale: parentRow.activeLocale,
      publishStatus: "draft",
      createdAt: now,
      updatedAt: now,
    })
    .run();

  let experiment: ExperimentWithMetrics | null = null;
  if (input.createExperiment) {
    experiment = createExperiment(
      {
        name: input.experimentName?.trim() || `Hook Fork: ${parentRow.title.slice(0, 42)} (${variantLabel})`,
        scope: "video_hook_ab",
        strategy: "classic_ab",
        niche: parentRow.niche || "tech-ai",
        targetEntityType: "clip",
        targetEntityId: parentRow.id,
        arms: [
          {
            label: parentRow.variantLabel || "Original (Control)",
            payload: { clipId: parentRow.id, hookBannerText: parentLayout.hookBannerText || parentRow.title },
          },
          {
            label: variantLabel,
            payload: { clipId: newId, hookBannerText: nextHookBanner },
          },
        ],
      },
      actor,
      userId
    );
  }

  writeAuditLog({
    actor,
    action: "clip_variant_forked",
    entityType: "clip",
    entityId: newId,
    status: "executed",
    details: {
      parentClipId: parentRow.id,
      variantLabel,
      experimentId: experiment?.id ?? null,
      userId: userId ?? null,
    },
  });

  return {
    parentClip: mapClipRow(db.select().from(clips).where(eq(clips.id, parentRow.id)).get()!),
    forkedClip: mapClipRow(db.select().from(clips).where(eq(clips.id, newId)).get()!),
    experiment,
  };
}

export function listClipVariants(clipId: string): {
  rootClipId: string;
  variants: ClipRecord[];
} {
  const target = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!target) {
    throw new Error(`Clip "${clipId}" not found.`);
  }
  const rootId = target.parentClipId || target.id;
  const rows = db
    .select()
    .from(clips)
    .where(or(eq(clips.id, rootId), eq(clips.parentClipId, rootId)))
    .orderBy(desc(clips.createdAt))
    .all()
    .map(mapClipRow);

  return {
    rootClipId: rootId,
    variants: rows,
  };
}
