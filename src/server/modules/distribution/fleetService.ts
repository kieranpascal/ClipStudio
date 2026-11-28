import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import type { AuditActor, ChannelFleetAccount } from "../../../shared/types";
import { db } from "../../db/client";
import { clips, workspaceConfig } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

const DEFAULT_FLEET: ChannelFleetAccount[] = [
  {
    id: "ch_en_main",
    name: "ClipStudio Main (EN)",
    handle: "@clipstudio_en",
    platform: "YouTube Shorts",
    locale: "en",
    niche: "tech-ai",
    stage: "monetized",
    dailyPostCap: 4,
    staggerJitterMin: 15,
    assumedRpmUsd: 1.45,
    healthScore: 94,
    localizedClipCount: 0,
    active: true,
  },
  {
    id: "ch_es_latam",
    name: "ClipStudio Latam (ES)",
    handle: "@clipstudio_es",
    platform: "TikTok",
    locale: "es",
    niche: "tech-ai",
    stage: "scaling",
    dailyPostCap: 3,
    staggerJitterMin: 20,
    assumedRpmUsd: 0.72,
    healthScore: 89,
    localizedClipCount: 0,
    active: true,
  },
  {
    id: "ch_pt_br",
    name: "ClipStudio Brasil (PT)",
    handle: "@clipstudio_br",
    platform: "Instagram Reels",
    locale: "pt",
    niche: "gaming",
    stage: "warmup",
    dailyPostCap: 3,
    staggerJitterMin: 25,
    assumedRpmUsd: 0.68,
    healthScore: 86,
    localizedClipCount: 0,
    active: true,
  },
];

function saveFleet(accounts: ChannelFleetAccount[]): void {
  const now = new Date().toISOString();
  db.insert(workspaceConfig)
    .values({ key: "channel_fleet", valueJson: accounts, updatedAt: now })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: { valueJson: accounts, updatedAt: now },
    })
    .run();
}

export function listChannelFleet(): ChannelFleetAccount[] {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "channel_fleet"))
    .get();

  let accounts: ChannelFleetAccount[];
  if (!row || !Array.isArray(row.valueJson) || row.valueJson.length === 0) {
    accounts = DEFAULT_FLEET;
    saveFleet(accounts);
  } else {
    accounts = (row.valueJson as Array<Record<string, unknown>>).map((c) => ({
      id: String(c.id || `ch_${crypto.randomBytes(3).toString("hex")}`),
      name: String(c.name || "Channel"),
      handle: String(c.handle || "@channel"),
      platform: (typeof c.platform === "string" ? c.platform : "YouTube Shorts") as ChannelFleetAccount["platform"],
      locale: (typeof c.locale === "string" ? c.locale : "en") as ChannelFleetAccount["locale"],
      niche: (typeof c.niche === "string" ? c.niche : "tech-ai") as ChannelFleetAccount["niche"],
      stage:
        c.stage === "monetized" || c.stage === "scaling" || c.stage === "warmup"
          ? c.stage
          : "warmup",
      dailyPostCap: Number(c.dailyPostCap || 3),
      staggerJitterMin: Number(c.staggerJitterMin ?? 15),
      assumedRpmUsd: Number(c.assumedRpmUsd ?? 0.85),
      healthScore: Number(c.healthScore ?? 88),
      localizedClipCount: 0,
      active: c.active !== false,
    }));
  }

  const allClips = db.select().from(clips).all();
  return accounts.map((acc) => {
    const count = allClips.filter((clip) => {
      if (clip.activeLocale === acc.locale) return true;
      const locs = (clip.localizationsJson || {}) as Record<string, unknown>;
      return Boolean(locs[acc.locale]);
    }).length;
    return { ...acc, localizedClipCount: count };
  });
}

export function addChannelToFleet(
  input: Omit<ChannelFleetAccount, "id" | "healthScore" | "localizedClipCount" | "active">,
  actor: AuditActor = "user",
  userId?: string
): ChannelFleetAccount {
  const fleet = listChannelFleet();
  const created: ChannelFleetAccount = {
    ...input,
    id: `ch_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
    healthScore: 90,
    localizedClipCount: 0,
    active: true,
  };
  saveFleet([...fleet, created]);

  writeAuditLog({
    actor,
    action: "fleet_channel_added",
    entityType: "channel",
    entityId: created.id,
    status: "executed",
    details: { name: created.name, locale: created.locale, platform: created.platform, userId: userId ?? null },
  });

  return created;
}

export function updateChannelInFleet(
  channelId: string,
  patch: Partial<ChannelFleetAccount>,
  actor: AuditActor = "user",
  userId?: string
): ChannelFleetAccount | null {
  const fleet = listChannelFleet();
  const idx = fleet.findIndex((c) => c.id === channelId);
  if (idx < 0) return null;
  const updated: ChannelFleetAccount = { ...fleet[idx], ...patch, id: channelId };
  fleet[idx] = updated;
  saveFleet(fleet);

  writeAuditLog({
    actor,
    action: "fleet_channel_updated",
    entityType: "channel",
    entityId: channelId,
    status: "executed",
    details: { userId: userId ?? null },
  });
  return updated;
}

export function deleteChannelFromFleet(
  channelId: string,
  actor: AuditActor = "user",
  userId?: string
): boolean {
  const fleet = listChannelFleet();
  const next = fleet.filter((c) => c.id !== channelId);
  if (next.length === fleet.length) return false;
  saveFleet(next);
  writeAuditLog({
    actor,
    action: "fleet_channel_deleted",
    entityType: "channel",
    entityId: channelId,
    status: "executed",
    details: { userId: userId ?? null },
  });
  return true;
}
