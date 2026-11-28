import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  UgcClientStatus,
  UgcCreativePackRecord,
  UgcCreativeSlotItem,
} from "../../../shared/types";
import { db } from "../../db/client";
import { ugcCreativePacks } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

function buildDefaultHooks(brandName: string, platform: string): UgcCreativeSlotItem[] {
  return [
    {
      id: "hook_1",
      label: "Hook 1 · Pattern Interrupt",
      angle: "Pain / Speed",
      text: `Stop doing this manually — ${brandName} saved me 6 hours/week on ${platform}.`,
    },
    {
      id: "hook_2",
      label: "Hook 2 · Proof Receipt",
      angle: "Result First",
      text: `Here is the exact 30-second workflow ${brandName} used to turn one take into 12 ad creatives.`,
    },
    {
      id: "hook_3",
      label: "Hook 3 · Myth Bust",
      angle: "Contrarian",
      text: `Everyone thinks you need an agency for ${brandName} — watch this $0 setup instead.`,
    },
  ];
}

function buildDefaultBodies(brandName: string): UgcCreativeSlotItem[] {
  return [
    {
      id: "body_1",
      label: "Body 1 · Over-the-Shoulder Demo",
      text: `Walkthrough of ${brandName} in action showing real before/after speed and clean output.`,
    },
    {
      id: "body_2",
      label: "Body 2 · Founder / User Proof",
      text: `Side-by-side ROI breakdown comparing old manual workflow vs ${brandName} automation.`,
    },
  ];
}

function buildDefaultCtas(brandName: string): UgcCreativeSlotItem[] {
  return [
    {
      id: "cta_1",
      label: "CTA 1 · Direct Offer Link",
      text: `Tap below to test ${brandName} free today (#ad).`,
    },
    {
      id: "cta_2",
      label: "CTA 2 · Comment Keyword DM",
      text: `Comment KIT and I will send the ${brandName} starter setup (#ad).`,
    },
  ];
}

function mapRow(row: typeof ugcCreativePacks.$inferSelect): UgcCreativePackRecord {
  const hooks = Array.isArray(row.hooksJson) ? row.hooksJson : [];
  const bodies = Array.isArray(row.bodiesJson) ? row.bodiesJson : [];
  const ctas = Array.isArray(row.ctasJson) ? row.ctasJson : [];
  const permutationsCount = Math.max(1, hooks.length * bodies.length * ctas.length);

  const nowMs = Date.now();
  const expMs = Date.parse(row.expiresAt);
  const daysUntilExpiry = Number.isFinite(expMs)
    ? Math.ceil((expMs - nowMs) / 86_400_000)
    : 365;
  const expiryAlertLevel: UgcCreativePackRecord["expiryAlertLevel"] =
    daysUntilExpiry <= 0 ? "expired" : daysUntilExpiry <= 14 ? "expiring_soon" : "ok";

  return {
    id: row.id,
    clipId: row.clipId ?? null,
    brandName: row.brandName,
    targetPlatform: row.targetPlatform,
    reviewToken: row.reviewToken,
    hooks,
    bodies,
    ctas,
    usageRightsDays: row.usageRightsDays,
    whitelistingFeeUsd: row.whitelistingFeeUsd,
    buyoutTotalUsd: row.buyoutTotalUsd,
    expiresAt: row.expiresAt,
    clientStatus: (expiryAlertLevel === "expired" ? "expired" : row.clientStatus) as UgcClientStatus,
    permutationsCount,
    daysUntilExpiry,
    expiryAlertLevel,
    reviewUrl: `/ugc/${row.reviewToken}`,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listUgcCreativePacks(): UgcCreativePackRecord[] {
  return db
    .select()
    .from(ugcCreativePacks)
    .orderBy(desc(ugcCreativePacks.createdAt))
    .all()
    .map(mapRow);
}

export function findUgcCreativePackByToken(token: string): UgcCreativePackRecord | null {
  const clean = token.trim();
  if (!clean) return null;
  const row = db
    .select()
    .from(ugcCreativePacks)
    .where(eq(ugcCreativePacks.reviewToken, clean))
    .get();
  return row ? mapRow(row) : null;
}

export function createUgcCreativePack(
  input: {
    clipId?: string;
    brandName: string;
    targetPlatform?: string;
    usageRightsDays?: 30 | 90 | 365 | 0;
    whitelistingFeeUsd?: number;
    buyoutTotalUsd?: number;
    hooks?: UgcCreativeSlotItem[];
    bodies?: UgcCreativeSlotItem[];
    ctas?: UgcCreativeSlotItem[];
  },
  actor: AuditActor = "user",
  userId?: string
): UgcCreativePackRecord {
  const now = new Date().toISOString();
  const id = `ugcp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const reviewToken = `ugc_${crypto.randomBytes(6).toString("hex")}`;
  const platform = input.targetPlatform || "TikTok";
  const rightsDays = input.usageRightsDays ?? 90;
  const expiresAt =
    rightsDays === 0
      ? "2099-12-31T00:00:00.000Z"
      : new Date(Date.now() + rightsDays * 86_400_000).toISOString();

  db.insert(ugcCreativePacks)
    .values({
      id,
      clipId: input.clipId ?? null,
      brandName: input.brandName,
      targetPlatform: platform,
      reviewToken,
      hooksJson: input.hooks?.length ? input.hooks : buildDefaultHooks(input.brandName, platform),
      bodiesJson: input.bodies?.length ? input.bodies : buildDefaultBodies(input.brandName),
      ctasJson: input.ctas?.length ? input.ctas : buildDefaultCtas(input.brandName),
      usageRightsDays: rightsDays,
      whitelistingFeeUsd: input.whitelistingFeeUsd ?? 350,
      buyoutTotalUsd: input.buyoutTotalUsd ?? 1500,
      expiresAt,
      clientStatus: "pending_review",
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const created = db.select().from(ugcCreativePacks).where(eq(ugcCreativePacks.id, id)).get()!;
  writeAuditLog({
    actor,
    action: "ugc_creative_pack_created",
    entityType: "ugc_creative_pack",
    entityId: id,
    status: "executed",
    details: { brandName: input.brandName, targetPlatform: platform, rightsDays, userId: userId ?? null },
  });
  return mapRow(created);
}

export function updateUgcCreativePack(
  packId: string,
  patch: {
    brandName?: string;
    targetPlatform?: string;
    usageRightsDays?: 30 | 90 | 365 | 0;
    whitelistingFeeUsd?: number;
    buyoutTotalUsd?: number;
    clientStatus?: UgcClientStatus;
    hooks?: UgcCreativeSlotItem[];
    bodies?: UgcCreativeSlotItem[];
    ctas?: UgcCreativeSlotItem[];
  },
  actor: AuditActor = "user",
  userId?: string
): UgcCreativePackRecord | null {
  const existing = db.select().from(ugcCreativePacks).where(eq(ugcCreativePacks.id, packId)).get();
  if (!existing) return null;

  const now = new Date().toISOString();
  const nextDays = patch.usageRightsDays ?? existing.usageRightsDays;
  const expiresAt =
    patch.usageRightsDays !== undefined
      ? nextDays === 0
        ? "2099-12-31T00:00:00.000Z"
        : new Date(Date.now() + nextDays * 86_400_000).toISOString()
      : existing.expiresAt;

  db.update(ugcCreativePacks)
    .set({
      brandName: patch.brandName ?? existing.brandName,
      targetPlatform: patch.targetPlatform ?? existing.targetPlatform,
      usageRightsDays: nextDays,
      whitelistingFeeUsd: patch.whitelistingFeeUsd ?? existing.whitelistingFeeUsd,
      buyoutTotalUsd: patch.buyoutTotalUsd ?? existing.buyoutTotalUsd,
      clientStatus: patch.clientStatus ?? existing.clientStatus,
      hooksJson: patch.hooks ?? existing.hooksJson,
      bodiesJson: patch.bodies ?? existing.bodiesJson,
      ctasJson: patch.ctas ?? existing.ctasJson,
      expiresAt,
      updatedAt: now,
    })
    .where(eq(ugcCreativePacks.id, packId))
    .run();

  const updated = db.select().from(ugcCreativePacks).where(eq(ugcCreativePacks.id, packId)).get()!;
  writeAuditLog({
    actor,
    action: "ugc_creative_pack_updated",
    entityType: "ugc_creative_pack",
    entityId: packId,
    status: "executed",
    details: { clientStatus: updated.clientStatus, userId: userId ?? null },
  });
  return mapRow(updated);
}

export function deleteUgcCreativePack(packId: string, actor: AuditActor = "user", userId?: string): boolean {
  const existing = db.select().from(ugcCreativePacks).where(eq(ugcCreativePacks.id, packId)).get();
  if (!existing) return false;
  db.delete(ugcCreativePacks).where(eq(ugcCreativePacks.id, packId)).run();
  writeAuditLog({
    actor,
    action: "ugc_creative_pack_deleted",
    entityType: "ugc_creative_pack",
    entityId: packId,
    status: "executed",
    details: { brandName: existing.brandName, userId: userId ?? null },
  });
  return true;
}
