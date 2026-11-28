import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  DistributionProviderRecord,
  DistributionProviderType,
} from "../../../shared/types";
import { db } from "../../db/client";
import { distributionProviders } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import {
  deleteVaultSecret,
  listVaultSecrets,
  upsertVaultSecret,
} from "../auth/service";
import { assertPublicHttpsUrl } from "../omnibus/ssrfGuard";
import {
  PLATFORM_2026_ADVISORIES,
  PROVIDER_CATALOG,
  getProviderCatalogItem,
} from "./providerBridgeCatalog";

export {
  dispatchToDistributionProvider,
  testDistributionProvider,
} from "./providerBridgeDispatch";

function mapProviderRow(
  row: typeof distributionProviders.$inferSelect,
  vaultKeys: Map<string, string>
): DistributionProviderRecord {
  const masked = row.secretKeyRef ? (vaultKeys.get(row.secretKeyRef) ?? null) : null;
  return {
    id: row.id,
    providerType: row.providerType as DistributionProviderType,
    label: row.label,
    baseUrl: row.baseUrl,
    secretKeyRef: row.secretKeyRef ?? null,
    hasVaultToken: Boolean(masked),
    maskedTokenPreview: masked,
    connectedChannels: Array.isArray(row.connectedChannelsJson) ? row.connectedChannelsJson : [],
    active: Boolean(row.active),
    lastHealthCheckAt: row.lastHealthCheckAt ?? null,
    lastStatus: row.lastStatus,
    createdAt: row.createdAt,
  };
}

export function listDistributionProviders() {
  const rows = db
    .select()
    .from(distributionProviders)
    .orderBy(desc(distributionProviders.createdAt))
    .all();
  const vaultMap = new Map(listVaultSecrets().map((s) => [s.keyName, s.maskedPreview]));
  return {
    providers: rows.map((r) => mapProviderRow(r, vaultMap)),
    catalog: PROVIDER_CATALOG,
    advisories: PLATFORM_2026_ADVISORIES,
  };
}

export function createDistributionProvider(
  input: {
    providerType: DistributionProviderType;
    label: string;
    baseUrl: string;
    apiToken?: string;
    connectedChannels?: string[];
    active?: boolean;
  },
  userId?: string
): DistributionProviderRecord {
  const safeBaseUrl = assertPublicHttpsUrl(input.baseUrl, {
    label: "Provider Base URL",
    allowPostizLocal: input.providerType === "postiz",
  });
  const now = new Date().toISOString();
  const id = `dp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const catalog = getProviderCatalogItem(input.providerType);
  const channels =
    input.connectedChannels && input.connectedChannels.length > 0
      ? input.connectedChannels
      : catalog.defaultChannels;

  let secretKeyRef: string | null = null;
  if (input.apiToken?.trim()) {
    secretKeyRef = `DIST_PROVIDER_${id.toUpperCase()}`;
    upsertVaultSecret(secretKeyRef, input.apiToken.trim(), userId);
  }

  db.insert(distributionProviders)
    .values({
      id,
      providerType: input.providerType,
      label: input.label.trim(),
      baseUrl: safeBaseUrl,
      secretKeyRef,
      connectedChannelsJson: channels,
      active: input.active ?? true,
      lastHealthCheckAt: null,
      lastStatus: "configured",
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "distribution_provider_created",
    entityType: "distribution_provider",
    entityId: id,
    status: "executed",
    details: { providerType: input.providerType, channelsCount: channels.length, userId: userId ?? null },
  });

  const row = db.select().from(distributionProviders).where(eq(distributionProviders.id, id)).get()!;
  const vaultMap = new Map(listVaultSecrets().map((s) => [s.keyName, s.maskedPreview]));
  return mapProviderRow(row, vaultMap);
}

export function updateDistributionProvider(
  id: string,
  patch: {
    label?: string;
    baseUrl?: string;
    apiToken?: string;
    connectedChannels?: string[];
    active?: boolean;
  },
  userId?: string
): DistributionProviderRecord | null {
  const existing = db.select().from(distributionProviders).where(eq(distributionProviders.id, id)).get();
  if (!existing) return null;

  const nextBaseUrl = patch.baseUrl
    ? assertPublicHttpsUrl(patch.baseUrl, {
        label: "Provider Base URL",
        allowPostizLocal: existing.providerType === "postiz",
      })
    : existing.baseUrl;

  let secretKeyRef = existing.secretKeyRef;
  if (patch.apiToken?.trim()) {
    secretKeyRef = secretKeyRef || `DIST_PROVIDER_${id.toUpperCase()}`;
    upsertVaultSecret(secretKeyRef, patch.apiToken.trim(), userId);
  }

  db.update(distributionProviders)
    .set({
      label: patch.label?.trim() || existing.label,
      baseUrl: nextBaseUrl,
      secretKeyRef,
      connectedChannelsJson: patch.connectedChannels ?? existing.connectedChannelsJson,
      active: patch.active ?? existing.active,
    })
    .where(eq(distributionProviders.id, id))
    .run();

  writeAuditLog({
    actor: "user",
    action: "distribution_provider_updated",
    entityType: "distribution_provider",
    entityId: id,
    status: "executed",
    details: { userId: userId ?? null },
  });

  const updated = db.select().from(distributionProviders).where(eq(distributionProviders.id, id)).get()!;
  const vaultMap = new Map(listVaultSecrets().map((s) => [s.keyName, s.maskedPreview]));
  return mapProviderRow(updated, vaultMap);
}

export function deleteDistributionProvider(id: string, userId?: string): boolean {
  const existing = db.select().from(distributionProviders).where(eq(distributionProviders.id, id)).get();
  if (!existing) return false;
  if (existing.secretKeyRef) {
    deleteVaultSecret(existing.secretKeyRef, userId);
  }
  db.delete(distributionProviders).where(eq(distributionProviders.id, id)).run();
  writeAuditLog({
    actor: "user",
    action: "distribution_provider_deleted",
    entityType: "distribution_provider",
    entityId: id,
    status: "executed",
    details: { providerType: existing.providerType, userId: userId ?? null },
  });
  return true;
}
