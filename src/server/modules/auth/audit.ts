import crypto from "node:crypto";
import type { AuditActor, AuditStatus } from "../../../shared/types";
import { db as defaultDb, type ClipStudioDb } from "../../db/client";
import { auditLogs } from "../../db/schema";

const SAFE_AUDIT_KEYS = new Set([
  "approvetoken",
  "tokencode",
  "hasvaulttoken",
  "maskedpreview",
  "maskedtokenpreview",
  "tokencount",
  "secretkeyref",
]);

const SENSITIVE_KEY_RE =
  /password|secret|apikey|api_key|authorization|cookie|ciphertext|privatekey|passphrase/i;

const SECRET_VALUE_RE = /^(?:sk[-_][a-zA-Z0-9_-]{6,}|cs2_[a-zA-Z0-9_-]{8,}|Bearer\s+\S+)/i;

function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (SAFE_AUDIT_KEYS.has(lower)) return false;
  if (SENSITIVE_KEY_RE.test(key)) return true;
  return lower.endsWith("token") && lower !== "reviewtoken";
}

function redactAuditValue(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return value;
  if (typeof value === "string") {
    return SECRET_VALUE_RE.test(value.trim()) ? "[REDACTED]" : value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactAuditValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = isSensitiveKey(k) ? "[REDACTED]" : redactAuditValue(v, depth + 1);
    }
    return out;
  }
  return value;
}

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
  const safeDetails = entry.details
    ? (redactAuditValue(entry.details) as Record<string, unknown>)
    : null;
  dbInstance
    .insert(auditLogs)
    .values({
      id: `aud_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`,
      actor: entry.actor,
      action: entry.action,
      entityType: entry.entityType ?? null,
      entityId: entry.entityId ?? null,
      status: entry.status,
      detailsJson: safeDetails,
      createdAt: now,
    })
    .run();
}
