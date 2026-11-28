import crypto from "node:crypto";
import { asc, desc, eq } from "drizzle-orm";
import type { EmailSequenceRecord, EmailStepRecord } from "../../../shared/types";
import { db } from "../../db/client";
import { emailSequences, emailSteps } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { normalizeSlug } from "../affiliates/urlSafety";

export function mapStepRow(row: typeof emailSteps.$inferSelect): EmailStepRecord {
  return {
    id: row.id,
    sequenceId: row.sequenceId,
    stepOrder: row.stepOrder,
    delayHours: row.delayHours,
    delayDays: Number((row.delayHours / 24).toFixed(2)),
    subjectA: row.subjectA,
    subjectB: row.subjectB,
    bodyMarkdown: row.bodyMarkdown,
    ctaLinkId: row.ctaLinkId,
    ctaLinkSlug: row.ctaLinkSlug,
    experimentId: row.experimentId,
    active: row.active,
  };
}

export function listSequences(): EmailSequenceRecord[] {
  const seqRows = db.select().from(emailSequences).orderBy(desc(emailSequences.createdAt)).all();
  const stepRows = db.select().from(emailSteps).orderBy(asc(emailSteps.stepOrder)).all();
  const bySeq = new Map<string, EmailStepRecord[]>();
  for (const s of stepRows) {
    const arr = bySeq.get(s.sequenceId) || [];
    arr.push(mapStepRow(s));
    bySeq.set(s.sequenceId, arr);
  }
  return seqRows.map((seq) => ({
    id: seq.id,
    name: seq.name,
    niche: seq.niche,
    triggerLpId: seq.triggerLpId,
    linkedOfferId: seq.linkedOfferId,
    active: seq.active,
    createdAt: seq.createdAt,
    steps: bySeq.get(seq.id) || [],
  }));
}

export function createSequence(
  input: {
    name: string;
    niche?: string | null;
    triggerLpId?: string | null;
    linkedOfferId?: string | null;
    active?: boolean;
  },
  actorUserId?: string
): EmailSequenceRecord {
  const id = `seq_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();
  db.insert(emailSequences)
    .values({
      id,
      name: input.name,
      niche: input.niche ?? null,
      triggerLpId: input.triggerLpId ?? null,
      linkedOfferId: input.linkedOfferId ?? null,
      active: input.active ?? true,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "email_sequence_created",
    entityType: "email_sequence",
    entityId: id,
    status: "executed",
    details: { name: input.name, userId: actorUserId ?? null },
  });

  return listSequences().find((s) => s.id === id)!;
}

export function updateSequence(
  id: string,
  patch: Partial<{
    name: string;
    niche: string | null;
    triggerLpId: string | null;
    linkedOfferId: string | null;
    active: boolean;
  }>
): EmailSequenceRecord | null {
  const existing = db.select().from(emailSequences).where(eq(emailSequences.id, id)).get();
  if (!existing) return null;

  db.update(emailSequences)
    .set({
      name: patch.name ?? existing.name,
      niche: patch.niche !== undefined ? patch.niche : existing.niche,
      triggerLpId: patch.triggerLpId !== undefined ? patch.triggerLpId : existing.triggerLpId,
      linkedOfferId:
        patch.linkedOfferId !== undefined ? patch.linkedOfferId : existing.linkedOfferId,
      active: patch.active ?? existing.active,
    })
    .where(eq(emailSequences.id, id))
    .run();

  return listSequences().find((s) => s.id === id) || null;
}

export function deleteSequence(id: string): boolean {
  return db.delete(emailSequences).where(eq(emailSequences.id, id)).run().changes > 0;
}

export function addSequenceStep(
  sequenceId: string,
  input: {
    stepOrder?: number;
    delayDays?: number;
    delayHours?: number;
    subjectA: string;
    subjectB?: string | null;
    bodyMarkdown: string;
    ctaLinkId?: string | null;
    ctaLinkSlug?: string | null;
    experimentId?: string | null;
    active?: boolean;
  }
): EmailStepRecord | null {
  const seq = db.select().from(emailSequences).where(eq(emailSequences.id, sequenceId)).get();
  if (!seq) return null;

  const existingSteps = db
    .select()
    .from(emailSteps)
    .where(eq(emailSteps.sequenceId, sequenceId))
    .all();

  const stepOrder = input.stepOrder ?? existingSteps.length;
  const delayHours =
    input.delayHours !== undefined
      ? input.delayHours
      : input.delayDays !== undefined
        ? Math.round(input.delayDays * 24)
        : stepOrder === 0
          ? 0
          : stepOrder * 48;

  const id = `stp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  db.insert(emailSteps)
    .values({
      id,
      sequenceId,
      stepOrder,
      delayHours,
      subjectA: input.subjectA,
      subjectB: input.subjectB ?? null,
      bodyMarkdown: input.bodyMarkdown,
      ctaLinkId: input.ctaLinkId ?? null,
      ctaLinkSlug: input.ctaLinkSlug ? normalizeSlug(input.ctaLinkSlug) : null,
      experimentId: input.experimentId ?? null,
      active: input.active ?? true,
    })
    .run();

  return mapStepRow(db.select().from(emailSteps).where(eq(emailSteps.id, id)).get()!);
}

export function updateSequenceStep(
  stepId: string,
  patch: Partial<{
    stepOrder: number;
    delayDays: number;
    delayHours: number;
    subjectA: string;
    subjectB: string | null;
    bodyMarkdown: string;
    ctaLinkId: string | null;
    ctaLinkSlug: string | null;
    active: boolean;
  }>
): EmailStepRecord | null {
  const existing = db.select().from(emailSteps).where(eq(emailSteps.id, stepId)).get();
  if (!existing) return null;

  const delayHours =
    patch.delayHours !== undefined
      ? patch.delayHours
      : patch.delayDays !== undefined
        ? Math.round(patch.delayDays * 24)
        : existing.delayHours;

  db.update(emailSteps)
    .set({
      stepOrder: patch.stepOrder ?? existing.stepOrder,
      delayHours,
      subjectA: patch.subjectA ?? existing.subjectA,
      subjectB: patch.subjectB !== undefined ? patch.subjectB : existing.subjectB,
      bodyMarkdown: patch.bodyMarkdown ?? existing.bodyMarkdown,
      ctaLinkId: patch.ctaLinkId !== undefined ? patch.ctaLinkId : existing.ctaLinkId,
      ctaLinkSlug:
        patch.ctaLinkSlug !== undefined
          ? patch.ctaLinkSlug
            ? normalizeSlug(patch.ctaLinkSlug)
            : null
          : existing.ctaLinkSlug,
      active: patch.active ?? existing.active,
    })
    .where(eq(emailSteps.id, stepId))
    .run();

  return mapStepRow(db.select().from(emailSteps).where(eq(emailSteps.id, stepId)).get()!);
}

export function deleteSequenceStep(stepId: string): boolean {
  return db.delete(emailSteps).where(eq(emailSteps.id, stepId)).run().changes > 0;
}
