import crypto from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import type {
  AuditActor,
  ClipRecord,
  ComplianceCheckResult,
  DistributionPlatformId,
  PublishQueueItem,
} from "../../../shared/types";
import { db } from "../../db/client";
import { approvalGates, clips } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { mapClipRow } from "../clips/service";
import { runCompliancePreflight } from "../studio/complianceService";

function readQueueOrder(clip: ClipRecord): number {
  const seo = (clip.seo || {}) as Record<string, unknown>;
  const val = seo.queueOrder;
  return typeof val === "number" && Number.isFinite(val) ? val : 9999;
}

export function getPublishQueue(): PublishQueueItem[] {
  const allClips = db.select().from(clips).all().map(mapClipRow);

  const items: PublishQueueItem[] = allClips.map((clip) => {
    const existingFlags = clip.complianceFlags as unknown as ComplianceCheckResult | null;
    const compliance =
      existingFlags && Array.isArray(existingFlags.checks)
        ? existingFlags
        : runCompliancePreflight(clip.id, { targetPlatform: clip.sourcePlatform }).compliance;

    const fresh = mapClipRow(db.select().from(clips).where(eq(clips.id, clip.id)).get()!);
    return {
      clip: fresh,
      queueOrder: readQueueOrder(fresh),
      compliance,
    };
  });

  items.sort((a, b) => {
    if (a.queueOrder !== b.queueOrder) return a.queueOrder - b.queueOrder;
    const rank = (s: string) => (s === "scheduled" ? 0 : s === "ready" ? 1 : s === "draft" ? 2 : 3);
    const diff = rank(a.clip.publishStatus) - rank(b.clip.publishStatus);
    if (diff !== 0) return diff;
    return b.clip.updatedAt.localeCompare(a.clip.updatedAt);
  });

  return items;
}

export function scheduleClipInQueue(
  input: {
    clipId: string;
    scheduledFor: string;
    targetPlatform: DistributionPlatformId;
    assignedChannelId?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): { clip: ClipRecord; compliance: ComplianceCheckResult } {
  const preflight = runCompliancePreflight(
    input.clipId,
    { targetPlatform: input.targetPlatform },
    actor,
    userId
  );

  const now = new Date().toISOString();
  db.update(clips)
    .set({
      publishStatus: "scheduled",
      scheduledFor: input.scheduledFor,
      ...(input.assignedChannelId ? { assignedChannelId: input.assignedChannelId } : {}),
      updatedAt: now,
    })
    .where(eq(clips.id, input.clipId))
    .run();

  writeAuditLog({
    actor,
    action: "clip_scheduled_publish",
    entityType: "clip",
    entityId: input.clipId,
    status: "executed",
    details: {
      scheduledFor: input.scheduledFor,
      targetPlatform: input.targetPlatform,
      complianceScore: preflight.compliance.score,
      userId: userId ?? null,
    },
  });

  return {
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, input.clipId)).get()!),
    compliance: preflight.compliance,
  };
}

export function reorderPublishQueue(
  orderedClipIds: string[],
  actor: AuditActor = "user",
  userId?: string
): { updatedCount: number } {
  const now = new Date().toISOString();
  let updatedCount = 0;

  orderedClipIds.forEach((clipId, idx) => {
    const row = db.select().from(clips).where(eq(clips.id, clipId)).get();
    if (!row) return;
    db.update(clips)
      .set({
        seoJson: { ...(row.seoJson || {}), queueOrder: idx + 1 },
        updatedAt: now,
      })
      .where(eq(clips.id, clipId))
      .run();
    updatedCount += 1;
  });

  writeAuditLog({
    actor,
    action: "publish_queue_reordered",
    entityType: "queue",
    entityId: "publish_queue",
    status: "executed",
    details: { updatedCount, userId: userId ?? null },
  });

  return { updatedCount };
}

export function triggerClipPublish(
  clipId: string,
  input: {
    targetPlatform: DistributionPlatformId;
    live: boolean;
    approvedGateId?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): {
  status: "published" | "ready_draft" | "awaiting_approval";
  clip: ClipRecord;
  compliance: ComplianceCheckResult;
  approvalGate?: {
    id: string;
    toolName: string;
    previewSummary: string;
    status: string;
  };
} {
  const preflight = runCompliancePreflight(
    clipId,
    { targetPlatform: input.targetPlatform },
    actor,
    userId
  );

  if (!input.live) {
    const now = new Date().toISOString();
    db.update(clips)
      .set({ publishStatus: "ready", updatedAt: now })
      .where(eq(clips.id, clipId))
      .run();
    return {
      status: "ready_draft",
      clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!),
      compliance: preflight.compliance,
    };
  }

  // Enforce server-side ASK gate for live publishing
  let gateApproved = false;
  if (input.approvedGateId) {
    const gate = db
      .select()
      .from(approvalGates)
      .where(
        and(
          eq(approvalGates.id, input.approvedGateId),
          inArray(approvalGates.status, ["approved", "edited_approved"])
        )
      )
      .get();
    if (gate) gateApproved = true;
  }

  if (!gateApproved) {
    const now = new Date().toISOString();
    const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    const previewSummary = `Publish clip "${preflight.clip.title}" LIVE to ${input.targetPlatform} (Compliance ${preflight.compliance.score}/100)`;

    db.insert(approvalGates)
      .values({
        id: gateId,
        missionId: null,
        copilotThreadId: null,
        toolName: "publish_clip_live",
        toolArgsJson: {
          clipId,
          publishStatus: "published",
          targetPlatform: input.targetPlatform,
        },
        previewSummary,
        estCostUsd: 0,
        status: "pending",
        resolvedAt: null,
        createdAt: now,
      })
      .run();

    writeAuditLog({
      actor,
      action: "approval_gate_created",
      entityType: "approval_gate",
      entityId: gateId,
      status: "awaiting_approval",
      details: { toolName: "publish_clip_live", clipId, targetPlatform: input.targetPlatform, userId: userId ?? null },
    });

    return {
      status: "awaiting_approval",
      clip: preflight.clip,
      compliance: preflight.compliance,
      approvalGate: {
        id: gateId,
        toolName: "publish_clip_live",
        previewSummary,
        status: "pending",
      },
    };
  }

  const now = new Date().toISOString();
  db.update(clips)
    .set({
      publishStatus: "published",
      publishedAt: now,
      updatedAt: now,
    })
    .where(eq(clips.id, clipId))
    .run();

  writeAuditLog({
    actor,
    action: "clip_published_live",
    entityType: "clip",
    entityId: clipId,
    status: "executed",
    details: { targetPlatform: input.targetPlatform, approvedGateId: input.approvedGateId, userId: userId ?? null },
  });

  return {
    status: "published",
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!),
    compliance: preflight.compliance,
  };
}
