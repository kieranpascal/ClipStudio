import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  CommanderStage,
  CounterClipResult,
  DeepScanResult,
  PlaybookDomain,
  PlaybookRuleRecord,
  ResearchSignalRecord,
  SignalsListResult,
} from "../../../shared/types";
import { compilePlaybookPrompt } from "../../ai/promptCompiler";
import { generateCopilotCompletion } from "../../ai/router";
import { addPlaybookRule } from "../../ai/selfMem";
import { db } from "../../db/client";
import { researchSignals } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { createCounterClip } from "./gapRivalService";
import {
  buildInitialSparkline,
  extractLooseJson,
  mapSignalRow,
  stageMatchesFilter,
} from "./helpers";

export function listResearchSignals(filters: {
  type?: string;
  niche?: string;
  platform?: string;
  status?: string;
  q?: string;
  pinned?: string;
  limit?: number;
}): SignalsListResult {
  const allRows = db
    .select()
    .from(researchSignals)
    .orderBy(desc(researchSignals.pinned), desc(researchSignals.createdAt))
    .all()
    .map(mapSignalRow);

  const countsByStage: Record<CommanderStage, number> = {
    inbox: 0,
    shortlisted: 0,
    in_production: 0,
    archived: 0,
  };
  for (const s of allRows) {
    countsByStage[s.stage] += 1;
  }

  const qLower = filters.q?.trim().toLowerCase() || "";
  const typeFilter = filters.type?.trim().toLowerCase() || "";
  const nicheFilter = filters.niche?.trim().toLowerCase() || "";
  const platformFilter = filters.platform?.trim().toLowerCase() || "";

  const filtered = allRows.filter((sig) => {
    if (typeFilter && typeFilter !== "all" && sig.signalType.toLowerCase() !== typeFilter) {
      return false;
    }
    if (nicheFilter && nicheFilter !== "all" && (sig.niche || "").toLowerCase() !== nicheFilter) {
      return false;
    }
    if (
      platformFilter &&
      platformFilter !== "all" &&
      (sig.platform || "").toLowerCase() !== platformFilter
    ) {
      return false;
    }
    if (filters.status && !stageMatchesFilter(sig.status, filters.status)) {
      return false;
    }
    if (filters.pinned === "true" && !sig.pinned) return false;
    if (filters.pinned === "false" && sig.pinned) return false;
    if (qLower) {
      const hay = `${sig.title} ${sig.hookMechanic} ${sig.monetizationFit} ${sig.sourceName || ""} ${sig.notes}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  const limit = Math.max(1, Math.min(200, filters.limit ?? 100));
  return {
    signals: filtered.slice(0, limit),
    total: filtered.length,
    countsByStage,
  };
}

function buildFallbackDeepFindings(query: string, niche: string, platform: string, count: number) {
  const templates = [
    {
      sourceChannel: "YouTube Comments",
      title: `${query}: viewers asking for exact local workflow & zero-cost setup`,
      velocityScore: 91,
      gapScore: 88,
      estRpmUsd: 11.4,
      hookMechanic: `Split-frame proof open showing "${query}" cutting render/edit time in under 3 seconds.`,
      monetizationFit: "Lead magnet checklist on /lp bridge -> 30% recurring SaaS affiliate.",
      whyItWins: "High comment intent + <20% rival saturation in short-form format.",
    },
    {
      sourceChannel: "Reddit Threads",
      title: `Top creator mistake on ${query} costing 40% retention at second 4`,
      velocityScore: 86,
      gapScore: 84,
      estRpmUsd: 9.8,
      hookMechanic: `Pattern-interrupt redline callout contrasting weak vs. retained 3s hook for ${niche}.`,
      monetizationFit: "Tool stack comparison CTA via /go link + Day-0 email sequence.",
      whyItWins: "Recurring frustration threads show clear buyer willingness.",
    },
    {
      sourceChannel: "X / Twitter",
      title: `Breakout ${platform} format shift: data-card teardown on ${query}`,
      velocityScore: 82,
      gapScore: 79,
      estRpmUsd: 8.6,
      hookMechanic: `Bold kinetic number overlay ("$0 vs $450/mo") with crisp -14 LUFS voiceover.`,
      monetizationFit: "Hybrid sponsorship + recurring tool link in pinned comment.",
      whyItWins: "Saveable benchmark framing drives shares and profile clicks.",
    },
    {
      sourceChannel: "Creator Newsletters",
      title: `Monetization arbitrage: ${query} paired with 4:5 saveable carousel bridge`,
      velocityScore: 78,
      gapScore: 83,
      estRpmUsd: 12.2,
      hookMechanic: `Direct promise cold open ("Steal this 5-step ${niche} system") with zero slow intro.`,
      monetizationFit: "Post-opt-in newsletter recommendation + high-LTV recurring offer.",
      whyItWins: "Captures high-intent traffic before platform RPM decays.",
    },
  ];
  return templates.slice(0, Math.max(2, Math.min(8, count)));
}

export async function runDeepResearchScan(
  input: {
    query: string;
    niche?: string;
    platform?: string;
    autoPinTop?: boolean;
    maxResults?: number;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<DeepScanResult> {
  const niche = input.niche?.trim() || "tech-ai";
  const platform = input.platform?.trim() || "YouTube Shorts";
  const maxResults = input.maxResults ?? 4;
  const compiled = compilePlaybookPrompt({ domain: "hook", niche, platform });
  const fallbackItems = buildFallbackDeepFindings(input.query, niche, platform, maxResults);

  const systemPrompt = [
    "You are ClipStudio Deep Research Strategist.",
    "Return ONLY valid JSON: { \"executiveBrief\": string, \"findings\": Array<{ sourceChannel, title, velocityScore, gapScore, estRpmUsd, hookMechanic, monetizationFit, whyItWins }> }.",
    compiled.compiledText,
  ].join("\n\n");

  const userPrompt = `Investigate "${input.query}" for niche="${niche}" on platform="${platform}". Produce ${maxResults} high-velocity, monetizable outlier signals.`;
  const fallbackJson = JSON.stringify({
    executiveBrief: `Deep scan on "${input.query}" (${niche}) surfaced ${fallbackItems.length} high-velocity outlier angles with proven affiliate/funnel fit.`,
    findings: fallbackItems,
  });

  const completion = await generateCopilotCompletion({
    systemPrompt,
    userPrompt,
    fallbackText: fallbackJson,
  });

  const parsed = extractLooseJson<{
    executiveBrief?: string;
    findings?: Array<Record<string, unknown>>;
  }>(completion.text);

  const rawFindings =
    parsed && Array.isArray(parsed.findings) && parsed.findings.length > 0
      ? parsed.findings.slice(0, maxResults)
      : fallbackItems;

  const now = new Date().toISOString();
  const scanId = `scan_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const insertedSignals: ResearchSignalRecord[] = [];

  rawFindings.forEach((item, idx) => {
    const obj = item as Record<string, unknown>;
    const fb = fallbackItems[idx % fallbackItems.length];
    const title = String(obj.title || fb.title).trim().slice(0, 220);
    const velocityScore = Math.max(40, Math.min(99, Math.round(Number(obj.velocityScore ?? fb.velocityScore) || 82)));
    const gapScore = Math.max(40, Math.min(99, Math.round(Number(obj.gapScore ?? fb.gapScore) || 80)));
    const estRpmUsd = Math.max(1.5, Math.min(60, Number(obj.estRpmUsd ?? fb.estRpmUsd) || 9.2));
    const hookMechanic = String(obj.hookMechanic || fb.hookMechanic).trim();
    const monetizationFit = String(obj.monetizationFit || fb.monetizationFit).trim();
    const sourceChannel = String(obj.sourceChannel || fb.sourceChannel).trim();
    const whyItWins = String(obj.whyItWins || fb.whyItWins).trim();
    const sigId = `sig_${Date.now().toString(36)}_${idx}_${crypto.randomBytes(2).toString("hex")}`;
    const pinned = Boolean(input.autoPinTop && idx === 0);

    const payloadJson: Record<string, unknown> = {
      scanId,
      query: input.query,
      platform,
      velocityScore,
      gapScore,
      hookMechanic,
      monetizationFit,
      whyItWins,
      sourceChannel,
      sparkline: buildInitialSparkline(velocityScore, now),
    };

    db.insert(researchSignals)
      .values({
        id: sigId,
        signalType: "deep_finding",
        niche,
        title,
        sourceName: `${sourceChannel} (${completion.provider})`,
        sourceUrl: null,
        score: velocityScore,
        estRpmUsd,
        payloadJson,
        pinned,
        status: "inbox",
        createdAt: now,
      })
      .run();

    const row = db.select().from(researchSignals).where(eq(researchSignals.id, sigId)).get()!;
    insertedSignals.push(mapSignalRow(row));
  });

  writeAuditLog({
    actor,
    action: "research_deep_scan",
    entityType: "research_signal",
    entityId: scanId,
    status: "executed",
    details: {
      query: input.query,
      niche,
      platform,
      count: insertedSignals.length,
      provider: completion.provider,
      userId: userId ?? null,
    },
  });

  return {
    scanId,
    provider: completion.provider,
    model: completion.model,
    executiveBrief:
      parsed?.executiveBrief?.trim() ||
      `Deep scan on "${input.query}" surfaced ${insertedSignals.length} outlier signals in ${niche}.`,
    signals: insertedSignals,
    rulesApplied: compiled.provenWinners.map((r) => r.id),
  };
}

export function updateResearchSignal(
  id: string,
  patch: {
    status?: string;
    pinned?: boolean;
    notes?: string;
    assignedOfferId?: string | null;
    hookMechanic?: string;
    score?: number;
  },
  userId?: string
): ResearchSignalRecord | null {
  const existing = db.select().from(researchSignals).where(eq(researchSignals.id, id)).get();
  if (!existing) return null;

  const nextPayload: Record<string, unknown> = {
    ...(existing.payloadJson || {}),
    ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
    ...(patch.assignedOfferId !== undefined ? { assignedOfferId: patch.assignedOfferId } : {}),
    ...(patch.hookMechanic !== undefined ? { hookMechanic: patch.hookMechanic } : {}),
  };

  db.update(researchSignals)
    .set({
      status: patch.status ?? existing.status,
      pinned: patch.pinned !== undefined ? patch.pinned : existing.pinned,
      score: patch.score !== undefined ? patch.score : existing.score,
      payloadJson: nextPayload,
    })
    .where(eq(researchSignals.id, id))
    .run();

  const updated = db.select().from(researchSignals).where(eq(researchSignals.id, id)).get()!;
  writeAuditLog({
    actor: "user",
    action: "research_signal_updated",
    entityType: "research_signal",
    entityId: id,
    status: "executed",
    details: { patch, userId: userId ?? null },
  });

  return mapSignalRow(updated);
}

export function promoteSignalToPlaybook(
  signalId: string,
  input: { domain?: PlaybookDomain; ruleText?: string; rationale?: string },
  userId?: string
): { signal: ResearchSignalRecord; rule: PlaybookRuleRecord } | null {
  const row = db.select().from(researchSignals).where(eq(researchSignals.id, signalId)).get();
  if (!row) return null;

  const mapped = mapSignalRow(row);
  const ruleText =
    input.ruleText?.trim() ||
    `${mapped.hookMechanic} (from signal "${mapped.title.slice(0, 72)}")`;

  const rule = addPlaybookRule(
    {
      domain: input.domain || "hook",
      niche: mapped.niche,
      platform: mapped.platform,
      ruleText,
      confidenceScore: Math.min(0.9, Math.max(0.58, mapped.velocityScore / 115)),
      sampleSize: 1,
      status: "hypothesis",
      rationale: input.rationale || `Promoted from research signal ${signalId}`,
    },
    "user",
    userId
  );

  const nextPayload: Record<string, unknown> = {
    ...(row.payloadJson || {}),
    promotedRuleId: rule.id,
  };
  db.update(researchSignals)
    .set({
      status: mapped.stage === "inbox" ? "shortlisted" : row.status,
      payloadJson: nextPayload,
    })
    .where(eq(researchSignals.id, signalId))
    .run();

  const updated = db.select().from(researchSignals).where(eq(researchSignals.id, signalId)).get()!;
  return { signal: mapSignalRow(updated), rule };
}

export async function createClipFromSignal(
  signalId: string,
  actor: AuditActor = "user",
  userId?: string
): Promise<CounterClipResult | null> {
  const row = db.select().from(researchSignals).where(eq(researchSignals.id, signalId)).get();
  if (!row) return null;
  const mapped = mapSignalRow(row);
  const payload = mapped.payload || {};
  const recommendedTemplate = String(payload.recommendedTemplate || "split-stack");

  return createCounterClip(
    {
      signalId,
      rivalTitle: mapped.title,
      rivalTranscript: `${mapped.hookMechanic} ${mapped.monetizationFit}`,
      rivalChannel: mapped.sourceName || undefined,
      niche: mapped.niche || "tech-ai",
      platform: mapped.platform || "YouTube Shorts",
      hookMechanic: mapped.hookMechanic,
      counterHookBanner: String(payload.counterHookBanner || mapped.title.slice(0, 34).toUpperCase()),
      recommendedTemplate,
      weaknessToExploit: String(payload.weaknessToExploit || mapped.monetizationFit),
      assignedOfferId: mapped.assignedOfferId,
    },
    actor,
    userId
  );
}
