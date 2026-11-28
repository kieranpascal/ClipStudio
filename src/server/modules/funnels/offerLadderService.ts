import crypto from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import type { AuditActor, OfferLadderEvaluateResult } from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  approvalGates,
  attributionEvents,
  cloakedLinks,
  emailDeliveries,
  emailSequences,
  emailSteps,
  offerLadders,
  subscribers,
} from "../../db/schema";
import { jobQueue } from "../../jobs/queue";
import { writeAuditLog } from "../auth/audit";
import { processSingleEmailDelivery } from "./emailService";
import { getEmailSettings } from "./emailTransport";
import {
  computeRealDownsellRevenue,
  createOfferLadder,
  deleteOfferLadder,
  listOfferLadders,
  mapLadderRow,
  updateOfferLadder,
} from "./offerLadderCrud";
import { recordUpsellTriggerEvent } from "./offerLadderUpsellService";

export { createOfferLadder, deleteOfferLadder, listOfferLadders, updateOfferLadder };

let offerLadderJobRegistered = false;

function ensurePivotStepForLadder(
  ladder: typeof offerLadders.$inferSelect,
  downsellOffer: typeof affiliateOffers.$inferSelect,
  primaryOffer: typeof affiliateOffers.$inferSelect | undefined
): string {
  const now = new Date().toISOString();
  let seqId = ladder.linkedSequenceId;
  if (seqId) {
    const seqExists = db.select().from(emailSequences).where(eq(emailSequences.id, seqId)).get();
    if (!seqExists) seqId = null;
  }
  if (!seqId) {
    const firstSeq = db.select().from(emailSequences).limit(1).get();
    if (firstSeq) {
      seqId = firstSeq.id;
    } else {
      seqId = `seq_lad_${Date.now().toString(36)}`;
      db.insert(emailSequences)
        .values({
          id: seqId,
          name: `Offer Ladder Sequence: ${ladder.name}`,
          linkedOfferId: ladder.primaryOfferId,
          active: true,
          createdAt: now,
        })
        .run();
    }
  }

  const downsellLink = db
    .select()
    .from(cloakedLinks)
    .where(eq(cloakedLinks.defaultOfferId, downsellOffer.id))
    .get();

  const existingPivotStep = db
    .select()
    .from(emailSteps)
    .where(eq(emailSteps.sequenceId, seqId))
    .all()
    .find((s) => s.subjectA.includes(`[Day-${ladder.noClickPivotDays} Pivot]`));
  if (existingPivotStep) return existingPivotStep.id;

  const stepId = `stp_piv_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`;
  db.insert(emailSteps)
    .values({
      id: stepId,
      sequenceId: seqId,
      stepOrder: 99,
      delayHours: ladder.noClickPivotDays * 24,
      subjectA: `[Day-${ladder.noClickPivotDays} Pivot] ${downsellOffer.partnerName}: ${downsellOffer.offerHook.slice(0, 64)}`,
      subjectB: `Lower-friction alternative to ${primaryOffer?.partnerName || "our main toolkit"}`,
      bodyMarkdown: [
        `Not ready for ${primaryOffer?.partnerName || "the full tier"} yet?`,
        ``,
        `Here is a faster starting point: **${downsellOffer.partnerName}** (${downsellOffer.offerHook}).`,
        ``,
        `- Lower barrier to entry with immediate creator workflow value`,
        `- Direct verified access via your tracked studio link`,
      ].join("\n"),
      ctaLinkId: downsellLink?.id ?? null,
      ctaLinkSlug: downsellLink?.slug ?? null,
      active: true,
    })
    .run();
  return stepId;
}

export async function evaluateOfferLadder(
  ladderId: string,
  opts?: {
    simulateDaysElapsed?: number;
    liveSend?: boolean;
    approvedGateId?: string;
    baseUrl?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<OfferLadderEvaluateResult> {
  const ladder = db.select().from(offerLadders).where(eq(offerLadders.id, ladderId)).get();
  if (!ladder) throw new Error("OFFER_LADDER_NOT_FOUND");

  const primaryOffer = db
    .select()
    .from(affiliateOffers)
    .where(eq(affiliateOffers.id, ladder.primaryOfferId))
    .get();
  const downsellOffer = db
    .select()
    .from(affiliateOffers)
    .where(eq(affiliateOffers.id, ladder.downsellOfferId))
    .get();
  if (!downsellOffer) throw new Error("DOWNSELL_OFFER_NOT_FOUND");

  const emailSettings = getEmailSettings();
  const wantsLiveSend = Boolean(opts?.liveSend && emailSettings.liveEmailSendingEnabled);
  if (wantsLiveSend) {
    const approved = opts?.approvedGateId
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
      const previewSummary = `Send live Day-${ladder.noClickPivotDays} Downsell Pivot email for "${ladder.name}" to non-clickers`;
      db.insert(approvalGates)
        .values({
          id: gateId,
          missionId: null,
          copilotThreadId: null,
          toolName: "evaluate_offer_ladder",
          toolArgsJson: { ladderId, liveSend: true },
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
        details: { toolName: "evaluate_offer_ladder", ladderId, userId: userId ?? null },
      });

      return {
        status: "awaiting_approval",
        ladder: mapLadderRow(ladder),
        scannedSubscribersCount: 0,
        eligibleNonClickersCount: 0,
        queuedPivotDeliveriesCount: 0,
        queuedDeliveryIds: [],
        transportUsed: "live",
        approvalGate: {
          id: gateId,
          toolName: "evaluate_offer_ladder",
          previewSummary,
          status: "pending",
        },
      };
    }
  }

  const activeSubscribers = db
    .select()
    .from(subscribers)
    .where(eq(subscribers.status, "active"))
    .all();

  const events = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((e) => !e.isSimulated && e.offerId === ladder.primaryOfferId);

  const clickedSubIds = new Set<string>();
  const clickedEmails = new Set<string>();
  for (const ev of events) {
    if (!["link_click", "email_click", "conversion_initial"].includes(ev.eventType)) continue;
    if (ev.subscriberId) clickedSubIds.add(ev.subscriberId);
    const metaEmail = ev.metadataJson?.email;
    if (typeof metaEmail === "string") clickedEmails.add(metaEmail.toLowerCase());
  }

  const pivotStepId = ensurePivotStepForLadder(ladder, downsellOffer, primaryOffer);
  const existingPivotSubs = new Set(
    db
      .select()
      .from(emailDeliveries)
      .where(eq(emailDeliveries.stepId, pivotStepId))
      .all()
      .map((d) => d.subscriberId)
  );

  const nowMs = Date.now();
  const minElapsedMs = ladder.noClickPivotDays * 86_400_000;
  const simulatedElapsedMs =
    typeof opts?.simulateDaysElapsed === "number" ? opts.simulateDaysElapsed * 86_400_000 : 0;

  const eligible = activeSubscribers.filter((sub) => {
    if (existingPivotSubs.has(sub.id)) return false;
    if (clickedSubIds.has(sub.id) || clickedEmails.has(sub.email.toLowerCase())) return false;
    const createdMs = new Date(sub.createdAt).getTime();
    const ageMs = Number.isFinite(createdMs) ? Math.max(0, nowMs - createdMs) : 0;
    return ageMs + simulatedElapsedMs >= minElapsedMs;
  });

  const queuedDeliveryIds: string[] = [];
  const forceSandbox = !wantsLiveSend;
  const now = new Date().toISOString();

  for (const sub of eligible.slice(0, 50)) {
    const deliveryId = `dlv_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    db.insert(emailDeliveries)
      .values({
        id: deliveryId,
        subscriberId: sub.id,
        stepId: pivotStepId,
        variantKey: "A",
        transport: forceSandbox ? "sandbox" : emailSettings.provider,
        status: "queued",
        subject: `[Day-${ladder.noClickPivotDays} Pivot] ${downsellOffer.partnerName}`,
        recipientEmail: sub.email,
        createdAt: now,
      })
      .run();

    await processSingleEmailDelivery(deliveryId, {
      baseUrl: opts?.baseUrl || "http://localhost:3000",
      forceSandbox,
    });
    recordUpsellTriggerEvent({
      ladderId: ladder.id,
      subscriberId: sub.id,
      triggerEventType: "no_click_downsell",
      routedOfferId: ladder.downsellOfferId,
      deliveryId,
      status: forceSandbox ? "sandbox_rendered" : "sent",
    });
    queuedDeliveryIds.push(deliveryId);
  }

  const realRecovered = computeRealDownsellRevenue(ladder.downsellOfferId);
  const nextCount = ladder.pivotsTriggeredCount + queuedDeliveryIds.length;
  db.update(offerLadders)
    .set({
      pivotsTriggeredCount: nextCount,
      recoveredRevenueUsd: realRecovered,
    })
    .where(eq(offerLadders.id, ladder.id))
    .run();

  writeAuditLog({
    actor,
    action: "offer_ladder_pivot_queued",
    entityType: "offer_ladder",
    entityId: ladder.id,
    status: "executed",
    details: {
      scannedSubscribers: activeSubscribers.length,
      eligibleNonClickers: eligible.length,
      queuedCount: queuedDeliveryIds.length,
      transport: forceSandbox ? "sandbox" : emailSettings.provider,
      userId: userId ?? null,
    },
  });

  const updated = db.select().from(offerLadders).where(eq(offerLadders.id, ladder.id)).get()!;
  return {
    status: "evaluated",
    ladder: mapLadderRow(updated),
    scannedSubscribersCount: activeSubscribers.length,
    eligibleNonClickersCount: eligible.length,
    queuedPivotDeliveriesCount: queuedDeliveryIds.length,
    queuedDeliveryIds,
    transportUsed: forceSandbox ? "sandbox" : "live",
  };
}

export function registerOfferLadderJobHandlers(): void {
  if (offerLadderJobRegistered) return;
  offerLadderJobRegistered = true;

  jobQueue.registerHandler("offer_ladder_pivot_check", async () => {
    const active = db
      .select()
      .from(offerLadders)
      .where(eq(offerLadders.active, true))
      .all();
    let totalQueued = 0;
    for (const ladder of active) {
      const res = await evaluateOfferLadder(ladder.id, { liveSend: false }, "scheduler");
      totalQueued += res.queuedPivotDeliveriesCount;
    }
    return { checkedLadders: active.length, queuedPivots: totalQueued };
  });
}
