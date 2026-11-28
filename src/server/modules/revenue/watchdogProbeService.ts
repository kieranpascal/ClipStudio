import crypto from "node:crypto";
import dns from "node:dns";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  WatchdogHealthVerdict,
  WatchdogProbeEntityType,
  WatchdogProbeLogRecord,
  WatchdogProbeRunResponse,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  clippingBounties,
  cloakedLinks,
  ugcPacks,
  watchdogProbeLogs,
} from "../../db/schema";
import {
  assertStrictPublicDestinationUrl,
  isPrivateOrReservedIp,
  isStrictPublicDestinationUrl,
  normalizeSlug,
} from "../affiliates/urlSafety";
import { writeAuditLog } from "../auth/audit";

function mapProbeRow(row: typeof watchdogProbeLogs.$inferSelect): WatchdogProbeLogRecord {
  return {
    id: row.id,
    entityType: row.entityType as WatchdogProbeEntityType,
    entityId: row.entityId,
    targetUrl: row.targetUrl,
    httpStatus: row.httpStatus ?? null,
    latencyMs: row.latencyMs,
    healthVerdict: row.healthVerdict as WatchdogHealthVerdict,
    autoHealed: Boolean(row.autoHealed),
    checkedAt: row.checkedAt,
  };
}

export function listWatchdogProbeLogs(limit = 40): WatchdogProbeLogRecord[] {
  return db
    .select()
    .from(watchdogProbeLogs)
    .orderBy(desc(watchdogProbeLogs.checkedAt))
    .limit(limit)
    .all()
    .map(mapProbeRow);
}

async function assertProbeUrlSafe(rawUrl: string, checkDns: boolean): Promise<string> {
  const safe = assertStrictPublicDestinationUrl(rawUrl, "Watchdog Probe URL");
  if (checkDns) {
    const hostname = new URL(safe).hostname.replace(/^\[|\]$/g, "");
    try {
      const addrs = await dns.promises.lookup(hostname, { all: true });
      if (addrs.some((a) => isPrivateOrReservedIp(a.address))) {
        throw new Error(
          `UNSAFE_URL:Watchdog Probe URL resolved to a private or reserved IP address (${hostname})`
        );
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("UNSAFE_URL:")) throw err;
    }
  }
  return safe;
}

async function executeSafeProbe(
  targetUrl: string,
  opts: { dryRun: boolean; simulateStatus?: number; statusHint?: string; pctUsed?: number }
): Promise<{ httpStatus: number; latencyMs: number; healthVerdict: WatchdogHealthVerdict }> {
  if (opts.dryRun) {
    const isBrokenHint =
      opts.statusHint === "paused" ||
      opts.statusHint === "expired" ||
      (typeof opts.pctUsed === "number" && opts.pctUsed >= 1);
    const isDegradedHint = typeof opts.pctUsed === "number" && opts.pctUsed >= 0.95 && opts.pctUsed < 1;
    const status =
      typeof opts.simulateStatus === "number"
        ? opts.simulateStatus
        : isBrokenHint
          ? 410
          : isDegradedHint
            ? 429
            : 200;
    const verdict: WatchdogHealthVerdict =
      status >= 400 && status !== 429
        ? "broken_failover_ready"
        : status >= 300 || status === 429
          ? "degraded"
          : "healthy";
    return { httpStatus: status, latencyMs: isBrokenHint ? 420 : 48, healthVerdict: verdict };
  }

  const safeUrl = await assertProbeUrlSafe(targetUrl, true);
  const start = Date.now();
  try {
    const resp = await fetch(safeUrl, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(3500),
    });
    const latencyMs = Math.max(1, Date.now() - start);
    const code = resp.status;
    const healthVerdict: WatchdogHealthVerdict =
      code >= 400 && code !== 405 && code !== 429
        ? "broken_failover_ready"
        : code >= 500 || code === 429 || latencyMs > 2200
          ? "degraded"
          : "healthy";
    return { httpStatus: code, latencyMs, healthVerdict };
  } catch {
    return {
      httpStatus: 503,
      latencyMs: Math.max(1, Date.now() - start),
      healthVerdict: "broken_failover_ready",
    };
  }
}

export async function probeWatchdogDestinations(
  input: {
    entityType?: WatchdogProbeEntityType;
    entityId?: string;
    customTargetUrl?: string;
    dryRun?: boolean;
    simulateStatus?: number;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<WatchdogProbeRunResponse> {
  const dryRun = Boolean(input.dryRun);
  const now = new Date().toISOString();
  const createdLogs: WatchdogProbeLogRecord[] = [];

  if (input.customTargetUrl) {
    const safeCustom = await assertProbeUrlSafe(input.customTargetUrl, !dryRun);
    const probe = await executeSafeProbe(safeCustom, { dryRun, simulateStatus: input.simulateStatus });
    const id = `wdp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    db.insert(watchdogProbeLogs)
      .values({
        id,
        entityType: input.entityType || "affiliate_offer",
        entityId: input.entityId || "custom_probe",
        targetUrl: safeCustom,
        httpStatus: probe.httpStatus,
        latencyMs: probe.latencyMs,
        healthVerdict: probe.healthVerdict,
        autoHealed: false,
        checkedAt: now,
      })
      .run();
    createdLogs.push(
      mapProbeRow(db.select().from(watchdogProbeLogs).where(eq(watchdogProbeLogs.id, id)).get()!)
    );
  } else {
    const links = db.select().from(cloakedLinks).all();
    const offers = db.select().from(affiliateOffers).all();
    const bounties = db.select().from(clippingBounties).all();
    const packs = db.select().from(ugcPacks).all();
    const offerMap = new Map(offers.map((o) => [o.id, o]));

    const targets: Array<{
      entityType: WatchdogProbeEntityType;
      entityId: string;
      targetUrl: string;
      statusHint?: string;
      pctUsed?: number;
    }> = [];

    if (!input.entityType || input.entityType === "cloaked_link") {
      for (const l of links) {
        if (input.entityId && l.id !== input.entityId) continue;
        const primary = offerMap.get(l.defaultOfferId);
        targets.push({
          entityType: "cloaked_link",
          entityId: l.id,
          targetUrl: primary?.destinationUrl || l.fallbackUrl || "https://invalid.local",
          statusHint: primary?.status || "expired",
        });
      }
    }
    if (!input.entityType || input.entityType === "affiliate_offer") {
      for (const o of offers) {
        if (input.entityId && o.id !== input.entityId) continue;
        targets.push({ entityType: "affiliate_offer", entityId: o.id, targetUrl: o.destinationUrl, statusHint: o.status });
      }
    }
    if (!input.entityType || input.entityType === "clipping_bounty") {
      for (const b of bounties) {
        if (input.entityId && b.id !== input.entityId) continue;
        targets.push({
          entityType: "clipping_bounty",
          entityId: b.id,
          targetUrl: `https://bounty.clipstudio.example/pool/${normalizeSlug(b.brandName)}`,
          statusHint: b.status,
          pctUsed: b.totalBudgetUsd > 0 ? b.earnedUsd / b.totalBudgetUsd : 1,
        });
      }
    }
    if (!input.entityType || input.entityType === "ugc_pack") {
      for (const p of packs) {
        if (input.entityId && p.id !== input.entityId) continue;
        targets.push({
          entityType: "ugc_pack",
          entityId: p.id,
          targetUrl: `https://ugc.clipstudio.example/${p.token}`,
          statusHint: Date.parse(p.usageRightsExpiresAt) <= Date.now() ? "expired" : "active",
        });
      }
    }

    for (const t of targets.slice(0, 25)) {
      let httpStatus = 0;
      let latencyMs = 0;
      let healthVerdict: WatchdogHealthVerdict = "broken_failover_ready";
      if (isStrictPublicDestinationUrl(t.targetUrl)) {
        const res = await executeSafeProbe(t.targetUrl, {
          dryRun,
          simulateStatus: input.simulateStatus,
          statusHint: t.statusHint,
          pctUsed: t.pctUsed,
        });
        httpStatus = res.httpStatus;
        latencyMs = res.latencyMs;
        healthVerdict = res.healthVerdict;
      }
      const id = `wdp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
      db.insert(watchdogProbeLogs)
        .values({
          id,
          entityType: t.entityType,
          entityId: t.entityId,
          targetUrl: t.targetUrl,
          httpStatus,
          latencyMs,
          healthVerdict,
          autoHealed: false,
          checkedAt: now,
        })
        .run();
      createdLogs.push(
        mapProbeRow(db.select().from(watchdogProbeLogs).where(eq(watchdogProbeLogs.id, id)).get()!)
      );
    }
  }

  writeAuditLog({
    actor,
    action: "watchdog_probe_executed",
    entityType: "watchdog",
    entityId: input.entityId || "all",
    status: "executed",
    details: { dryRun, probedCount: createdLogs.length, userId: userId ?? null },
  });

  return {
    dryRun,
    probedCount: createdLogs.length,
    brokenCount: createdLogs.filter((l) => l.healthVerdict === "broken_failover_ready").length,
    degradedCount: createdLogs.filter((l) => l.healthVerdict === "degraded").length,
    healthyCount: createdLogs.filter((l) => l.healthVerdict === "healthy").length,
    logs: createdLogs,
  };
}
