import crypto from "node:crypto";
import type { AuditActor, AuditStatus } from "../../../shared/types";
import { db as defaultDb, type ClipStudioDb } from "../../db/client";
import { auditLogs } from "../../db/schema";

export interface AuditEntryInput {
  actor: AuditActor;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  status: AuditStatus;
  details?: Record<string, unknown> | null;
}

export function writeAuditLog(
  entry: AuditEntryInput,
  dbInstance: ClipStudioDb = defaultDb
): void {
  const now = new Date().toISOString();
  dbInstance
    .insert(auditLogs)
    .values({
      id: `aud_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`,
      actor: entry.actor,
      action: entry.action,
      entityType: entry.entityType ?? null,
      entityId: entry.entityId ?? null,
      status: entry.status,
      detailsJson: entry.details ?? null,
      createdAt: now,
    })
    .run();
}
