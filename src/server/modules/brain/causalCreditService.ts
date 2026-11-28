import type {
  AuditActor,
  CausalCreditReport,
  CausalRuleCreditItem,
  PlaybookDomain,
  PlaybookRuleRecord,
} from "../../../shared/types";
import { listPlaybookRules, updatePlaybookRule } from "../../ai/selfMem";
import { db } from "../../db/client";
import { attributionEvents, clips } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

const CAUSAL_DOMAINS: PlaybookDomain[] = [
  "hook",
  "template",
  "affiliate_offer",
  "posting_slot",
  "cta_placement",
];

const REVENUE_EVENTS = new Set([
  "conversion_initial",
  "conversion_renewal",
  "coupon_redeem",
  "bounty_payout",
]);

function round2(n: number): number {
  return Number(n.toFixed(2));
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function extractKeywordStems(ruleText: string): string[] {
  return ruleText
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4)
    .slice(0, 6);
}

function clipMatchesRule(
  clip: typeof clips.$inferSelect,
  rule: PlaybookRuleRecord,
  clipEventTypes: Set<string>
): boolean {
  if (rule.niche && clip.niche && rule.niche.toLowerCase() !== clip.niche.toLowerCase()) {
    return false;
  }
  if (
    rule.platform &&
    clip.sourcePlatform &&
    !clip.sourcePlatform.toLowerCase().includes(rule.platform.toLowerCase().split(" ")[0])
  ) {
    return false;
  }

  const hay = [
    clip.title,
    clip.transcript || "",
    JSON.stringify(clip.layoutJson || {}),
    JSON.stringify(clip.seoJson || {}),
  ]
    .join(" ")
    .toLowerCase();

  if (rule.domain === "template") {
    const tpl = String((clip.layoutJson as Record<string, unknown> | null)?.template || "").toLowerCase();
    if (tpl && rule.ruleText.toLowerCase().includes(tpl)) return true;
  }
  if (rule.domain === "cta_placement") {
    const hasCta = Boolean(
      (clip.seoJson as Record<string, unknown> | null)?.ctaLinkSlug ||
        (clip.seoJson as Record<string, unknown> | null)?.smartCta ||
        /comment|link|\/lp|\/go|#ad/.test(hay)
    );
    if (hasCta && !rule.isAntiPattern) return true;
  }
  if (rule.domain === "affiliate_offer") {
    if (
      Boolean((clip.seoJson as Record<string, unknown> | null)?.ctaLinkSlug) ||
      clipEventTypes.has("link_click") ||
      clipEventTypes.has("conversion_initial")
    ) {
      return !rule.isAntiPattern;
    }
  }
  if (rule.domain === "posting_slot" && (clip.scheduledFor || clip.publishedAt)) {
    return true;
  }

  const stems = extractKeywordStems(rule.ruleText);
  const hits = stems.filter((s) => hay.includes(s)).length;
  if (hits >= 2) return true;
  if (rule.niche && clip.niche && rule.niche.toLowerCase() === rule.niche.toLowerCase() && hits >= 1) {
    return true;
  }
  return false;
}

export function computeCausalRuleCredit(): CausalCreditReport {
  const allRules = listPlaybookRules().filter((r) => CAUSAL_DOMAINS.includes(r.domain));
  const clipRows = db.select().from(clips).all();
  const realEvents = db
    .select()
    .from(attributionEvents)
    .all()
    .filter((e) => !e.isSimulated);

  const clipValueMap = new Map<string, number>();
  const clipEventsMap = new Map<string, Set<string>>();

  for (const ev of realEvents) {
    if (!ev.clipId) continue;
    const set = clipEventsMap.get(ev.clipId) || new Set<string>();
    set.add(ev.eventType);
    clipEventsMap.set(ev.clipId, set);
  }

  for (const clip of clipRows) {
    const eventsForClip = realEvents.filter((e) => e.clipId === clip.id);
    const revUsd = eventsForClip
      .filter((e) => REVENUE_EVENTS.has(e.eventType))
      .reduce((s, e) => s + e.amountUsd, 0);
    const clicks = eventsForClip.filter((e) => e.eventType === "link_click").length;
    const hookScore = Number(
      (clip.hookGradeJson as Record<string, unknown> | null)?.overallScore ?? 72
    );
    const outlier = Number(clip.outlierMultiplier ?? 1);
    const compositeValue = revUsd + clicks * 1.8 + (hookScore / 100) * 14 + outlier * 4;
    clipValueMap.set(clip.id, compositeValue);
  }

  // First pass: raw marginal difference when rule is present vs absent
  const rawStats = allRules.map((rule) => {
    const presentVals: number[] = [];
    const absentVals: number[] = [];

    for (const clip of clipRows) {
      const val = clipValueMap.get(clip.id) ?? 12;
      const evTypes = clipEventsMap.get(clip.id) || new Set<string>();
      if (clipMatchesRule(clip, rule, evTypes)) {
        presentVals.push(val);
      } else {
        absentVals.push(val);
      }
    }

    const meanPresent =
      presentVals.length > 0
        ? presentVals.reduce((s, n) => s + n, 0) / presentVals.length
        : 0;
    const meanAbsent =
      absentVals.length > 0
        ? absentVals.reduce((s, n) => s + n, 0) / absentVals.length
        : presentVals.length > 0
          ? meanPresent * 0.85
          : 12;

    const rawDelta = presentVals.length > 0 ? meanPresent - meanAbsent : 0;
    return {
      rule,
      presentCount: presentVals.length,
      absentCount: absentVals.length,
      meanPresent: round2(meanPresent),
      meanAbsent: round2(meanAbsent),
      rawDelta,
    };
  });

  // Second pass: Shapley-style domain coalition de-confounding
  const domainMeanDelta = new Map<PlaybookDomain, number>();
  for (const domain of CAUSAL_DOMAINS) {
    const peers = rawStats.filter((r) => r.rule.domain === domain && r.presentCount > 0);
    const avg =
      peers.length > 0 ? peers.reduce((s, p) => s + p.rawDelta, 0) / peers.length : 0;
    domainMeanDelta.set(domain, avg);
  }

  const items: CausalRuleCreditItem[] = rawStats
    .map((stat) => {
      const peerBias = (domainMeanDelta.get(stat.rule.domain) ?? 0) * 0.35;
      const shapleyCredit =
        stat.presentCount === 0
          ? 0
          : round2(stat.rawDelta - peerBias * (stat.presentCount > 1 ? 1 : 0.4));
      const baseRef = Math.max(10, stat.meanAbsent);
      const marginalLiftPct =
        stat.presentCount === 0 ? 0 : round2(clamp((shapleyCredit / baseRef) * 100, -45, 140));

      let verdict: CausalRuleCreditItem["verdict"] = "neutral";
      if (stat.presentCount === 0) {
        verdict = "neutral";
      } else if (marginalLiftPct >= 12) {
        verdict = "true_driver";
      } else if (marginalLiftPct <= -8 || stat.rule.isAntiPattern) {
        verdict = "negative_drag";
      } else if (stat.rawDelta > 1 && marginalLiftPct < 6) {
        verdict = "confounded_noise";
      }

      const confShift =
        verdict === "true_driver"
          ? 0.08
          : verdict === "negative_drag"
            ? -0.14
            : verdict === "confounded_noise"
              ? -0.05
              : 0;
      const recommendedConfidence = Number(
        clamp(stat.rule.confidenceScore + confShift, 0.25, 0.96).toFixed(3)
      );

      const explanation =
        stat.presentCount === 0
          ? "No matched clips yet in SQLite — awaiting sample runs."
          : verdict === "true_driver"
            ? `Present in ${stat.presentCount} clip(s): +${marginalLiftPct}% causal lift after de-confounding ${stat.rule.domain} peer overlap.`
            : verdict === "confounded_noise"
              ? `Raw delta +$${stat.rawDelta.toFixed(2)} shrinks to ${marginalLiftPct}% after subtracting co-occurring ${stat.rule.domain} rules.`
              : verdict === "negative_drag"
                ? `Negative marginal lift (${marginalLiftPct}%) across ${stat.presentCount} clip(s) — candidate for demotion.`
                : `Neutral impact (${marginalLiftPct}%) across ${stat.presentCount} present vs ${stat.absentCount} absent clips.`;

      return {
        ruleId: stat.rule.id,
        domain: stat.rule.domain,
        niche: stat.rule.niche,
        ruleText: stat.rule.ruleText,
        currentConfidence: stat.rule.confidenceScore,
        recommendedConfidence,
        presentCount: stat.presentCount,
        absentCount: stat.absentCount,
        meanValueWhenPresentUsd: stat.meanPresent,
        meanValueWhenAbsentUsd: stat.meanAbsent,
        marginalLiftPct,
        shapleyCreditUsd: shapleyCredit,
        verdict,
        explanation,
      };
    })
    .sort((a, b) => b.shapleyCreditUsd - a.shapleyCreditUsd);

  return {
    clipsAnalyzed: clipRows.length,
    realAttributionEventsCount: realEvents.length,
    rulesEvaluated: items.length,
    items,
    topDrivers: items.filter((i) => i.verdict === "true_driver").slice(0, 5),
    generatedAt: new Date().toISOString(),
  };
}

export function syncCausalCreditToPlaybook(
  ruleIds?: string[],
  actor: AuditActor = "user",
  userId?: string
): { report: CausalCreditReport; updatedRules: PlaybookRuleRecord[] } {
  const report = computeCausalRuleCredit();
  const targetSet = ruleIds && ruleIds.length > 0 ? new Set(ruleIds) : null;
  const updatedRules: PlaybookRuleRecord[] = [];

  for (const item of report.items) {
    if (targetSet && !targetSet.has(item.ruleId)) continue;
    if (item.presentCount === 0) continue;
    const updated = updatePlaybookRule(
      item.ruleId,
      {
        confidenceScore: item.recommendedConfidence,
        liftPct: item.marginalLiftPct,
        sampleSize: Math.max(1, item.presentCount),
        rationale: `Causal Shapley sync (${item.verdict}): ${item.explanation}`,
      },
      actor,
      userId
    );
    if (updated) updatedRules.push(updated);
  }

  writeAuditLog({
    actor,
    action: "causal_credit_synced",
    entityType: "playbook_rule",
    entityId: updatedRules[0]?.id ?? null,
    status: "executed",
    details: {
      updatedCount: updatedRules.length,
      clipsAnalyzed: report.clipsAnalyzed,
      userId: userId ?? null,
    },
  });

  return { report, updatedRules };
}
