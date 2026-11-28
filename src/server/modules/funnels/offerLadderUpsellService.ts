import crypto from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import type { AuditActor, UpsellTriggerEventRecord } from "../../../shared/types";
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
  upsellTriggerEvents,
} from "../../db/schema";
import { normalizeSlug } from "../affiliates/urlSafety";
import { writeAuditLog } from "../auth/audit";
import { getEmailSettings, renderEmailBodies } from "./emailTransport";
import { resolveBuyerSubscriber } from "./postConversionHookService";

function mapUpsellEventRow(
  row: typeof upsellTriggerEvents.$inferSelect
): UpsellTriggerEventRecord {
  return {
    id: row.id,
    ladderId: row.ladderId,
    subscriberId: row.subscriberId,
    triggerEventType: row.triggerEventType as UpsellTriggerEventRecord["triggerEventType"],
    routedOfferId: row.routedOfferId,
    deliveryId: row.deliveryId ?? null,
    status: row.status,
    createdAt: row.createdAt,
  };
}

export function listUpsellTriggerEvents(
  ladderId?: string,
  limit = 50
): UpsellTriggerEventRecord[] {
  const rows = ladderId
    ? db
        .select()
        .from(upsellTriggerEvents)
        .where(eq(upsellTriggerEvents.ladderId, ladderId))
        .orderBy(desc(upsellTriggerEvents.createdAt))
        .limit(limit)
        .all()
    : db
        .select()
        .from(upsellTriggerEvents)
        .orderBy(desc(upsellTriggerEvents.createdAt))
        .limit(limit)
        .all();
  return rows.map(mapUpsellEventRow);
}

export function recordUpsellTriggerEvent(input: {
  ladderId: string;
  subscriberId: string;
  triggerEventType: "conversion_initial" | "no_click_downsell";
  routedOfferId: string;
  deliveryId?: string | null;
  status: string;
}): UpsellTriggerEventRecord {
  const id = `ute_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();
  db.insert(upsellTriggerEvents)
    .values({
      id,
      ladderId: input.ladderId,
      subscriberId: input.subscriberId,
      triggerEventType: input.triggerEventType,
      routedOfferId: input.routedOfferId,
      deliveryId: input.deliveryId ?? null,
      status: input.status,
      createdAt: now,
    })
    .run();
  return mapUpsellEventRow(
    db.select().from(upsellTriggerEvents).where(eq(upsellTriggerEvents.id, id)).get()!
  );
}

function ensureUpsellStepForLadder(
  ladder: typeof offerLadders.$inferSelect,
  upsellOffer: typeof affiliateOffers.$inferSelect,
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
      seqId = `seq_ups_${Date.now().toString(36)}`;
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

  const upsellLink = db
    .select()
    .from(cloakedLinks)
    .where(eq(cloakedLinks.defaultOfferId, upsellOffer.id))
    .get();

  const existingStep = db
    .select()
    .from(emailSteps)
    .where(eq(emailSteps.sequenceId, seqId))
    .all()
    .find((s) => s.subjectA.includes("[Post-Purchase Upsell]"));
  if (existingStep) return existingStep.id;

  const stepId = `stp_ups_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`;
  db.insert(emailSteps)
    .values({
      id: stepId,
      sequenceId: seqId,
      stepOrder: 100,
      delayHours: 0,
      subjectA: `[Post-Purchase Upsell] Next step after ${primaryOffer?.partnerName || "your setup"}: ${upsellOffer.partnerName}`,
      subjectB: `Unlock 2x ROI with ${upsellOffer.partnerName}`,
      bodyMarkdown: [
        `Congrats on getting started with **${primaryOffer?.partnerName || "the core stack"}**!`,
        ``,
        `Creators getting the fastest results pair it immediately with **${upsellOffer.partnerName}** (${upsellOffer.offerHook}).`,
        ``,
        `- Seamless next-step upgrade built for recurring revenue scale`,
        `- Direct partner perks unlocked via your verified studio link`,
      ].join("\n"),
      ctaLinkId: upsellLink?.id ?? null,
      ctaLinkSlug: upsellLink?.slug ?? null,
      active: true,
    })
    .run();
  return stepId;
}

export function triggerUpsellForConversionSync(input: {
  offerId?: string;
  ladderId?: string;
  subscriberId?: string | null;
  subscriberEmail?: string | null;
  attributionEventId?: string | null;
  liveSend?: boolean;
  approvedGateId?: string;
  baseUrl?: string;
  actor?: AuditActor;
  userId?: string;
}): {
  status: "triggered" | "awaiting_approval" | "skipped";
  triggeredCount: number;
  events: UpsellTriggerEventRecord[];
  deliveryIds: string[];
  approvalGate?: { id: string; toolName: string; previewSummary: string; status: string };
} {
  const ladders = input.ladderId
    ? db.select().from(offerLadders).where(eq(offerLadders.id, input.ladderId)).all()
    : db
        .select()
        .from(offerLadders)
        .where(and(eq(offerLadders.active, true), eq(offerLadders.primaryOfferId, input.offerId || "")))
        .all();

  const matching = ladders.filter((l) => Boolean(l.upsellOfferId));
  if (matching.length === 0) {
    return { status: "skipped", triggeredCount: 0, events: [], deliveryIds: [] };
  }

  const emailSettings = getEmailSettings();
  const wantsLiveSend = Boolean(input.liveSend && emailSettings.liveEmailSendingEnabled);
  if (wantsLiveSend) {
    const approved = input.approvedGateId
      ? db
          .select()
          .from(approvalGates)
          .where(
            and(
              eq(approvalGates.id, input.approvedGateId),
              inArray(approvalGates.status, ["approved", "edited_approved"])
            )
          )
          .get()
      : null;

    if (!approved) {
      const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
      const now = new Date().toISOString();
      const previewSummary = `Send live Post-Purchase Upsell email for Offer Ladder "${matching[0].name}".`;
      db.insert(approvalGates)
        .values({
          id: gateId,
          missionId: null,
          copilotThreadId: null,
          toolName: "trigger_offer_ladder_upsell",
          toolArgsJson: { ladderId: matching[0].id, offerId: input.offerId ?? null, liveSend: true },
          previewSummary,
          estCostUsd: 0,
          status: "pending",
          resolvedAt: null,
          createdAt: now,
        })
        .run();

      writeAuditLog({
        actor: input.actor || "user",
        action: "approval_gate_created",
        entityType: "approval_gate",
        entityId: gateId,
        status: "awaiting_approval",
        details: { toolName: "trigger_offer_ladder_upsell", ladderId: matching[0].id },
      });

      return {
        status: "awaiting_approval",
        triggeredCount: 0,
        events: [],
        deliveryIds: [],
        approvalGate: {
          id: gateId,
          toolName: "trigger_offer_ladder_upsell",
          previewSummary,
          status: "pending",
        },
      };
    }
  }

  const baseUrl = input.baseUrl || "http://localhost:3000";
  const now = new Date().toISOString();
  const events: UpsellTriggerEventRecord[] = [];
  const deliveryIds: string[] = [];

  for (const ladder of matching) {
    const upsellOffer = ladder.upsellOfferId
      ? db.select().from(affiliateOffers).where(eq(affiliateOffers.id, ladder.upsellOfferId)).get()
      : undefined;
    if (!upsellOffer) continue;

    const primaryOffer = db
      .select()
      .from(affiliateOffers)
      .where(eq(affiliateOffers.id, ladder.primaryOfferId))
      .get();

    const sub = resolveBuyerSubscriber(
      input.subscriberId,
      input.subscriberEmail,
      ladder.primaryOfferId
    );
    const stepId = ensureUpsellStepForLadder(ladder, upsellOffer, primaryOffer);
    const step = db.select().from(emailSteps).where(eq(emailSteps.id, stepId)).get()!;
    const ctaUrl = step.ctaLinkSlug
      ? `${baseUrl}/go/${normalizeSlug(step.ctaLinkSlug)}?variant=upsell`
      : upsellOffer.destinationUrl;
    const unsubscribeUrl = `${baseUrl}/api/public/unsubscribe/${sub.unsubscribeToken}`;
    const rendered = renderEmailBodies({
      subject: step.subjectA,
      bodyMarkdown: step.bodyMarkdown,
      firstName: sub.firstName,
      unsubscribeUrl,
      ctaUrl,
      ctaLabel: `Upgrade with ${upsellOffer.partnerName}`,
    });

    const deliveryId = `dlv_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    const deliveryStatus = wantsLiveSend ? "queued" : "sandbox_rendered";
    db.insert(emailDeliveries)
      .values({
        id: deliveryId,
        subscriberId: sub.id,
        stepId: step.id,
        variantKey: "A",
        transport: wantsLiveSend ? emailSettings.provider : "sandbox",
        status: deliveryStatus,
        subject: step.subjectA,
        recipientEmail: sub.email,
        renderedHtml: rendered.html,
        renderedText: rendered.text,
        sentAt: now,
        createdAt: now,
      })
      .run();

    const ute = recordUpsellTriggerEvent({
      ladderId: ladder.id,
      subscriberId: sub.id,
      triggerEventType: "conversion_initial",
      routedOfferId: upsellOffer.id,
      deliveryId,
      status: deliveryStatus,
    });
    events.push(ute);
    deliveryIds.push(deliveryId);

    db.insert(attributionEvents)
      .values({
        id: `evt_ups_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
        eventType: "upsell_triggered",
        clipId: null,
        offerId: upsellOffer.id,
        linkId: step.ctaLinkId ?? null,
        lpId: null,
        experimentId: null,
        armId: null,
        subscriberId: sub.id,
        platform: "email",
        subIdRaw: `upsell_${ladder.id}`,
        amountUsd: 0,
        isRecurring: false,
        isSimulated: false,
        metadataJson: {
          ladderId: ladder.id,
          primaryOfferId: ladder.primaryOfferId,
          routedOfferId: upsellOffer.id,
          deliveryId,
          sourceAttributionEventId: input.attributionEventId ?? null,
        },
        occurredAt: now,
      })
      .run();

    writeAuditLog({
      actor: input.actor || "user",
      action: "offer_ladder_upsell_triggered",
      entityType: "offer_ladder",
      entityId: ladder.id,
      status: "executed",
      details: {
        subscriberId: sub.id,
        routedOfferId: upsellOffer.id,
        deliveryId,
        userId: input.userId ?? null,
      },
    });
  }

  return {
    status: events.length > 0 ? "triggered" : "skipped",
    triggeredCount: events.length,
    events,
    deliveryIds,
  };
}
