import { desc, eq, inArray } from "drizzle-orm";
import type {
  AuditActor,
  PlaybookDomain,
  PlaybookRuleRecord,
  PlaybookRuleStatus,
} from "../../shared/types";
import { db } from "../db/client";
import { playbookRules } from "../db/schema";
import { writeAuditLog } from "../modules/auth/audit";

export function mapPlaybookRuleRow(
  row: typeof playbookRules.$inferSelect
): PlaybookRuleRecord {
  return {
    id: row.id,
    domain: row.domain as PlaybookDomain,
    niche: row.niche,
    platform: row.platform,
    ruleText: row.ruleText,
    isAntiPattern: row.isAntiPattern,
    confidenceScore: row.confidenceScore,
    sampleSize: row.sampleSize,
    liftPct: row.liftPct,
    status: row.status as PlaybookRuleStatus,
    rationale: row.rationale,
    supersedesId: row.supersedesId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function scoreRuleForContext(
  rule: PlaybookRuleRecord,
  niche?: string | null,
  platform?: string | null
): number {
  const base = rule.confidenceScore * Math.log(Math.max(1, rule.sampleSize) + 1);
  let bonus = 0;
  if (niche && rule.niche && rule.niche.toLowerCase() === niche.toLowerCase()) {
    bonus += 0.35;
  }
  if (platform && rule.platform && rule.platform.toLowerCase() === platform.toLowerCase()) {
    bonus += 0.25;
  }
  return Number((base + bonus).toFixed(4));
}

export function listPlaybookRules(filters?: {
  domain?: PlaybookDomain;
  niche?: string;
  platform?: string;
  status?: PlaybookRuleStatus;
  isAntiPattern?: boolean;
  search?: string;
}): PlaybookRuleRecord[] {
  const rows = db
    .select()
    .from(playbookRules)
    .orderBy(desc(playbookRules.updatedAt))
    .all()
    .map(mapPlaybookRuleRow);

  return rows.filter((r) => {
    if (filters?.domain && r.domain !== filters.domain) return false;
    if (filters?.status && r.status !== filters.status) return false;
    if (filters?.isAntiPattern !== undefined && r.isAntiPattern !== filters.isAntiPattern) {
      return false;
    }
    if (filters?.niche && r.niche && r.niche.toLowerCase() !== filters.niche.toLowerCase()) {
      return false;
    }
    if (
      filters?.platform &&
      r.platform &&
      r.platform.toLowerCase() !== filters.platform.toLowerCase()
    ) {
      return false;
    }
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      const hay = `${r.ruleText} ${r.rationale || ""} ${r.niche || ""} ${r.platform || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getPlaybookRule(id: string): PlaybookRuleRecord | null {
  const row = db.select().from(playbookRules).where(eq(playbookRules.id, id)).get();
  return row ? mapPlaybookRuleRow(row) : null;
}

export function listPlaybookRulesByIds(ids: string[]): PlaybookRuleRecord[] {
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.length === 0) return [];
  return db
    .select()
    .from(playbookRules)
    .where(inArray(playbookRules.id, uniqueIds))
    .all()
    .map(mapPlaybookRuleRow);
}

export function deletePlaybookRule(
  id: string,
  actor: AuditActor = "user",
  userId?: string | null
): boolean {
  const existing = getPlaybookRule(id);
  if (!existing) return false;

  db.delete(playbookRules).where(eq(playbookRules.id, id)).run();

  writeAuditLog({
    actor,
    action: "selfmem_delete",
    entityType: "playbook_rule",
    entityId: id,
    status: "executed",
    details: {
      deletedRuleText: existing.ruleText,
      domain: existing.domain,
      status: existing.status,
      userId: userId ?? null,
    },
  });
  return true;
}
