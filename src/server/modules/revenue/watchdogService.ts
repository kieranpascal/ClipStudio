import { eq } from "drizzle-orm";
import type {
  AuditActor,
  WatchdogAlert,
  WatchdogReport,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  clippingBounties,
  clips,
  cloakedLinks,
  ugcCreativePacks,
  ugcPacks,
  workspaceConfig,
} from "../../db/schema";
import { isStrictPublicDestinationUrl, normalizeSlug } from "../affiliates/urlSafety";
import { writeAuditLog } from "../auth/audit";

export function runRevenueWatchdog(
  opts?: { autoFailover?: boolean },
  actor: AuditActor = "user",
  userId?: string
): WatchdogReport {
  const autoFailover = opts?.autoFailover !== false;
  const links = db.select().from(cloakedLinks).all();
  const offers = db.select().from(affiliateOffers).all();
  const bounties = db.select().from(clippingBounties).all();
  const clipRows = db.select().from(clips).all();
  const ugcRows = db.select().from(ugcPacks).all();
  const studioUgcRows = db.select().from(ugcCreativePacks).all();

  const offerById = new Map(offers.map((o) => [o.id, o]));
  const alerts: WatchdogAlert[] = [];
  let failoversTriggered = 0;
  const nowIso = new Date().toISOString();
  const nowMs = Date.now();

  for (const link of links) {
    if (!link.active) continue;
    const primary = offerById.get(link.defaultOfferId);
    const primaryBad =
      !primary ||
      primary.status === "paused" ||
      primary.status === "expired" ||
      !isStrictPublicDestinationUrl(primary.destinationUrl);

    if (primaryBad) {
      const reason = !primary
        ? "Primary offer missing"
        : primary.status === "paused" || primary.status === "expired"
          ? `Primary offer "${primary.partnerName}" is ${primary.status}`
          : `Primary destination URL failed strict safety validation`;

      let actionTaken: string | null = null;
      const fallbackOffer = link.fallbackOfferId ? offerById.get(link.fallbackOfferId) : null;
      const hasValidBackupOffer =
        Boolean(fallbackOffer) &&
        fallbackOffer!.status !== "paused" &&
        fallbackOffer!.status !== "expired";
      const hasValidBackupUrl = Boolean(
        link.fallbackUrl && isStrictPublicDestinationUrl(link.fallbackUrl)
      );

      if (autoFailover && (hasValidBackupOffer || hasValidBackupUrl)) {
        if (!link.failoverActive) {
          db.update(cloakedLinks)
            .set({ failoverActive: true, failoverReason: reason })
            .where(eq(cloakedLinks.id, link.id))
            .run();
          failoversTriggered += 1;
          writeAuditLog({
            actor,
            action: "watchdog_failover_triggered",
            entityType: "cloaked_link",
            entityId: link.id,
            status: "executed",
            details: {
              slug: normalizeSlug(link.slug),
              reason,
              fallbackOfferId: hasValidBackupOffer ? fallbackOffer!.id : null,
              fallbackUrl: hasValidBackupUrl ? link.fallbackUrl : null,
              userId: userId ?? null,
            },
          });
        }
        actionTaken = hasValidBackupOffer
          ? `Auto-routed /go/${normalizeSlug(link.slug)} to backup offer ${fallbackOffer!.partnerName}`
          : `Auto-routed /go/${normalizeSlug(link.slug)} to backup URL`;
      }

      alerts.push({
        id: `wd_link_${link.id}`,
        kind: primary && !isStrictPublicDestinationUrl(primary.destinationUrl)
          ? "broken_or_unsafe_link"
          : "paused_or_expired_offer",
        severity: "crimson",
        entityType: "cloaked_link",
        entityId: link.id,
        title: `Leak Guard: /go/${normalizeSlug(link.slug)}`,
        detail: reason,
        autoActionTaken: actionTaken,
      });
    } else if (link.clickCount === 0) {
      const linkedHighViewClip = clipRows.find(
        (c) =>
          c.views >= 5000 &&
          (c.seoJson as Record<string, unknown> | null)?.ctaLinkSlug === normalizeSlug(link.slug)
      );
      if (linkedHighViewClip) {
        alerts.push({
          id: `wd_stale_${link.id}`,
          kind: "zero_click_stale_link",
          severity: "amber",
          entityType: "cloaked_link",
          entityId: link.id,
          title: `Zero-Click Link: /go/${normalizeSlug(link.slug)}`,
          detail: `Clip "${linkedHighViewClip.title}" has ${linkedHighViewClip.views.toLocaleString()} views but 0 clicks on /go/${normalizeSlug(link.slug)}.`,
          autoActionTaken: null,
        });
      }
    }
  }

  for (const bounty of bounties) {
    const pctUsed = bounty.totalBudgetUsd > 0 ? bounty.earnedUsd / bounty.totalBudgetUsd : 1;
    if (bounty.status === "expired" || pctUsed >= 0.95) {
      alerts.push({
        id: `wd_bounty_${bounty.id}`,
        kind: "bounty_pool_exhausted",
        severity: pctUsed >= 1 || bounty.status === "expired" ? "crimson" : "amber",
        entityType: "clipping_bounty",
        entityId: bounty.id,
        title: `Bounty Pool ${Math.min(100, Math.round(pctUsed * 100))}% Used: ${bounty.brandName}`,
        detail: `$${bounty.earnedUsd.toFixed(2)} / $${bounty.totalBudgetUsd.toFixed(2)} claimed (${bounty.platform}).`,
        autoActionTaken:
          pctUsed >= 1 && bounty.status === "active"
            ? "Flagged for immediate redirect rotation"
            : null,
      });
    }
  }

  for (const pack of ugcRows) {
    const expMs = Date.parse(pack.usageRightsExpiresAt);
    if (Number.isFinite(expMs) && expMs - nowMs <= 14 * 86_400_000) {
      const daysLeft = Math.ceil((expMs - nowMs) / 86_400_000);
      alerts.push({
        id: `wd_ugc_${pack.id}`,
        kind: "ugc_rights_expiring",
        severity: daysLeft <= 3 ? "crimson" : "amber",
        entityType: "ugc_pack",
        entityId: pack.id,
        title: `UGC Usage Rights ${daysLeft <= 0 ? "Expired" : `Expiring in ${daysLeft}d`}: ${pack.brandName}`,
        detail: `${pack.productName} buyout $${pack.buyoutUsd.toFixed(0)} · renewal alert.`,
        autoActionTaken: null,
      });
    }
  }

  for (const pack of studioUgcRows) {
    if (pack.usageRightsDays === 0) continue;
    const expMs = Date.parse(pack.expiresAt);
    if (Number.isFinite(expMs) && expMs - nowMs <= 14 * 86_400_000) {
      const daysLeft = Math.ceil((expMs - nowMs) / 86_400_000);
      alerts.push({
        id: `wd_ugcp_${pack.id}`,
        kind: "ugc_rights_expiring",
        severity: daysLeft <= 3 ? "crimson" : "amber",
        entityType: "ugc_pack",
        entityId: pack.id,
        title: `Studio UGC Rights ${daysLeft <= 0 ? "Expired" : `Expiring in ${daysLeft}d`}: ${pack.brandName}`,
        detail: `${pack.targetPlatform} 3×2×2 buyout $${pack.buyoutTotalUsd.toFixed(0)} · send renewal pitch.`,
        autoActionTaken: null,
      });
    }
  }

  const report: WatchdogReport = {
    checkedLinks: links.length,
    checkedOffers: offers.length,
    checkedBounties: bounties.length,
    checkedUgcPacks: ugcRows.length + studioUgcRows.length,
    failoversTriggered,
    alerts,
    lastRunAt: nowIso,
  };

  db.insert(workspaceConfig)
    .values({
      key: "watchdog_last_report",
      valueJson: report as unknown as Record<string, unknown>,
      updatedAt: nowIso,
    })
    .onConflictDoUpdate({
      target: workspaceConfig.key,
      set: {
        valueJson: report as unknown as Record<string, unknown>,
        updatedAt: nowIso,
      },
    })
    .run();

  writeAuditLog({
    actor,
    action: "revenue_watchdog_run",
    entityType: "watchdog",
    entityId: "revenue_watchdog",
    status: "executed",
    details: {
      checkedLinks: report.checkedLinks,
      alertsCount: report.alerts.length,
      failoversTriggered,
      userId: userId ?? null,
    },
  });

  return report;
}

export function getWatchdogStatus(): WatchdogReport {
  const row = db
    .select()
    .from(workspaceConfig)
    .where(eq(workspaceConfig.key, "watchdog_last_report"))
    .get();
  if (row?.valueJson && Array.isArray((row.valueJson as Record<string, unknown>).alerts)) {
    return row.valueJson as unknown as WatchdogReport;
  }
  return runRevenueWatchdog({ autoFailover: false }, "scheduler");
}
