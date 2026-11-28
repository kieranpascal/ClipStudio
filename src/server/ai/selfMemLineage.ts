import { desc } from "drizzle-orm";
import type {
  AuditActor,
  AuditLogRecord,
  PlaybookLineageResponse,
  PlaybookRollbackResponse,
  PlaybookRuleRecord,
} from "../../shared/types";
import { db } from "../db/client";
import { auditLogs, experiments } from "../db/schema";
import { writeAuditLog } from "../modules/auth/audit";
import { getPlaybookRule, listPlaybookRules, replacePlaybookRule } from "./selfMem";

export function getPlaybookRuleLineage(ruleId: string): PlaybookLineageResponse | null {
  const rootTarget = getPlaybookRule(ruleId);
  if (!rootTarget) return null;

  const allRules = listPlaybookRules({});
  const byId = new Map<string, PlaybookRuleRecord>(allRules.map((r) => [r.id, r]));

  // Walk ancestors via supersedesId
  const ancestors: PlaybookRuleRecord[] = [];
  const visited = new Set<string>([rootTarget.id]);
  let cursor = rootTarget.supersedesId ? byId.get(rootTarget.supersedesId) : undefined;
  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id);
    ancestors.unshift(cursor);
    cursor = cursor.supersedesId ? byId.get(cursor.supersedesId) : undefined;
  }

  // Collect descendants referencing target or its descendants
  const lineageIds = new Set<string>([...visited]);
  let added = true;
  const descendants: PlaybookRuleRecord[] = [];
  while (added) {
    added = false;
    for (const r of allRules) {
      if (!lineageIds.has(r.id) && r.supersedesId && lineageIds.has(r.supersedesId)) {
        lineageIds.add(r.id);
        descendants.push(r);
        added = true;
      }
    }
  }

  descendants.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const timeline = [...ancestors, rootTarget, ...descendants];

  const linkedExperiments = db
    .select()
    .from(experiments)
    .all()
    .filter((e) => e.promotedRuleId && lineageIds.has(e.promotedRuleId))
    .map((e) => ({
      id: e.id,
      name: e.name,
      stage: e.stage,
      status: e.status,
      winnerArmId: e.winnerArmId,
      confidencePct: e.confidencePct,
      promotedRuleId: e.promotedRuleId,
    }));

  const auditTrail: AuditLogRecord[] = db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(200)
    .all()
    .filter((a) => a.entityType === "playbook_rule" && a.entityId && lineageIds.has(a.entityId))
    .slice(0, 40)
    .map((a) => ({
      id: a.id,
      actor: a.actor as AuditLogRecord["actor"],
      action: a.action,
      entityType: a.entityType,
      entityId: a.entityId,
      status: a.status as AuditLogRecord["status"],
      details: a.detailsJson ?? null,
      createdAt: a.createdAt,
    }));

  return {
    rule: rootTarget,
    timeline,
    linkedExperiments,
    auditTrail,
  };
}

export function rollbackPlaybookRule(
  currentRuleId: string,
  targetRuleId: string,
  rationale?: string,
  actor: AuditActor = "user",
  userId?: string | null
): PlaybookRollbackResponse | null {
  const lineage = getPlaybookRuleLineage(currentRuleId);
  if (!lineage) return null;

  const targetRule = lineage.timeline.find((r) => r.id === targetRuleId);
  if (!targetRule) {
    throw new Error("TARGET_NOT_IN_LINEAGE");
  }
  if (targetRule.id === currentRuleId) {
    throw new Error("CANNOT_ROLLBACK_TO_SELF");
  }

  const replaced = replacePlaybookRule(
    currentRuleId,
    {
      ruleText: targetRule.ruleText,
      domain: targetRule.domain,
      niche: targetRule.niche,
      platform: targetRule.platform,
      confidenceScore: targetRule.confidenceScore,
      sampleSize: targetRule.sampleSize,
      liftPct: targetRule.liftPct,
      status: targetRule.status === "retired_fatigued" ? "testing" : targetRule.status,
      rationale: rationale?.trim() || `Rolled back from ${currentRuleId} to version ${targetRule.id}`,
      markPreviousAntiPattern: false,
    },
    actor,
    userId
  );

  if (!replaced) return null;

  writeAuditLog({
    actor,
    action: "selfmem_rollback",
    entityType: "playbook_rule",
    entityId: replaced.replacement.id,
    status: "executed",
    details: {
      rolledBackFromId: currentRuleId,
      restoredSourceId: targetRuleId,
      rationale: replaced.replacement.rationale,
      userId: userId ?? null,
    },
  });

  return {
    restoredRule: replaced.replacement,
    retiredRule: replaced.previous,
    rolledBackFromId: currentRuleId,
    restoredSourceId: targetRuleId,
  };
}
