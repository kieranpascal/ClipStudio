import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  RemoteBridgeState,
  RemoteCommandLogEntry,
  RemoteProviderId,
} from "../../../shared/types";
import { db } from "../../db/client";
import { approvalGates, attributionEvents, clips, workspaceConfig } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { getDecryptedVaultSecret, listVaultSecrets, upsertVaultSecret } from "../auth/service";
import { startMission } from "../brain/missionEngine";
import { resolveApprovalGate } from "../brain/service";
import { getDashboardSummary } from "../dashboard/service";
import { createAtomicSnapshot } from "./backupsService";
import { validateOutboundWebhookUrl } from "./webhookSafety";

const PROVIDER_SECRET_KEYS: Record<RemoteProviderId, string> = {
  discord: "DISCORD_WEBHOOK_URL",
  telegram: "TELEGRAM_WEBHOOK_URL",
  whatsapp: "WHATSAPP_WEBHOOK_URL",
};

interface StoredRemoteConfig {
  discordEnabled: boolean;
  telegramEnabled: boolean;
  whatsappEnabled: boolean;
  discordChannelName: string;
  alertOnMissionSuccess: boolean;
  alertOnRevenueSurge: boolean;
  roiSurgeThresholdPct: number;
  alertOnApprovalGates: boolean;
  commandHistory: RemoteCommandLogEntry[];
}

const DEFAULT_REMOTE_CFG: StoredRemoteConfig = {
  discordEnabled: true,
  telegramEnabled: false,
  whatsappEnabled: false,
  discordChannelName: "#ai-director-alerts",
  alertOnMissionSuccess: true,
  alertOnRevenueSurge: true,
  roiSurgeThresholdPct: 15,
  alertOnApprovalGates: true,
  commandHistory: [],
};

function readStoredConfig(): StoredRemoteConfig {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "remote_bridge"))
    .get();
  const raw = (row?.valueJson || {}) as Partial<StoredRemoteConfig>;
  return {
    ...DEFAULT_REMOTE_CFG,
    ...raw,
    commandHistory: Array.isArray(raw.commandHistory) ? raw.commandHistory.slice(0, 30) : [],
  };
}

function saveStoredConfig(cfg: StoredRemoteConfig): void {
  const now = new Date().toISOString();
  db.insert(workspaceConfig)
    .values({ key: "remote_bridge", valueJson: cfg, updatedAt: now })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: { valueJson: cfg, updatedAt: now },
    })
    .run();
}

export function getRemoteBridgeState(): RemoteBridgeState {
  const cfg = readStoredConfig();
  const secrets = listVaultSecrets();
  const byKey = new Map(secrets.map((s) => [s.keyName, s.maskedPreview]));

  return {
    ...cfg,
    webhooksConfigured: {
      discord: byKey.has(PROVIDER_SECRET_KEYS.discord),
      telegram: byKey.has(PROVIDER_SECRET_KEYS.telegram),
      whatsapp: byKey.has(PROVIDER_SECRET_KEYS.whatsapp),
    },
    webhookPreviews: {
      discord: byKey.get(PROVIDER_SECRET_KEYS.discord) ?? null,
      telegram: byKey.get(PROVIDER_SECRET_KEYS.telegram) ?? null,
      whatsapp: byKey.get(PROVIDER_SECRET_KEYS.whatsapp) ?? null,
    },
  };
}

export function saveRemoteWebhook(
  provider: RemoteProviderId,
  rawUrl: string,
  userId?: string
): { ok: true; state: RemoteBridgeState } | { ok: false; error: string } {
  const check = validateOutboundWebhookUrl(provider, rawUrl);
  if (!check.ok) {
    return { ok: false, error: check.error };
  }

  upsertVaultSecret(PROVIDER_SECRET_KEYS[provider], check.normalizedUrl, userId);
  writeAuditLog({
    actor: "user",
    action: "remote_webhook_saved",
    entityType: "remote_bridge",
    entityId: provider,
    status: "executed",
    details: { provider, userId: userId ?? null },
  });

  return { ok: true, state: getRemoteBridgeState() };
}

export function updateRemoteBridgeConfig(
  patch: Partial<Omit<StoredRemoteConfig, "commandHistory">>,
  userId?: string
): RemoteBridgeState {
  const current = readStoredConfig();
  const next: StoredRemoteConfig = { ...current, ...patch };
  saveStoredConfig(next);
  writeAuditLog({
    actor: "user",
    action: "remote_bridge_config_updated",
    entityType: "workspace_config",
    entityId: "remote_bridge",
    status: "executed",
    details: { userId: userId ?? null },
  });
  return getRemoteBridgeState();
}

export async function dispatchRemoteSlashCommand(
  input: { platform: RemoteProviderId; command: string },
  userId?: string
): Promise<{ entry: RemoteCommandLogEntry; data?: unknown; state: RemoteBridgeState }> {
  const rawCmd = input.command.trim();
  const [head, ...rest] = rawCmd.split(/\s+/);
  const cmd = head.toLowerCase();
  const argText = rest.join(" ").trim();

  let status: RemoteCommandLogEntry["status"] = "executed";
  let summary = "";
  let data: unknown = null;

  if (cmd === "/status") {
    const dash = await getDashboardSummary("live");
    const pendingCount = dash.command.actionInbox.pendingApprovals.length;
    const liveRev = dash.money.evergreen.realRevenueUsd + dash.money.quickTrendAndBounties.realRevenueUsd;
    summary = `Studio Live: ${dash.pipeline.clips.length} clips, ${pendingCount} pending ASK gate(s), $${liveRev.toFixed(2)} live revenue.`;
    data = { clips: dash.pipeline.clips.length, pendingApprovals: pendingCount, kpis: dash.command.kpis };
  } else if (cmd === "/roi") {
    const events = db.select().from(attributionEvents).all().filter((e) => !e.isSimulated);
    const totalRev = events.reduce((s, e) => s + e.amountUsd, 0);
    summary = `Real SQLite ROI Ledger: $${totalRev.toFixed(2)} across ${events.length} live attribution event(s).`;
    data = { totalRevenueUsd: totalRev, eventCount: events.length };
  } else if (cmd === "/top10") {
    const top = db
      .select()
      .from(clips)
      .orderBy(desc(clips.views))
      .limit(10)
      .all()
      .map((c) => ({ id: c.id, title: c.title, views: c.views, status: c.publishStatus }));
    summary = `Fetched top ${top.length} clip(s) by view velocity.`;
    data = { clips: top };
  } else if (cmd === "/backup") {
    const snap = createAtomicSnapshot({ notes: `Remote ${input.platform} /backup` }, "remote_bot", userId);
    summary = `Created verified SQLite snapshot ${snap.manifest.id} (${snap.manifest.sizeBytes} bytes, integrity=${snap.integrityCheck}).`;
    data = snap;
  } else if (cmd === "/mission") {
    const prompt = argText || "Daily viral short-form mission from Remote Ops";
    const res = await startMission(
      { prompt, nicheFocus: "tech-ai", autonomyMode: "approval-gates", autoStart: true },
      userId
    );
    status = res.pausedAtGate ? "awaiting_approval" : "executed";
    summary = `Mission ${res.mission.id} started (autonomy=approval-gates); stages=[${res.executedStages.join(", ")}]${res.pausedAtGate ? `; paused at ASK gate ${res.pausedAtGate.id}` : ""}.`;
    data = res;
  } else if (cmd === "/approve") {
    const pending = db
      .select()
      .from(approvalGates)
      .where(eq(approvalGates.status, "pending"))
      .orderBy(desc(approvalGates.createdAt))
      .all();

    if (!argText) {
      summary = `${pending.length} pending ASK gate(s). Pass /approve <gateId> to approve explicitly.`;
      data = { pendingGates: pending.map((g) => ({ id: g.id, toolName: g.toolName, previewSummary: g.previewSummary })) };
    } else {
      const resolved = await resolveApprovalGate(argText, { action: "approve", note: `Approved via ${input.platform}` }, userId);
      if ("error" in resolved) {
        status = "failed";
        summary = `Gate "${argText}" ${resolved.error.toLowerCase()}.`;
      } else {
        summary = `Approved & executed gate ${argText}: ${resolved.execution?.summary || "done"}.`;
        data = resolved;
      }
    }
  } else {
    status = "failed";
    summary = `Unknown slash command "${cmd}". Supported: /status, /roi, /top10, /mission <prompt>, /approve [gateId], /backup.`;
  }

  const entry: RemoteCommandLogEntry = {
    id: `rcmd_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
    platform: input.platform,
    command: rawCmd,
    status,
    summary,
    createdAt: new Date().toISOString(),
  };

  const cfg = readStoredConfig();
  cfg.commandHistory = [entry, ...cfg.commandHistory].slice(0, 30);
  saveStoredConfig(cfg);

  writeAuditLog({
    actor: "remote_bot" as AuditActor,
    action: "remote_slash_command",
    entityType: "remote_bridge",
    entityId: input.platform,
    status: status === "failed" ? "failed" : status === "awaiting_approval" ? "awaiting_approval" : "executed",
    details: { command: rawCmd, summary, userId: userId ?? null },
  });

  return { entry, data, state: getRemoteBridgeState() };
}

export async function dispatchRemoteAlert(
  input: {
    provider: RemoteProviderId;
    alertType: "mission-success" | "roi-surge" | "approval-gate";
    customNote?: string;
    dryRun: boolean;
  },
  userId?: string
): Promise<{ delivered: boolean; preview: string; note: string }> {
  const cfg = readStoredConfig();
  const preview = `[ClipStudio V2 · ${input.alertType.toUpperCase()}] ${input.customNote || `Alert routed to ${cfg.discordChannelName}`}`;
  const rawWebhook = getDecryptedVaultSecret(PROVIDER_SECRET_KEYS[input.provider]);

  if (input.dryRun || !rawWebhook) {
    return {
      delivered: false,
      preview,
      note: rawWebhook
        ? "Dry-run preview completed (no outbound HTTP call sent)."
        : `Preview logged (no ${input.provider} webhook stored in Secrets Vault yet).`,
    };
  }

  const check = validateOutboundWebhookUrl(input.provider, rawWebhook);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const body =
    input.provider === "discord"
      ? { content: preview }
      : input.provider === "telegram"
        ? { text: preview }
        : { messaging_product: "whatsapp", text: { body: preview } };

  const resp = await fetch(check.normalizedUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });

  writeAuditLog({
    actor: "remote_bot",
    action: "remote_alert_dispatched",
    entityType: "remote_bridge",
    entityId: input.provider,
    status: resp.ok ? "executed" : "failed",
    details: { alertType: input.alertType, httpStatus: resp.status, userId: userId ?? null },
  });

  return {
    delivered: resp.ok,
    preview,
    note: resp.ok ? `Delivered outbound alert (${resp.status}).` : `Webhook responded HTTP ${resp.status}.`,
  };
}
