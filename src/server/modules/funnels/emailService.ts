import crypto from "node:crypto";
import { asc, desc, eq } from "drizzle-orm";
import type {
  EmailDeliveryRecord,
  PostOptInMonetizationSlot,
  SubscriberRecord,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  attributionEvents,
  cloakedLinks,
  emailDeliveries,
  emailSequences,
  emailSteps,
  subscribers,
} from "../../db/schema";
import { jobQueue } from "../../jobs/queue";
import { writeAuditLog } from "../auth/audit";
import { normalizeSlug } from "../affiliates/urlSafety";
import {
  recordConversionForArm,
  selectEmailStepSubjectWithExperiment,
} from "../experiments/routingService";
import { deliverEmail, getEmailSettings, renderEmailBodies } from "./emailTransport";
import {
  listSandboxInbox,
  mapDeliveryRow,
  queueSandboxDripDelivery,
} from "./emailSandboxService";
import { findLandingPageBySlug } from "./pagesService";

export { listSandboxInbox };
export {
  addSequenceStep,
  createSequence,
  deleteSequence,
  deleteSequenceStep,
  listSequences,
  updateSequence,
  updateSequenceStep,
} from "./emailSequencesService";

let emailJobHandlersRegistered = false;

function mapSubscriberRow(row: typeof subscribers.$inferSelect): SubscriberRecord {
  return {
    id: row.id,
    email: row.email,
    firstName: row.firstName,
    sourceClipId: row.sourceClipId,
    sourceLinkId: row.sourceLinkId,
    sourceLpId: row.sourceLpId,
    tags: Array.isArray(row.tagsJson) ? row.tagsJson : [],
    status: row.status as SubscriberRecord["status"],
    unsubscribeToken: row.unsubscribeToken,
    createdAt: row.createdAt,
  };
}

export function listSubscribers(limit = 100): SubscriberRecord[] {
  return db
    .select()
    .from(subscribers)
    .orderBy(desc(subscribers.createdAt))
    .limit(limit)
    .all()
    .map(mapSubscriberRow);
}

export function unsubscribeByToken(token: string): SubscriberRecord | null {
  const row = db
    .select()
    .from(subscribers)
    .where(eq(subscribers.unsubscribeToken, token))
    .get();
  if (!row) return null;

  db.update(subscribers)
    .set({ status: "unsubscribed" })
    .where(eq(subscribers.id, row.id))
    .run();

  writeAuditLog({
    actor: "user",
    action: "subscriber_unsubscribed",
    entityType: "subscriber",
    entityId: row.id,
    status: "executed",
    details: { email: row.email },
  });

  return mapSubscriberRow(db.select().from(subscribers).where(eq(subscribers.id, row.id)).get()!);
}

export async function processSingleEmailDelivery(
  deliveryId: string,
  options?: { baseUrl?: string; forceSandbox?: boolean }
): Promise<EmailDeliveryRecord | null> {
  const delivery = db.select().from(emailDeliveries).where(eq(emailDeliveries.id, deliveryId)).get();
  if (!delivery) return null;

  const sub = db.select().from(subscribers).where(eq(subscribers.id, delivery.subscriberId)).get();
  const step = db.select().from(emailSteps).where(eq(emailSteps.id, delivery.stepId)).get();
  if (!sub || !step) return null;

  const now = new Date().toISOString();
  if (sub.status === "unsubscribed" || sub.status === "bounced") {
    db.update(emailDeliveries)
      .set({ status: "skipped_unsubscribed", sentAt: now })
      .where(eq(emailDeliveries.id, deliveryId))
      .run();
    return mapDeliveryRow(
      db.select().from(emailDeliveries).where(eq(emailDeliveries.id, deliveryId)).get()!
    );
  }

  const baseUrl = options?.baseUrl || "http://localhost:3000";
  const chosenSubject =
    delivery.variantKey === "B" && step.subjectB ? step.subjectB : step.subjectA;
  const unsubscribeUrl = `${baseUrl}/api/public/unsubscribe/${encodeURIComponent(sub.unsubscribeToken)}`;

  let ctaUrl: string | null = null;
  if (step.ctaLinkSlug) {
    ctaUrl = `${baseUrl}/go/${normalizeSlug(step.ctaLinkSlug)}`;
  } else if (step.ctaLinkId) {
    const link = db.select().from(cloakedLinks).where(eq(cloakedLinks.id, step.ctaLinkId)).get();
    if (link) ctaUrl = `${baseUrl}/go/${normalizeSlug(link.slug)}`;
  }

  const { html, text } = renderEmailBodies({
    subject: chosenSubject,
    bodyMarkdown: step.bodyMarkdown,
    firstName: sub.firstName,
    unsubscribeUrl,
    ctaUrl,
  });

  const outcome = await deliverEmail({
    to: sub.email,
    subject: chosenSubject,
    html,
    text,
    unsubscribeUrl,
    forceSandbox: options?.forceSandbox,
  });

  db.update(emailDeliveries)
    .set({
      transport: outcome.transport,
      status: outcome.status,
      subject: chosenSubject,
      recipientEmail: sub.email,
      renderedHtml: html,
      renderedText: text,
      errorMessage: outcome.errorMessage ?? null,
      sentAt: now,
    })
    .where(eq(emailDeliveries.id, deliveryId))
    .run();

  return mapDeliveryRow(
    db.select().from(emailDeliveries).where(eq(emailDeliveries.id, deliveryId)).get()!
  );
}

export async function processPublicOptIn(
  input: {
    slug: string;
    email: string;
    firstName?: string;
    sourceClipId?: string;
    sourceLinkId?: string;
    experimentId?: string;
    armId?: string;
    tags?: string[];
  },
  baseUrl: string
) {
  const page = findLandingPageBySlug(input.slug);
  if (!page || !page.active) throw new Error("LANDING_PAGE_NOT_FOUND");

  const now = new Date().toISOString();
  const normalizedEmail = input.email.trim().toLowerCase();
  const existingSub = db
    .select()
    .from(subscribers)
    .where(eq(subscribers.email, normalizedEmail))
    .get();

  let subscriberId: string;
  if (existingSub) {
    subscriberId = existingSub.id;
    const mergedTags = Array.from(
      new Set([
        ...(Array.isArray(existingSub.tagsJson) ? existingSub.tagsJson : []),
        ...(input.tags || []),
        page.niche ? `niche:${page.niche}` : "optin",
      ])
    );
    db.update(subscribers)
      .set({
        firstName: input.firstName || existingSub.firstName,
        sourceClipId: input.sourceClipId || existingSub.sourceClipId,
        sourceLinkId: input.sourceLinkId || existingSub.sourceLinkId,
        sourceLpId: page.id,
        tagsJson: mergedTags,
        status: "active",
      })
      .where(eq(subscribers.id, subscriberId))
      .run();
  } else {
    subscriberId = `sub_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    db.insert(subscribers)
      .values({
        id: subscriberId,
        email: normalizedEmail,
        firstName: input.firstName || null,
        sourceClipId: input.sourceClipId || null,
        sourceLinkId: input.sourceLinkId || null,
        sourceLpId: page.id,
        tagsJson: Array.from(
          new Set([...(input.tags || []), page.niche ? `niche:${page.niche}` : "optin"])
        ),
        status: "active",
        unsubscribeToken: crypto.randomBytes(18).toString("hex"),
        createdAt: now,
      })
      .run();
  }

  const resolvedExperimentId = input.experimentId || page.experimentId || null;
  const resolvedArmId = input.armId || null;
  const optInEventId = `evt_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
  db.insert(attributionEvents)
    .values({
      id: optInEventId,
      eventType: "email_optin",
      clipId: input.sourceClipId || null,
      offerId: page.linkedOfferId,
      linkId: input.sourceLinkId || null,
      lpId: page.id,
      experimentId: resolvedExperimentId,
      armId: resolvedArmId,
      subscriberId,
      platform: "landing_page",
      subIdRaw: normalizeSlug(page.slug),
      amountUsd: 0,
      isRecurring: false,
      isSimulated: false,
      metadataJson: { email: normalizedEmail, slug: normalizeSlug(page.slug), armId: resolvedArmId },
      occurredAt: now,
    })
    .run();

  if (resolvedExperimentId && resolvedArmId) {
    recordConversionForArm(resolvedExperimentId, resolvedArmId, 0);
  }

  const targetSeq =
    (page.linkedSequenceId
      ? db.select().from(emailSequences).where(eq(emailSequences.id, page.linkedSequenceId)).get()
      : null) ||
    db.select().from(emailSequences).where(eq(emailSequences.triggerLpId, page.id)).get();

  const createdDeliveryIds: string[] = [];
  if (targetSeq && targetSeq.active) {
    const steps = db
      .select()
      .from(emailSteps)
      .where(eq(emailSteps.sequenceId, targetSeq.id))
      .orderBy(asc(emailSteps.stepOrder))
      .all()
      .filter((s) => s.active);

    for (const step of steps) {
      const deliveryId = `dlv_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
      const pickedSubject = selectEmailStepSubjectWithExperiment(step);
      const runAfter = new Date(Date.now() + Math.max(0, step.delayHours) * 3600_000).toISOString();
      db.insert(emailDeliveries)
        .values({
          id: deliveryId,
          subscriberId,
          stepId: step.id,
          variantKey: pickedSubject.variantKey,
          transport: getEmailSettings().liveEmailSendingEnabled
            ? getEmailSettings().provider
            : "sandbox",
          status: "queued",
          subject: pickedSubject.subject,
          recipientEmail: normalizedEmail,
          createdAt: now,
        })
        .run();

      jobQueue.enqueue({
        jobType: "email_drip_send",
        payload: { deliveryId, baseUrl },
        runAfter,
      });
      createdDeliveryIds.push(deliveryId);
    }
  }

  await jobQueue.flushDueOnce("email_drip_send", 25);

  const day0Delivery = createdDeliveryIds[0]
    ? db
        .select()
        .from(emailDeliveries)
        .where(eq(emailDeliveries.id, createdDeliveryIds[0]))
        .get()
    : null;

  const linkedOffer = page.linkedOfferId
    ? db.select().from(affiliateOffers).where(eq(affiliateOffers.id, page.linkedOfferId)).get()
    : null;
  const cloakedForOffer = page.linkedOfferId
    ? db
        .select()
        .from(cloakedLinks)
        .where(eq(cloakedLinks.defaultOfferId, page.linkedOfferId))
        .get()
    : null;

  const redirectUrl = cloakedForOffer
    ? `${baseUrl}/go/${normalizeSlug(cloakedForOffer.slug)}?platform=lp_bridge`
    : linkedOffer?.destinationUrl ?? null;

  return {
    subscriber: mapSubscriberRow(
      db.select().from(subscribers).where(eq(subscribers.id, subscriberId)).get()!
    ),
    optInEventId,
    queuedDeliveriesCount: createdDeliveryIds.length,
    day0Delivery: day0Delivery ? mapDeliveryRow(day0Delivery) : null,
    leadMagnetUrl: page.leadMagnetUrl,
    postOptInMonetization: (page.postOptinSlotJson ?? null) as PostOptInMonetizationSlot | null,
    redirectUrl,
  };
}

export async function sendTestDripToSandbox(input: {
  sequenceId: string;
  stepId?: string;
  recipientEmail: string;
  firstName?: string;
  baseUrl?: string;
}): Promise<EmailDeliveryRecord> {
  return queueSandboxDripDelivery(input, processSingleEmailDelivery);
}

export function registerEmailJobHandlers(): void {
  if (emailJobHandlersRegistered) return;
  emailJobHandlersRegistered = true;

  jobQueue.registerHandler("email_drip_send", async (payload) => {
    const deliveryId = typeof payload.deliveryId === "string" ? payload.deliveryId : "";
    const baseUrl = typeof payload.baseUrl === "string" ? payload.baseUrl : "http://localhost:3000";
    if (!deliveryId) return { skipped: true, reason: "Missing deliveryId" };
    const result = await processSingleEmailDelivery(deliveryId, { baseUrl });
    return { deliveryId, status: result?.status ?? "missing", transport: result?.transport ?? "sandbox" };
  });

  jobQueue.registerHandler("email_send", async (payload) => {
    if (typeof payload.deliveryId === "string" && payload.deliveryId) {
      const result = await processSingleEmailDelivery(payload.deliveryId);
      return { deliveryId: payload.deliveryId, status: result?.status ?? "missing" };
    }
    return { flushedDripDeliveries: await jobQueue.flushDueOnce("email_drip_send", 50) };
  });
}
