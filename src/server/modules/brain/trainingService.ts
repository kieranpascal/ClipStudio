import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  PlaybookDomain,
  PlaybookRuleRecord,
  SwipeFileEntry,
  TrainingFeedbackRecord,
} from "../../../shared/types";
import { decodeSwipeRef, encodeSwipeRef } from "../../ai/promptCompiler";
import { addPlaybookRule } from "../../ai/selfMem";
import { db } from "../../db/client";
import { trainingFeedback } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { coercePlaybookDomain, runScheduledSelfLearnCycle } from "./learningCycle";

export { runScheduledSelfLearnCycle };

function mapFeedbackRow(
  row: typeof trainingFeedback.$inferSelect
): TrainingFeedbackRecord {
  return {
    id: row.id,
    entryType: row.entryType as TrainingFeedbackRecord["entryType"],
    domain: row.domain,
    niche: row.niche,
    sourceRefId: row.sourceRefId,
    contentText: row.contentText,
    userNote: row.userNote,
    draftReply: row.draftReply,
    processedIntoRuleId: row.processedIntoRuleId,
    createdAt: row.createdAt,
  };
}

function mapSwipeRow(row: typeof trainingFeedback.$inferSelect): SwipeFileEntry {
  const ref = decodeSwipeRef(row.sourceRefId);
  return {
    ...mapFeedbackRow(row),
    platform: ref.platform,
    sourceUrl: ref.sourceUrl,
  };
}

export function recordTrainingFeedback(
  input: {
    entryType: "thumbs_up" | "thumbs_down" | "swipe_file" | "buying_intent_comment";
    domain?: string;
    niche?: string;
    sourceRefId?: string;
    contentText: string;
    userNote?: string;
  },
  userId?: string
): TrainingFeedbackRecord {
  const id = `tfb_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();

  db.insert(trainingFeedback)
    .values({
      id,
      entryType: input.entryType,
      domain: input.domain ?? "copilot",
      niche: input.niche ?? null,
      sourceRefId: input.sourceRefId ?? null,
      contentText: input.contentText,
      userNote: input.userNote ?? null,
      draftReply: null,
      processedIntoRuleId: null,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "training_feedback_recorded",
    entityType: "training_feedback",
    entityId: id,
    status: "executed",
    details: {
      entryType: input.entryType,
      domain: input.domain ?? "copilot",
      userId: userId ?? null,
    },
  });

  return mapFeedbackRow(
    db.select().from(trainingFeedback).where(eq(trainingFeedback.id, id)).get()!
  );
}

export function listTrainingFeedback(limit = 50): TrainingFeedbackRecord[] {
  return db
    .select()
    .from(trainingFeedback)
    .orderBy(desc(trainingFeedback.createdAt))
    .limit(limit)
    .all()
    .map(mapFeedbackRow);
}

export function promoteFeedbackToPlaybook(
  feedbackId: string,
  opts: {
    domain?: PlaybookDomain;
    niche?: string | null;
    platform?: string | null;
    ruleText?: string;
    rationale?: string;
    isAntiPattern?: boolean;
  } = {},
  userId?: string
):
  | { feedback: TrainingFeedbackRecord; rule: PlaybookRuleRecord }
  | { error: "NOT_FOUND" } {
  const row = db
    .select()
    .from(trainingFeedback)
    .where(eq(trainingFeedback.id, feedbackId))
    .get();
  if (!row) return { error: "NOT_FOUND" };

  const isNegative = opts.isAntiPattern ?? row.entryType === "thumbs_down";
  const ref = decodeSwipeRef(row.sourceRefId);
  const domain = opts.domain ?? coercePlaybookDomain(row.domain);
  const baseSnippet = (row.userNote || row.contentText).trim().slice(0, 220);
  const ruleText =
    opts.ruleText?.trim() ||
    (isNegative
      ? `Avoid pattern: ${baseSnippet}`
      : `Apply pattern: ${baseSnippet}`);

  const rule = addPlaybookRule(
    {
      domain,
      niche: opts.niche !== undefined ? opts.niche : row.niche,
      platform: opts.platform !== undefined ? opts.platform : ref.platform,
      ruleText,
      isAntiPattern: isNegative,
      confidenceScore: row.entryType === "swipe_file" ? 0.68 : 0.62,
      sampleSize: 1,
      liftPct: 0,
      status: "hypothesis",
      rationale:
        opts.rationale ||
        `Promoted from ${row.entryType} feedback (${row.id})`,
    },
    "user",
    userId ?? null
  );

  db.update(trainingFeedback)
    .set({ processedIntoRuleId: rule.id })
    .where(eq(trainingFeedback.id, feedbackId))
    .run();

  const updatedFeedback = mapFeedbackRow(
    db
      .select()
      .from(trainingFeedback)
      .where(eq(trainingFeedback.id, feedbackId))
      .get()!
  );

  writeAuditLog({
    actor: "user",
    action: "feedback_promoted_to_playbook",
    entityType: "training_feedback",
    entityId: feedbackId,
    status: "executed",
    details: {
      ruleId: rule.id,
      domain: rule.domain,
      isAntiPattern: rule.isAntiPattern,
      userId: userId ?? null,
    },
  });

  return { feedback: updatedFeedback, rule };
}

export function listSwipeFile(filters?: {
  domain?: string;
  niche?: string;
  platform?: string;
  q?: string;
}): SwipeFileEntry[] {
  const rows = db
    .select()
    .from(trainingFeedback)
    .where(eq(trainingFeedback.entryType, "swipe_file"))
    .orderBy(desc(trainingFeedback.createdAt))
    .limit(100)
    .all()
    .map(mapSwipeRow);

  return rows.filter((item) => {
    if (filters?.domain && item.domain !== filters.domain) return false;
    if (
      filters?.niche &&
      item.niche?.toLowerCase() !== filters.niche.toLowerCase()
    ) {
      return false;
    }
    if (
      filters?.platform &&
      item.platform?.toLowerCase() !== filters.platform.toLowerCase()
    ) {
      return false;
    }
    if (filters?.q) {
      const q = filters.q.toLowerCase();
      const hay = `${item.contentText} ${item.userNote || ""} ${item.niche || ""} ${item.platform || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function createSwipeFileEntry(
  input: {
    domain: PlaybookDomain;
    niche?: string;
    platform?: string;
    contentText: string;
    userNote?: string;
    sourceUrl?: string;
  },
  userId?: string
): SwipeFileEntry {
  const id = `swp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();
  const ref = encodeSwipeRef(input.platform, input.sourceUrl);

  db.insert(trainingFeedback)
    .values({
      id,
      entryType: "swipe_file",
      domain: input.domain,
      niche: input.niche ?? null,
      sourceRefId: ref,
      contentText: input.contentText,
      userNote: input.userNote ?? null,
      draftReply: null,
      processedIntoRuleId: null,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "swipe_file_created",
    entityType: "training_feedback",
    entityId: id,
    status: "executed",
    details: {
      domain: input.domain,
      niche: input.niche ?? null,
      platform: input.platform ?? null,
      userId: userId ?? null,
    },
  });

  return mapSwipeRow(
    db.select().from(trainingFeedback).where(eq(trainingFeedback.id, id)).get()!
  );
}

export function deleteSwipeFileEntry(id: string, userId?: string): boolean {
  const existing = db
    .select()
    .from(trainingFeedback)
    .where(eq(trainingFeedback.id, id))
    .get();
  if (!existing || existing.entryType !== "swipe_file") return false;

  db.delete(trainingFeedback).where(eq(trainingFeedback.id, id)).run();

  writeAuditLog({
    actor: "user",
    action: "swipe_file_deleted",
    entityType: "training_feedback",
    entityId: id,
    status: "executed",
    details: { domain: existing.domain, userId: userId ?? null },
  });
  return true;
}
