import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import type {
  AuditActor,
  PlaybookDomain,
  PlaybookRuleRecord,
  PlaybookRuleStatus,
} from "../../shared/types";
import { db } from "../db/client";
import { playbookRules } from "../db/schema";
import { writeAuditLog } from "../modules/auth/audit";
import {
  deletePlaybookRule,
  getPlaybookRule,
  listPlaybookRules,
  listPlaybookRulesByIds,
  scoreRuleForContext,
} from "./selfMemQueries";

export { deletePlaybookRule, getPlaybookRule, listPlaybookRules, scoreRuleForContext };

const STATUS_PROMOTE_ORDER: PlaybookRuleStatus[] = [
  "hypothesis",
  "testing",
  "proven_winner",
];

export function addPlaybookRule(
  input: {
    domain: PlaybookDomain;
    niche?: string | null;
    platform?: string | null;
    ruleText: string;
    isAntiPattern?: boolean;
    confidenceScore?: number;
    sampleSize?: number;
    liftPct?: number;
    status?: PlaybookRuleStatus;
    rationale?: string | null;
    supersedesId?: string | null;
  },
  actor: AuditActor = "user",
  userId?: string | null
): PlaybookRuleRecord {
  const now = new Date().toISOString();
  const id = `pbr_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const status: PlaybookRuleStatus = input.status ?? "hypothesis";
  const isAntiPattern = input.isAntiPattern ?? status === "retired_fatigued";
  const confidenceScore = Number((input.confidenceScore ?? 0.6).toFixed(3));
  const sampleSize = Math.max(1, input.sampleSize ?? 1);
  const liftPct = Number((input.liftPct ?? 0).toFixed(2));

  db.insert(playbookRules)
    .values({
      id,
      domain: input.domain,
      niche: input.niche ?? null,
      platform: input.platform ?? null,
      ruleText: input.ruleText,
      isAntiPattern,
      confidenceScore,
      sampleSize,
      liftPct,
      status,
      rationale: input.rationale ?? "Added to SelfMem Playbook",
      supersedesId: input.supersedesId ?? null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const created = getPlaybookRule(id)!;
  writeAuditLog({
    actor,
    action: "selfmem_add",
    entityType: "playbook_rule",
    entityId: id,
    status: "executed",
    details: {
      domain: created.domain,
      status: created.status,
      confidenceScore: created.confidenceScore,
      sampleSize: created.sampleSize,
      rationale: created.rationale,
      supersedesId: created.supersedesId,
      userId: userId ?? null,
    },
  });
  return created;
}

export function updatePlaybookRule(
  id: string,
  patch: {
    domain?: PlaybookDomain;
    niche?: string | null;
    platform?: string | null;
    ruleText?: string;
    isAntiPattern?: boolean;
    confidenceScore?: number;
    sampleSize?: number;
    liftPct?: number;
    status?: PlaybookRuleStatus;
    rationale?: string | null;
  },
  actor: AuditActor = "user",
  userId?: string | null
): PlaybookRuleRecord | null {
  const existing = getPlaybookRule(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  db.update(playbookRules)
    .set({
      domain: patch.domain ?? existing.domain,
      niche: patch.niche !== undefined ? patch.niche : existing.niche,
      platform: patch.platform !== undefined ? patch.platform : existing.platform,
      ruleText: patch.ruleText ?? existing.ruleText,
      isAntiPattern:
        patch.isAntiPattern !== undefined ? patch.isAntiPattern : existing.isAntiPattern,
      confidenceScore: patch.confidenceScore ?? existing.confidenceScore,
      sampleSize: patch.sampleSize ?? existing.sampleSize,
      liftPct: patch.liftPct ?? existing.liftPct,
      status: patch.status ?? existing.status,
      rationale: patch.rationale !== undefined ? patch.rationale : existing.rationale,
      updatedAt: now,
    })
    .where(eq(playbookRules.id, id))
    .run();

  const updated = getPlaybookRule(id)!;
  writeAuditLog({
    actor,
    action: "selfmem_update",
    entityType: "playbook_rule",
    entityId: id,
    status: "executed",
    details: {
      previousStatus: existing.status,
      nextStatus: updated.status,
      confidenceScore: updated.confidenceScore,
      sampleSize: updated.sampleSize,
      rationale: updated.rationale,
      userId: userId ?? null,
    },
  });
  return updated;
}

export function promotePlaybookRule(
  id: string,
  opts?: {
    targetStatus?: PlaybookRuleStatus;
    confidenceScore?: number;
    sampleSize?: number;
    liftPct?: number;
    rationale?: string | null;
  },
  actor: AuditActor = "user",
  userId?: string | null
): PlaybookRuleRecord | null {
  const existing = getPlaybookRule(id);
  if (!existing) return null;

  const currentIdx = STATUS_PROMOTE_ORDER.indexOf(existing.status);
  const nextAutoStatus: PlaybookRuleStatus =
    existing.status === "retired_fatigued"
      ? "testing"
      : currentIdx >= 0 && currentIdx < STATUS_PROMOTE_ORDER.length - 1
        ? STATUS_PROMOTE_ORDER[currentIdx + 1]
        : "proven_winner";

  const targetStatus = opts?.targetStatus ?? nextAutoStatus;
  const nextConfidence =
    opts?.confidenceScore ??
    Number(
      Math.min(
        0.99,
        existing.confidenceScore + (targetStatus === "proven_winner" ? 0.14 : 0.1)
      ).toFixed(3)
    );
  const nextSampleSize = opts?.sampleSize ?? Math.max(existing.sampleSize + 1, existing.sampleSize);
  const now = new Date().toISOString();

  db.update(playbookRules)
    .set({
      status: targetStatus,
      isAntiPattern: false,
      confidenceScore: nextConfidence,
      sampleSize: nextSampleSize,
      liftPct: opts?.liftPct ?? existing.liftPct,
      rationale: opts?.rationale ?? `Promoted ${existing.status} -> ${targetStatus}`,
      updatedAt: now,
    })
    .where(eq(playbookRules.id, id))
    .run();

  const updated = getPlaybookRule(id)!;
  writeAuditLog({
    actor,
    action: "selfmem_promote",
    entityType: "playbook_rule",
    entityId: id,
    status: "executed",
    details: {
      fromStatus: existing.status,
      toStatus: updated.status,
      confidenceScore: updated.confidenceScore,
      sampleSize: updated.sampleSize,
      rationale: updated.rationale,
      userId: userId ?? null,
    },
  });
  return updated;
}

export function demotePlaybookRule(
  id: string,
  opts?: {
    retire?: boolean;
    isAntiPattern?: boolean;
    confidenceScore?: number;
    rationale?: string | null;
  },
  actor: AuditActor = "user",
  userId?: string | null
): PlaybookRuleRecord | null {
  const existing = getPlaybookRule(id);
  if (!existing) return null;

  let nextStatus: PlaybookRuleStatus;
  if (opts?.retire) {
    nextStatus = "retired_fatigued";
  } else if (existing.status === "proven_winner") {
    nextStatus = "testing";
  } else if (existing.status === "testing") {
    nextStatus = "hypothesis";
  } else {
    nextStatus = "retired_fatigued";
  }

  const isAntiPattern =
    opts?.isAntiPattern ?? (nextStatus === "retired_fatigued" ? true : existing.isAntiPattern);
  const nextConfidence =
    opts?.confidenceScore ?? Number(Math.max(0.1, existing.confidenceScore - 0.15).toFixed(3));
  const now = new Date().toISOString();

  db.update(playbookRules)
    .set({
      status: nextStatus,
      isAntiPattern,
      confidenceScore: nextConfidence,
      rationale: opts?.rationale ?? `Demoted ${existing.status} -> ${nextStatus}`,
      updatedAt: now,
    })
    .where(eq(playbookRules.id, id))
    .run();

  const updated = getPlaybookRule(id)!;
  writeAuditLog({
    actor,
    action: nextStatus === "retired_fatigued" ? "selfmem_retire" : "selfmem_demote",
    entityType: "playbook_rule",
    entityId: id,
    status: "executed",
    details: {
      fromStatus: existing.status,
      toStatus: updated.status,
      isAntiPattern: updated.isAntiPattern,
      confidenceScore: updated.confidenceScore,
      sampleSize: updated.sampleSize,
      rationale: updated.rationale,
      userId: userId ?? null,
    },
  });
  return updated;
}

export function replacePlaybookRule(
  previousId: string,
  input: {
    ruleText: string;
    domain?: PlaybookDomain;
    niche?: string | null;
    platform?: string | null;
    confidenceScore?: number;
    sampleSize?: number;
    liftPct?: number;
    status?: PlaybookRuleStatus;
    rationale?: string | null;
    markPreviousAntiPattern?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string | null
): { previous: PlaybookRuleRecord; replacement: PlaybookRuleRecord } | null {
  const prev = getPlaybookRule(previousId);
  if (!prev) return null;

  const markAnti = input.markPreviousAntiPattern ?? true;
  const retiredPrev = demotePlaybookRule(
    previousId,
    {
      retire: true,
      isAntiPattern: markAnti,
      rationale: input.rationale || `Superseded by updated ${prev.domain} rule`,
    },
    actor,
    userId
  )!;

  const replacement = addPlaybookRule(
    {
      domain: input.domain ?? prev.domain,
      niche: input.niche !== undefined ? input.niche : prev.niche,
      platform: input.platform !== undefined ? input.platform : prev.platform,
      ruleText: input.ruleText,
      isAntiPattern: false,
      confidenceScore: input.confidenceScore ?? Math.max(0.65, prev.confidenceScore),
      sampleSize: input.sampleSize ?? 1,
      liftPct: input.liftPct ?? prev.liftPct,
      status: input.status ?? "testing",
      rationale: input.rationale || `Replaces rule ${prev.id}`,
      supersedesId: prev.id,
    },
    actor,
    userId
  );

  writeAuditLog({
    actor,
    action: "selfmem_replace",
    entityType: "playbook_rule",
    entityId: replacement.id,
    status: "executed",
    details: {
      previousId: prev.id,
      replacementId: replacement.id,
      supersedesId: replacement.supersedesId,
      rationale: replacement.rationale,
      userId: userId ?? null,
    },
  });

  return { previous: retiredPrev, replacement };
}

export function mergePlaybookRules(
  input: {
    sourceRuleIds: string[];
    mergedRuleText: string;
    domain?: PlaybookDomain;
    niche?: string | null;
    platform?: string | null;
    status?: PlaybookRuleStatus;
    rationale?: string;
  },
  actor: AuditActor = "user",
  userId?: string | null
): { merged: PlaybookRuleRecord; retiredIds: string[] } | { error: "NOT_ENOUGH_RULES" } {
  const rows = listPlaybookRulesByIds(input.sourceRuleIds);

  if (rows.length < 2) {
    return { error: "NOT_ENOUGH_RULES" };
  }

  const totalSamples = rows.reduce((sum, r) => sum + Math.max(1, r.sampleSize), 0);
  const weightedConfidence =
    rows.reduce((sum, r) => sum + r.confidenceScore * Math.max(1, r.sampleSize), 0) /
    totalSamples;
  const weightedLift =
    rows.reduce((sum, r) => sum + r.liftPct * Math.max(1, r.sampleSize), 0) / totalSamples;

  const primary = rows[0];
  const hasWinner = rows.some((r) => r.status === "proven_winner");
  const merged = addPlaybookRule(
    {
      domain: input.domain ?? primary.domain,
      niche: input.niche !== undefined ? input.niche : primary.niche,
      platform: input.platform !== undefined ? input.platform : primary.platform,
      ruleText: input.mergedRuleText,
      isAntiPattern: false,
      confidenceScore: Number(Math.min(0.99, weightedConfidence).toFixed(3)),
      sampleSize: totalSamples,
      liftPct: Number(weightedLift.toFixed(2)),
      status: input.status ?? (hasWinner ? "proven_winner" : "testing"),
      rationale: input.rationale || `Merged ${rows.length} rules (${rows.map((r) => r.id).join(", ")})`,
      supersedesId: primary.id,
    },
    actor,
    userId
  );

  const now = new Date().toISOString();
  for (const r of rows) {
    db.update(playbookRules)
      .set({
        status: "retired_fatigued",
        isAntiPattern: false,
        rationale: `Consolidated into merged rule ${merged.id}`,
        updatedAt: now,
      })
      .where(eq(playbookRules.id, r.id))
      .run();
  }

  writeAuditLog({
    actor,
    action: "selfmem_merge",
    entityType: "playbook_rule",
    entityId: merged.id,
    status: "executed",
    details: {
      mergedFrom: rows.map((r) => r.id),
      combinedSampleSize: totalSamples,
      confidenceScore: merged.confidenceScore,
      rationale: merged.rationale,
      userId: userId ?? null,
    },
  });

  return { merged, retiredIds: rows.map((r) => r.id) };
}
