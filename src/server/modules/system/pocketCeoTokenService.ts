import crypto from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import type {
  OpsDigestDispatchResponse,
  PocketCeoApprovalTokenRecord,
  PocketCeoResolveTokenResponse,
  PocketCeoTokenStatus,
} from "../../../shared/types";
import { db } from "../../db/client";
import { approvalGates, pocketCeoApprovalTokens } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { getDecryptedVaultSecret } from "../auth/service";
import { resolveApprovalGate } from "../brain/service";
import { getNetMarginLedger } from "./netMarginLedgerService";
import { validateOutboundWebhookUrl } from "./webhookSafety";

const DIGEST_SECRET_KEYS = {
  discord: "DISCORD_WEBHOOK_URL",
  telegram: "TELEGRAM_WEBHOOK_URL",
} as const;

function mapTokenRow(
  row: typeof pocketCeoApprovalTokens.$inferSelect,
  gate?: typeof approvalGates.$inferSelect
): PocketCeoApprovalTokenRecord {
  return {
    id: row.id,
    tokenCode: row.tokenCode,
    approvalGateId: row.approvalGateId,
    commandText: row.commandText,
    status: row.status as PocketCeoTokenStatus,
    expiresAt: row.expiresAt,
    resolvedAt: row.resolvedAt,
    createdAt: row.createdAt,
    toolName: gate?.toolName,
    previewSummary: gate?.previewSummary,
    gateStatus: gate?.status,
  };
}

function expireStaleTokens(): void {
  const now = new Date().toISOString();
  const pendingRows = db
    .select()
    .from(pocketCeoApprovalTokens)
    .where(eq(pocketCeoApprovalTokens.status, "pending"))
    .all();

  for (const row of pendingRows) {
    if (row.expiresAt <= now) {
      db.update(pocketCeoApprovalTokens)
        .set({ status: "expired", resolvedAt: now })
        .where(eq(pocketCeoApprovalTokens.id, row.id))
        .run();
    }
  }
}

export function issuePocketCeoApprovalToken(input: {
  approvalGateId: string;
  commandText: string;
  ttlHours?: number;
}): PocketCeoApprovalTokenRecord {
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const ttlHours = input.ttlHours ?? 24;
  const expiresAt = new Date(nowMs + ttlHours * 3600_000).toISOString();
  const tokenCode = `APR-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const id = `pct_${nowMs.toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  db.insert(pocketCeoApprovalTokens)
    .values({
      id,
      tokenCode,
      approvalGateId: input.approvalGateId,
      commandText: input.commandText.slice(0, 500),
      status: "pending",
      expiresAt,
      resolvedAt: null,
      createdAt: now,
    })
    .run();

  const gate = db
    .select()
    .from(approvalGates)
    .where(eq(approvalGates.id, input.approvalGateId))
    .get();
  if (gate) {
    db.update(approvalGates)
      .set({
        toolArgsJson: { ...(gate.toolArgsJson || {}), pocketApproveToken: tokenCode },
      })
      .where(eq(approvalGates.id, gate.id))
      .run();
  }

  const created = db
    .select()
    .from(pocketCeoApprovalTokens)
    .where(eq(pocketCeoApprovalTokens.id, id))
    .get()!;
  return mapTokenRow(created, gate);
}

export function listPocketCeoTokens(limit = 30): PocketCeoApprovalTokenRecord[] {
  expireStaleTokens();
  const rows = db
    .select()
    .from(pocketCeoApprovalTokens)
    .orderBy(desc(pocketCeoApprovalTokens.createdAt))
    .limit(limit)
    .all();

  const gates = db.select().from(approvalGates).all();
  const gateMap = new Map(gates.map((g) => [g.id, g]));
  return rows.map((r) => mapTokenRow(r, gateMap.get(r.approvalGateId)));
}

export async function resolvePocketCeoToken(
  input: {
    tokenCode: string;
    decision: "approve" | "reject";
    note?: string;
  },
  userId?: string
): Promise<
  | { ok: true; data: PocketCeoResolveTokenResponse }
  | { ok: false; status: 400 | 404 | 409; code: string; message: string }
> {
  expireStaleTokens();
  const normalized = input.tokenCode.trim().toUpperCase();
  const row = db
    .select()
    .from(pocketCeoApprovalTokens)
    .where(eq(pocketCeoApprovalTokens.tokenCode, normalized))
    .get();

  if (!row) {
    return {
      ok: false,
      status: 404,
      code: "TOKEN_NOT_FOUND",
      message: `No Pocket CEO token found matching "${normalized}".`,
    };
  }

  if (row.status === "expired" || row.expiresAt <= new Date().toISOString()) {
    if (row.status !== "expired") {
      db.update(pocketCeoApprovalTokens)
        .set({ status: "expired", resolvedAt: new Date().toISOString() })
        .where(eq(pocketCeoApprovalTokens.id, row.id))
        .run();
    }
    return {
      ok: false,
      status: 400,
      code: "TOKEN_EXPIRED",
      message: `Pocket CEO token "${normalized}" has expired (24h TTL exceeded).`,
    };
  }

  if (row.status !== "pending") {
    return {
      ok: false,
      status: 409,
      code: "TOKEN_ALREADY_RESOLVED",
      message: `Pocket CEO token "${normalized}" was already ${row.status} and cannot be replayed.`,
    };
  }

  const resolved = await resolveApprovalGate(
    row.approvalGateId,
    {
      action: input.decision,
      note: input.note || `Pocket CEO 1-tap ${input.decision} (${normalized})`,
    },
    userId
  );

  if ("error" in resolved) {
    if (resolved.error === "ALREADY_RESOLVED") {
      const gateRow = db
        .select()
        .from(approvalGates)
        .where(eq(approvalGates.id, row.approvalGateId))
        .get();
      const mappedStatus: PocketCeoTokenStatus =
        gateRow?.status === "rejected" ? "rejected" : "approved";
      db.update(pocketCeoApprovalTokens)
        .set({ status: mappedStatus, resolvedAt: new Date().toISOString() })
        .where(eq(pocketCeoApprovalTokens.id, row.id))
        .run();
      return {
        ok: false,
        status: 409,
        code: "TOKEN_ALREADY_RESOLVED",
        message: `Linked ASK gate ${row.approvalGateId} is already resolved.`,
      };
    }
    return {
      ok: false,
      status: 404,
      code: "GATE_NOT_FOUND",
      message: `Linked ASK gate ${row.approvalGateId} no longer exists.`,
    };
  }

  const now = new Date().toISOString();
  const nextStatus: PocketCeoTokenStatus =
    input.decision === "approve" ? "approved" : "rejected";
  db.update(pocketCeoApprovalTokens)
    .set({ status: nextStatus, resolvedAt: now })
    .where(eq(pocketCeoApprovalTokens.id, row.id))
    .run();

  const updatedRow = db
    .select()
    .from(pocketCeoApprovalTokens)
    .where(eq(pocketCeoApprovalTokens.id, row.id))
    .get()!;

  const summary =
    input.decision === "approve"
      ? `Approved ${normalized} -> executed ${resolved.gate.toolName}: ${resolved.execution?.summary || "done"}`
      : `Rejected ${normalized} (${resolved.gate.toolName}).`;

  writeAuditLog({
    actor: "remote_bot",
    action: "pocket_ceo_token_resolved",
    entityType: "pocket_ceo_approval_token",
    entityId: normalized,
    status: nextStatus,
    details: {
      approvalGateId: row.approvalGateId,
      decision: input.decision,
      toolName: resolved.gate.toolName,
      userId: userId ?? null,
    },
  });

  return {
    ok: true,
    data: {
      token: mapTokenRow(updatedRow, {
        id: resolved.gate.id,
        missionId: resolved.gate.missionId,
        copilotThreadId: resolved.gate.copilotThreadId,
        toolName: resolved.gate.toolName,
        toolArgsJson: resolved.gate.toolArgs,
        previewSummary: resolved.gate.previewSummary,
        estCostUsd: resolved.gate.estCostUsd,
        status: resolved.gate.status,
        resolvedAt: resolved.gate.resolvedAt,
        createdAt: resolved.gate.createdAt,
      }),
      gate: resolved.gate,
      execution: resolved.execution,
      summary,
    },
  };
}

export async function dispatchOpsSentinelDigest(
  input: {
    provider: "discord" | "telegram";
    dryRun?: boolean;
    customNote?: string;
    approvedGateId?: string;
  },
  userId?: string
): Promise<OpsDigestDispatchResponse> {
  const { getDailyOpsSentinelDigest } = await import("./pocketCeoService");
  const digest = getDailyOpsSentinelDigest();
  const margin = getNetMarginLedger({ days: 30 });
  const pendingTokens = listPocketCeoTokens(10).filter((t) => t.status === "pending");

  const preview = [
    `[ClipStudio V2 Ops Digest · ${input.provider.toUpperCase()}]`,
    `7d Rev $${digest.live7dRevenueUsd.toFixed(2)} | 30d Net Profit $${margin.summary.totalNetProfitUsd.toFixed(2)} (${margin.summary.overallNetMarginPct}%)`,
    `Pending ASK Gates: ${digest.pendingApprovalGatesCount} (${pendingTokens.map((t) => t.tokenCode).join(", ") || "none"})`,
    `Active Cascades: ${digest.activeCascadesCount} | Sentinel Throttled: ${digest.sentinelThrottledCount} | Watchdog Alerts: ${digest.watchdogAlertsCount}`,
    input.customNote ? `Note: ${input.customNote}` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  const dryRun = input.dryRun !== false;
  if (dryRun) {
    writeAuditLog({
      actor: "remote_bot",
      action: "ops_digest_dry_run",
      entityType: "remote_bridge",
      entityId: input.provider,
      status: "executed",
      details: { preview, userId: userId ?? null },
    });
    return {
      provider: input.provider,
      dryRun: true,
      delivered: false,
      status: "dry_run",
      preview,
      note: "Dry-run digest preview generated (zero outbound webhook call sent).",
    };
  }

  const rawWebhook = getDecryptedVaultSecret(DIGEST_SECRET_KEYS[input.provider]);
  if (!rawWebhook) {
    return {
      provider: input.provider,
      dryRun: false,
      delivered: false,
      status: "failed",
      preview,
      note: `No ${input.provider} webhook configured in Encrypted Secrets Vault.`,
    };
  }

  const check = validateOutboundWebhookUrl(input.provider, rawWebhook);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const gateApproved = Boolean(
    input.approvedGateId &&
      db
        .select()
        .from(approvalGates)
        .where(
          and(
            eq(approvalGates.id, input.approvedGateId),
            inArray(approvalGates.status, ["approved", "edited_approved"])
          )
        )
        .get()
  );

  if (!gateApproved) {
    const now = new Date().toISOString();
    const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    const previewSummary = `Send live Ops Sentinel Digest to ${input.provider.toUpperCase()} webhook`;
    db.insert(approvalGates)
      .values({
        id: gateId,
        missionId: null,
        copilotThreadId: null,
        toolName: "dispatch_ops_digest",
        toolArgsJson: { provider: input.provider, customNote: input.customNote ?? null },
        previewSummary,
        estCostUsd: 0,
        status: "pending",
        resolvedAt: null,
        createdAt: now,
      })
      .run();

    const token = issuePocketCeoApprovalToken({
      approvalGateId: gateId,
      commandText: `dispatch ops digest to ${input.provider}`,
    });

    return {
      provider: input.provider,
      dryRun: false,
      delivered: false,
      status: "awaiting_approval",
      preview,
      note: `Server-side ASK gate ${gateId} opened (${token.tokenCode}) before live webhook dispatch.`,
      approvalGate: {
        id: gateId,
        toolName: "dispatch_ops_digest",
        previewSummary,
        status: "pending",
      },
      approveToken: token.tokenCode,
    };
  }

  const body =
    input.provider === "discord" ? { content: preview } : { text: preview };
  const resp = await fetch(check.normalizedUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });

  writeAuditLog({
    actor: "remote_bot",
    action: "ops_digest_dispatched",
    entityType: "remote_bridge",
    entityId: input.provider,
    status: resp.ok ? "executed" : "failed",
    details: { httpStatus: resp.status, userId: userId ?? null },
  });

  return {
    provider: input.provider,
    dryRun: false,
    delivered: resp.ok,
    status: resp.ok ? "delivered" : "failed",
    preview,
    note: resp.ok
      ? `Delivered Ops Sentinel Digest (${resp.status}).`
      : `Webhook responded HTTP ${resp.status}.`,
  };
}
