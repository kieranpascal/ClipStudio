import crypto from "node:crypto";
import { asc, desc, eq } from "drizzle-orm";
import type { EmailDeliveryRecord } from "../../../shared/types";
import { db } from "../../db/client";
import { emailDeliveries, emailSequences, emailSteps, subscribers } from "../../db/schema";
import { getEmailSettings } from "./emailTransport";

export function mapDeliveryRow(row: typeof emailDeliveries.$inferSelect): EmailDeliveryRecord {
  return {
    id: row.id,
    subscriberId: row.subscriberId,
    stepId: row.stepId,
    variantKey: (row.variantKey as "A" | "B") || "A",
    transport: (row.transport as EmailDeliveryRecord["transport"]) || "sandbox",
    status: row.status as EmailDeliveryRecord["status"],
    subject: row.subject,
    recipientEmail: row.recipientEmail,
    renderedHtml: row.renderedHtml,
    renderedText: row.renderedText,
    errorMessage: row.errorMessage,
    openedAt: row.openedAt,
    clickedAt: row.clickedAt,
    sentAt: row.sentAt,
    createdAt: row.createdAt,
  };
}

export function listSandboxInbox(limit = 50): {
  deliveries: EmailDeliveryRecord[];
  settings: ReturnType<typeof getEmailSettings>;
} {
  const rows = db
    .select()
    .from(emailDeliveries)
    .orderBy(desc(emailDeliveries.createdAt), desc(emailDeliveries.sentAt))
    .limit(limit)
    .all()
    .map(mapDeliveryRow);

  return {
    deliveries: rows,
    settings: getEmailSettings(),
  };
}

export async function queueSandboxDripDelivery(
  input: {
    sequenceId: string;
    stepId?: string;
    recipientEmail: string;
    firstName?: string;
    baseUrl?: string;
  },
  deliverFn: (
    deliveryId: string,
    options?: { baseUrl?: string; forceSandbox?: boolean }
  ) => Promise<EmailDeliveryRecord | null>
): Promise<EmailDeliveryRecord> {
  const seq = db.select().from(emailSequences).where(eq(emailSequences.id, input.sequenceId)).get();
  if (!seq) throw new Error("SEQUENCE_NOT_FOUND");

  const steps = db
    .select()
    .from(emailSteps)
    .where(eq(emailSteps.sequenceId, seq.id))
    .orderBy(asc(emailSteps.stepOrder))
    .all();
  const targetStep = input.stepId ? steps.find((s) => s.id === input.stepId) : steps[0];
  if (!targetStep) throw new Error("STEP_NOT_FOUND");

  const now = new Date().toISOString();
  const email = input.recipientEmail.trim().toLowerCase();
  let sub = db.select().from(subscribers).where(eq(subscribers.email, email)).get();
  if (!sub) {
    const id = `sub_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    db.insert(subscribers)
      .values({
        id,
        email,
        firstName: input.firstName || "Creator",
        tagsJson: ["sandbox_test"],
        status: "active",
        unsubscribeToken: crypto.randomBytes(18).toString("hex"),
        createdAt: now,
      })
      .run();
    sub = db.select().from(subscribers).where(eq(subscribers.id, id)).get()!;
  }

  const deliveryId = `dlv_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
  db.insert(emailDeliveries)
    .values({
      id: deliveryId,
      subscriberId: sub.id,
      stepId: targetStep.id,
      variantKey: "A",
      transport: "sandbox",
      status: "queued",
      subject: targetStep.subjectA,
      recipientEmail: email,
      createdAt: now,
    })
    .run();

  const delivered = await deliverFn(deliveryId, {
    baseUrl: input.baseUrl,
    forceSandbox: true,
  });
  return delivered!;
}
