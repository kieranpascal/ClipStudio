import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type { NewsBriefRecord } from "../../../shared/types";
import { generateCopilotCompletion } from "../../ai/router";
import { addPlaybookRule } from "../../ai/selfMem";
import { db } from "../../db/client";
import { researchSignals } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { buildInitialSparkline, extractLooseJson, readStr } from "./helpers";

export function listIndustryNews(category = "all"): NewsBriefRecord[] {
  const rows = db
    .select()
    .from(researchSignals)
    .where(eq(researchSignals.signalType, "industry_news"))
    .orderBy(desc(researchSignals.createdAt))
    .all();

  return rows
    .map((row): NewsBriefRecord => {
      const payload = (row.payloadJson || {}) as Record<string, unknown>;
      const rawCat = String(payload.category || "creator-meta");
      const cat: NewsBriefRecord["category"] =
        rawCat === "platform-policy" ||
        rawCat === "ai-tools" ||
        rawCat === "monetization" ||
        rawCat === "creator-meta"
          ? rawCat
          : "creator-meta";
      return {
        id: row.id,
        title: row.title,
        category: cat,
        sourceName: row.sourceName || "Creator Intel",
        sourceUrl: row.sourceUrl,
        summary: readStr(payload, ["summary"], "Creator ecosystem & platform monetization update."),
        actionableAngle: readStr(
          payload,
          ["actionableAngle", "actionableTakeaway", "hookMechanic"],
          "Turn update into a 40s breakdown with /lp checklist CTA."
        ),
        niche: row.niche,
        fedToPlaybook: Boolean(payload.fedToPlaybook || payload.fedToAgent),
        createdAt: row.createdAt,
      };
    })
    .filter((item) => category === "all" || item.category === category);
}

export async function scanOrPromoteIndustryNews(
  input: { focus?: string; category?: string; feedToPlaybookSignalId?: string },
  userId?: string
): Promise<{ items: NewsBriefRecord[]; promotedRuleId?: string; provider?: string }> {
  if (input.feedToPlaybookSignalId) {
    const row = db
      .select()
      .from(researchSignals)
      .where(eq(researchSignals.id, input.feedToPlaybookSignalId))
      .get();
    if (!row) {
      return { items: listIndustryNews(input.category || "all") };
    }
    const payload = (row.payloadJson || {}) as Record<string, unknown>;
    const angle = readStr(payload, ["actionableAngle", "actionableTakeaway"], row.title);
    const rule = addPlaybookRule(
      {
        domain: "hook",
        niche: row.niche || "tech-ai",
        ruleText: `[News Angle] ${angle}`,
        status: "hypothesis",
        rationale: `Fed from Industry News brief "${row.title}"`,
      },
      "user",
      userId
    );
    db.update(researchSignals)
      .set({
        status: "shortlisted",
        payloadJson: { ...payload, fedToPlaybook: true, promotedRuleId: rule.id },
      })
      .where(eq(researchSignals.id, row.id))
      .run();
    return {
      items: listIndustryNews(input.category || "all"),
      promotedRuleId: rule.id,
    };
  }

  const focus =
    input.focus?.trim() || "YouTube Shorts RPM, TikTok Creator Rewards, AI tools & monetization";
  const fallbackBriefs = [
    {
      title: "YouTube Shorts >60s Content ID Audio Enforcement Tightened",
      category: "platform-policy",
      sourceName: "Creator Policy Desk",
      summary: "Shorts exceeding 60 seconds now trigger standard long-form Content ID blocks on licensed tracks.",
      actionableAngle: "Enforce royalty-free -14 LUFS audio on 61-90s TikTok/Shorts cross-posts.",
      niche: "tech-ai",
    },
    {
      title: "TikTok Rewards Paying 2.1x Higher RPM for 65s+ Deep Breakdowns",
      category: "monetization",
      sourceName: "Creator Economy Dispatch",
      summary: "Videos crossing the 60s threshold with >48% completion see meaningful RPM expansion.",
      actionableAngle: "Produce dual-cut masters: 38s rapid Short + 68s extended Creator Rewards cut.",
      niche: "finance",
    },
    {
      title: "Instagram Cracking Down on Text-Only Duplicate Trial Reels",
      category: "ai-tools",
      sourceName: "Social Distribution Lab",
      summary: "Trial Reels now require distinct opening visuals/audio per variant to earn fresh reach.",
      actionableAngle: "Generate 3 visually distinct cold-open frames per Trial Reel test.",
      niche: "tech-ai",
    },
  ];

  const completion = await generateCopilotCompletion({
    systemPrompt: `Return ONLY JSON { "items": Array<{ title, category, sourceName, summary, actionableAngle, niche }> }.`,
    userPrompt: `Curate 3 actionable creator economy & platform policy briefs for: ${focus}`,
    fallbackText: JSON.stringify({ items: fallbackBriefs }),
  });

  const parsed = extractLooseJson<{ items?: Array<Record<string, unknown>> }>(completion.text);
  const items = parsed?.items?.length ? parsed.items.slice(0, 5) : fallbackBriefs;
  const now = new Date().toISOString();

  items.forEach((raw, idx) => {
    const fb = fallbackBriefs[idx % fallbackBriefs.length];
    const obj = raw as Record<string, unknown>;
    const id = `sig_news_${Date.now().toString(36)}_${idx}_${crypto.randomBytes(2).toString("hex")}`;
    db.insert(researchSignals)
      .values({
        id,
        signalType: "industry_news",
        niche: String(obj.niche || fb.niche),
        title: String(obj.title || fb.title).slice(0, 200),
        sourceName: String(obj.sourceName || fb.sourceName),
        sourceUrl: null,
        score: 82 - idx * 4,
        estRpmUsd: 9.5,
        payloadJson: {
          category: String(obj.category || fb.category),
          summary: String(obj.summary || fb.summary),
          actionableAngle: String(obj.actionableAngle || fb.actionableAngle),
          hookMechanic: String(obj.actionableAngle || fb.actionableAngle),
          fedToPlaybook: false,
          platform: "YouTube Shorts",
          sparkline: buildInitialSparkline(82 - idx * 4, now),
        },
        pinned: false,
        status: "inbox",
        createdAt: now,
      })
      .run();
  });

  writeAuditLog({
    actor: "user",
    action: "industry_news_scanned",
    entityType: "research_signal",
    entityId: null,
    status: "executed",
    details: { focus, count: items.length, provider: completion.provider, userId: userId ?? null },
  });

  return {
    items: listIndustryNews(input.category || "all"),
    provider: completion.provider,
  };
}
