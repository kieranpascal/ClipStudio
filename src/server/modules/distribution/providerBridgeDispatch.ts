import crypto from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import type {
  AuditActor,
  DistributionProviderType,
  ProviderDispatchResult,
  ProviderTestResult,
} from "../../../shared/types";
import { db } from "../../db/client";
import { approvalGates, clips, distributionProviders } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { getDecryptedVaultSecret } from "../auth/service";
import { assertPublicHttpsUrl, assertResolvedPublicHttpsUrl } from "../omnibus/ssrfGuard";
import { issuePocketCeoApprovalToken } from "../system/pocketCeoTokenService";
import { pickRelevantAdvisories } from "./providerBridgeCatalog";

export async function testDistributionProvider(
  id: string,
  opts?: { dryRun?: boolean },
  userId?: string
): Promise<ProviderTestResult> {
  const row = db.select().from(distributionProviders).where(eq(distributionProviders.id, id)).get();
  if (!row) throw new Error("PROVIDER_NOT_FOUND");

  const dryRun = opts?.dryRun !== false;
  const allowLocal = row.providerType === "postiz";
  const safeUrl = dryRun
    ? assertPublicHttpsUrl(row.baseUrl, { label: "Provider Base URL", allowPostizLocal: allowLocal })
    : await assertResolvedPublicHttpsUrl(row.baseUrl, { label: "Provider Base URL", allowPostizLocal: allowLocal });

  const hasVaultToken = Boolean(row.secretKeyRef && getDecryptedVaultSecret(row.secretKeyRef));
  const channels = Array.isArray(row.connectedChannelsJson) ? row.connectedChannelsJson : [];
  const advisories = pickRelevantAdvisories(channels);
  const now = new Date().toISOString();

  let reachable = true;
  let statusLabel = "ok_dry_run";
  let message = `Dry-run validated SSRF-safe ${row.providerType} adapter (${channels.length} channel(s) mapped).`;

  if (!dryRun) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(safeUrl, { method: "HEAD", signal: controller.signal });
      clearTimeout(timer);
      reachable = res.status < 500;
      statusLabel = reachable ? `http_${res.status}` : `http_${res.status}_err`;
      message = `Live probe returned HTTP ${res.status}.`;
    } catch (err) {
      reachable = false;
      statusLabel = "unreachable";
      message = err instanceof Error ? err.message : "Network probe failed.";
    }
  }

  db.update(distributionProviders)
    .set({ lastHealthCheckAt: now, lastStatus: statusLabel })
    .where(eq(distributionProviders.id, id))
    .run();

  writeAuditLog({
    actor: "user",
    action: "distribution_provider_tested",
    entityType: "distribution_provider",
    entityId: id,
    status: "executed",
    details: { dryRun, reachable, statusLabel, userId: userId ?? null },
  });

  return {
    providerId: row.id,
    providerType: row.providerType as DistributionProviderType,
    reachable,
    dryRun,
    hasVaultToken,
    checkedAt: now,
    statusLabel,
    advisories,
    message,
  };
}

export async function dispatchToDistributionProvider(
  id: string,
  input: {
    clipId?: string;
    title?: string;
    caption?: string;
    targetChannels?: string[];
    linkUrl?: string;
    dryRun?: boolean;
    approvedGateId?: string;
    gatePreVerified?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<ProviderDispatchResult> {
  const row = db.select().from(distributionProviders).where(eq(distributionProviders.id, id)).get();
  if (!row) throw new Error("PROVIDER_NOT_FOUND");

  const allowLocal = row.providerType === "postiz";
  const safeUrl = assertPublicHttpsUrl(row.baseUrl, {
    label: "Provider Base URL",
    allowPostizLocal: allowLocal,
  });

  const clip = input.clipId
    ? db.select().from(clips).where(eq(clips.id, input.clipId)).get()
    : null;
  const channels =
    input.targetChannels && input.targetChannels.length > 0
      ? input.targetChannels
      : Array.isArray(row.connectedChannelsJson)
        ? row.connectedChannelsJson.slice(0, 6)
        : [];
  const title = input.title?.trim() || clip?.title || "ClipStudio Omni-Channel Drop";
  const caption =
    input.caption?.trim() ||
    `${title} — Full breakdown & link in reply #1. #ad`;
  const advisories = pickRelevantAdvisories(channels);
  const now = new Date().toISOString();
  const dryRun = input.dryRun !== false;

  const payloadPreview: Record<string, unknown> = {
    adapter: row.providerType,
    endpoint: safeUrl,
    clipId: clip?.id ?? null,
    title,
    caption,
    targetChannels: channels,
    linkUrl: input.linkUrl ?? null,
    authMode: row.secretKeyRef ? "secrets_vault_encrypted" : "unsigned",
  };

  if (dryRun) {
    writeAuditLog({
      actor,
      action: "provider_dispatch_dry_run",
      entityType: "distribution_provider",
      entityId: row.id,
      status: "executed",
      details: { channels, clipId: clip?.id ?? null, userId: userId ?? null },
    });
    return {
      status: "dry_run_preview",
      providerId: row.id,
      providerType: row.providerType as DistributionProviderType,
      dryRun: true,
      targetChannels: channels,
      advisories,
      payloadPreview,
      dispatchedAt: now,
    };
  }

  const verifiedGate =
    input.gatePreVerified === true
      ? true
      : input.approvedGateId
        ? Boolean(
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
          )
        : false;

  if (!verifiedGate) {
    const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    const previewSummary = `Live external dispatch via ${row.label} (${row.providerType}) to ${channels.length} channel(s): "${title}".`;
    db.insert(approvalGates)
      .values({
        id: gateId,
        missionId: null,
        copilotThreadId: null,
        toolName: "dispatch_to_provider",
        toolArgsJson: {
          providerId: row.id,
          clipId: clip?.id ?? undefined,
          title,
          caption,
          targetChannels: channels,
          linkUrl: input.linkUrl ?? undefined,
          dryRun: false,
        },
        previewSummary,
        estCostUsd: 0,
        status: "pending",
        resolvedAt: null,
        createdAt: now,
      })
      .run();

    const tokenRec = issuePocketCeoApprovalToken({
      approvalGateId: gateId,
      commandText: previewSummary,
    });

    writeAuditLog({
      actor,
      action: "approval_gate_created",
      entityType: "approval_gate",
      entityId: gateId,
      status: "awaiting_approval",
      details: { providerId: row.id, channels, approveToken: tokenRec.tokenCode, userId: userId ?? null },
    });

    return {
      status: "awaiting_approval",
      providerId: row.id,
      providerType: row.providerType as DistributionProviderType,
      dryRun: false,
      targetChannels: channels,
      advisories,
      payloadPreview,
      approvalGate: {
        id: gateId,
        missionId: null,
        copilotThreadId: null,
        toolName: "dispatch_to_provider",
        toolArgs: { providerId: row.id, title, targetChannels: channels, dryRun: false },
        previewSummary,
        estCostUsd: 0,
        status: "pending",
        resolvedAt: null,
        createdAt: now,
      },
      approveToken: tokenRec.tokenCode,
      dispatchedAt: now,
    };
  }

  const resolvedUrl = await assertResolvedPublicHttpsUrl(safeUrl, {
    label: "Provider Base URL",
    allowPostizLocal: allowLocal,
  });
  const token = row.secretKeyRef ? getDecryptedVaultSecret(row.secretKeyRef) : null;
  const host = new URL(resolvedUrl).hostname;
  let httpStatus = 200;

  if (process.env.CLIPSTUDIO_OFFLINE_DISPATCH !== "true" && !host.endsWith(".example.com")) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(resolvedUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payloadPreview),
      signal: controller.signal,
    });
    clearTimeout(timer);
    httpStatus = res.status;
  }

  db.update(distributionProviders)
    .set({ lastStatus: `dispatched_${httpStatus}`, lastHealthCheckAt: now })
    .where(eq(distributionProviders.id, row.id))
    .run();

  writeAuditLog({
    actor,
    action: "provider_dispatch_live",
    entityType: "distribution_provider",
    entityId: row.id,
    status: "executed",
    details: { channels, httpStatus, approvedGateId: input.approvedGateId ?? null, userId: userId ?? null },
  });

  return {
    status: "dispatched",
    providerId: row.id,
    providerType: row.providerType as DistributionProviderType,
    dryRun: false,
    targetChannels: channels,
    advisories,
    payloadPreview,
    httpStatus,
    dispatchedAt: now,
  };
}
