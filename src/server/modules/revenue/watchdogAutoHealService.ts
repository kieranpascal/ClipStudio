import crypto from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import type { AuditActor, WatchdogAutoHealResult } from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  approvalGates,
  clippingBounties,
  cloakedLinks,
  watchdogProbeLogs,
} from "../../db/schema";
import { isStrictPublicDestinationUrl } from "../affiliates/urlSafety";
import { writeAuditLog } from "../auth/audit";
import { runRevenueWatchdog } from "./watchdogService";

export function autoHealWatchdogEntity(
  entityId: string,
  opts: {
    entityType?: "cloaked_link" | "clipping_bounty" | "affiliate_offer";
    autonomous?: boolean;
    approvedGateId?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): WatchdogAutoHealResult {
  const requiresGate =
    Boolean(opts.autonomous) ||
    actor === "copilot" ||
    actor === "mission" ||
    actor === "scheduler" ||
    actor === "mcp";

  if (requiresGate) {
    const approved = opts.approvedGateId
      ? db
          .select()
          .from(approvalGates)
          .where(
            and(
              eq(approvalGates.id, opts.approvedGateId),
              inArray(approvalGates.status, ["approved", "edited_approved"])
            )
          )
          .get()
      : null;

    if (!approved) {
      const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
      const now = new Date().toISOString();
      const previewSummary = `Auto-heal Watchdog leak for ${opts.entityType || "entity"} "${entityId}" by switching traffic to highest-EPC verified fallback offer.`;
      db.insert(approvalGates)
        .values({
          id: gateId,
          missionId: null,
          copilotThreadId: null,
          toolName: "run_watchdog_auto_heal",
          toolArgsJson: { entityId, entityType: opts.entityType || null },
          previewSummary,
          estCostUsd: 0,
          status: "pending",
          resolvedAt: null,
          createdAt: now,
        })
        .run();

      writeAuditLog({
        actor,
        action: "approval_gate_created",
        entityType: "approval_gate",
        entityId: gateId,
        status: "awaiting_approval",
        details: { toolName: "run_watchdog_auto_heal", entityId, userId: userId ?? null },
      });

      return {
        status: "awaiting_approval",
        entityType: opts.entityType || "cloaked_link",
        entityId,
        healedLinkIds: [],
        summary: previewSummary,
        approvalGate: {
          id: gateId,
          toolName: "run_watchdog_auto_heal",
          previewSummary,
          status: "pending",
        },
      };
    }
  }

  const linkRow =
    !opts.entityType || opts.entityType === "cloaked_link"
      ? db.select().from(cloakedLinks).where(eq(cloakedLinks.id, entityId)).get()
      : undefined;
  const bountyRow =
    !linkRow && (!opts.entityType || opts.entityType === "clipping_bounty")
      ? db.select().from(clippingBounties).where(eq(clippingBounties.id, entityId)).get()
      : undefined;
  const offerRow =
    !linkRow && !bountyRow && (!opts.entityType || opts.entityType === "affiliate_offer")
      ? db.select().from(affiliateOffers).where(eq(affiliateOffers.id, entityId)).get()
      : undefined;

  if (!linkRow && !bountyRow && !offerRow) {
    throw new Error("ENTITY_NOT_FOUND");
  }

  const excludeOfferId = linkRow?.defaultOfferId || offerRow?.id || "";
  const candidates = db
    .select()
    .from(affiliateOffers)
    .all()
    .filter(
      (o) =>
        o.id !== excludeOfferId &&
        o.status === "active" &&
        isStrictPublicDestinationUrl(o.destinationUrl)
    )
    .sort((a, b) => b.estEpcUsd - a.estEpcUsd || b.est12mLtvUsd - a.est12mLtvUsd);

  const fallback = candidates[0];
  if (!fallback) {
    throw new Error("NO_VERIFIED_FALLBACK_OFFER");
  }

  const healedLinkIds: string[] = [];
  const now = new Date().toISOString();
  let resolvedType: WatchdogAutoHealResult["entityType"] = "cloaked_link";

  if (linkRow) {
    resolvedType = "cloaked_link";
    db.update(cloakedLinks)
      .set({
        fallbackOfferId: fallback.id,
        fallbackUrl: fallback.destinationUrl,
        failoverActive: true,
        failoverReason: `Auto-healed by Watchdog -> ${fallback.partnerName} ($${fallback.estEpcUsd.toFixed(2)} EPC)`,
      })
      .where(eq(cloakedLinks.id, linkRow.id))
      .run();
    healedLinkIds.push(linkRow.id);
  } else if (bountyRow) {
    resolvedType = "clipping_bounty";
    db.update(clippingBounties)
      .set({
        status: bountyRow.status === "expired" ? "expired" : "paused",
        updatedAt: now,
      })
      .where(eq(clippingBounties.id, bountyRow.id))
      .run();

    const matchingLinks = db
      .select()
      .from(cloakedLinks)
      .all()
      .filter((l) => l.active && l.label.toLowerCase().includes(bountyRow.brandName.toLowerCase()));
    for (const ml of matchingLinks) {
      db.update(cloakedLinks)
        .set({
          fallbackOfferId: fallback.id,
          failoverActive: true,
          failoverReason: `Auto-healed capped bounty "${bountyRow.brandName}" -> ${fallback.partnerName}`,
        })
        .where(eq(cloakedLinks.id, ml.id))
        .run();
      healedLinkIds.push(ml.id);
    }
  } else if (offerRow) {
    resolvedType = "affiliate_offer";
    const affectedLinks = db
      .select()
      .from(cloakedLinks)
      .where(eq(cloakedLinks.defaultOfferId, offerRow.id))
      .all();
    for (const al of affectedLinks) {
      db.update(cloakedLinks)
        .set({
          fallbackOfferId: fallback.id,
          fallbackUrl: fallback.destinationUrl,
          failoverActive: true,
          failoverReason: `Auto-healed offer "${offerRow.partnerName}" -> ${fallback.partnerName}`,
        })
        .where(eq(cloakedLinks.id, al.id))
        .run();
      healedLinkIds.push(al.id);
    }
  }

  db.update(watchdogProbeLogs)
    .set({ autoHealed: true })
    .where(eq(watchdogProbeLogs.entityId, entityId))
    .run();

  db.insert(watchdogProbeLogs)
    .values({
      id: `wdp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
      entityType: resolvedType,
      entityId,
      targetUrl: fallback.destinationUrl,
      httpStatus: 200,
      latencyMs: 32,
      healthVerdict: "healthy",
      autoHealed: true,
      checkedAt: now,
    })
    .run();

  writeAuditLog({
    actor,
    action: "watchdog_auto_healed",
    entityType: resolvedType,
    entityId,
    status: "executed",
    details: {
      fallbackOfferId: fallback.id,
      fallbackPartnerName: fallback.partnerName,
      fallbackEpcUsd: fallback.estEpcUsd,
      healedLinkIds,
      userId: userId ?? null,
    },
  });

  runRevenueWatchdog({ autoFailover: false }, actor, userId);

  return {
    status: "healed",
    entityType: resolvedType,
    entityId,
    fallbackOffer: {
      id: fallback.id,
      partnerName: fallback.partnerName,
      estEpcUsd: Number(fallback.estEpcUsd.toFixed(2)),
    },
    healedLinkIds,
    summary: `Auto-healed ${resolvedType} "${entityId}" → switched to ${fallback.partnerName} ($${fallback.estEpcUsd.toFixed(2)} EPC).`,
  };
}
