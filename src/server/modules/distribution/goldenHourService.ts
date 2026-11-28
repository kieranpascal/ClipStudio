import { desc, eq } from "drizzle-orm";
import type { AuditActor, GoldenHourKitResult } from "../../../shared/types";
import { listPlaybookRules } from "../../ai/selfMem";
import { db } from "../../db/client";
import { clips, cloakedLinks, dmTriggers } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

export function generateGoldenHourKit(
  clipId: string,
  actor: AuditActor = "user",
  userId?: string
): GoldenHourKitResult {
  const clip = db.select().from(clips).where(eq(clips.id, clipId)).get();
  if (!clip) throw new Error("CLIP_NOT_FOUND");

  const activeTriggers = db
    .select()
    .from(dmTriggers)
    .where(eq(dmTriggers.active, true))
    .orderBy(desc(dmTriggers.triggerCount))
    .all();

  const clipTriggers = activeTriggers.filter((t) => t.clipId === clip.id);
  const chosenTriggers = (clipTriggers.length > 0 ? clipTriggers : activeTriggers).slice(0, 4);
  const primaryTrigger = chosenTriggers[0];

  const activeLinks = db
    .select()
    .from(cloakedLinks)
    .where(eq(cloakedLinks.active, true))
    .orderBy(desc(cloakedLinks.clickCount))
    .all();
  const topLink = activeLinks[0];

  const hookRules = listPlaybookRules({
    domain: "cta_placement",
    niche: clip.niche || undefined,
  })
    .filter((r) => !r.isAntiPattern)
    .slice(0, 2);

  const keywordPhrase = primaryTrigger ? primaryTrigger.keyword.toUpperCase() : "STACK";
  const linkHint = topLink ? `/go/${topLink.slug}` : "/lp/creator-kit";
  const ctaRuleNote = hookRules[0]?.ruleText
    ? ` (${hookRules[0].ruleText.slice(0, 72)})`
    : "";

  const pinnedCtaComment = primaryTrigger
    ? `Comment "${keywordPhrase}" and I'll DM you the exact breakdown + ${linkHint} right now (#ad).${ctaRuleNote}`
    : `Full workflow + verified partner toolkit is live at ${linkHint} (#ad). Drop your #1 bottleneck below!`;

  const seededComments: GoldenHourKitResult["seededComments"] = [
    {
      angle: "Curiosity Gap + Benchmark",
      text: `Wait — look closely at the 0:04 transition on "${clip.title.slice(0, 42)}". Most creators skip that step and lose 40% retention.`,
    },
    {
      angle: "Debate / Polarity Trigger",
      text: `Hot take: ${clip.niche || "creator"} tools under $30/mo beat enterprise suites 9 times out of 10 if your hook holds >65% past 3s. Disagree?`,
    },
    {
      angle: "DM Funnel Amplifier",
      text: `Tested this exact ${clip.sourcePlatform} workflow twice this week — drop "${keywordPhrase}" if you want the checklist template.`,
    },
  ];

  const dmKeywordChecklist = chosenTriggers.map((t) => ({
    triggerId: t.id,
    keyword: t.keyword,
    matchMode: t.matchMode,
    active: Boolean(t.active),
    destinationPreview: t.linkedLandingPageId
      ? `LP:${t.linkedLandingPageId}`
      : t.linkedOfferId
        ? `Offer:${t.linkedOfferId}`
        : linkHint,
  }));

  const milestones: GoldenHourKitResult["milestones"] = [
    {
      minuteMark: "T+05 min",
      targetAction: "Pin primary CTA comment & reply to first 5 comments with follow-up question",
      goalMetric: ">= 100% reply rate in opening 5m",
    },
    {
      minuteMark: "T+15 min",
      targetAction: "Verify Comment-to-DM keyword trigger logs dm_trigger_matched + 3s hold >= 60%",
      goalMetric: "3s hold >= 60% · 0 dead-air drop",
    },
    {
      minuteMark: "T+30 min",
      targetAction: "Post Seeded Comment #2 (Debate angle) if share/comment ratio < 1.2%",
      goalMetric: "Sends per reach >= 1.5%",
    },
    {
      minuteMark: "T+60 min",
      targetAction: "Check /go click-through velocity and feed score into Wave Cascade Gate",
      goalMetric: "Velocity >= 60 -> unlock Wave 2 TikTok",
    },
  ];

  writeAuditLog({
    actor,
    action: "golden_hour_kit_generated",
    entityType: "clip",
    entityId: clip.id,
    status: "executed",
    details: {
      triggersIncluded: dmKeywordChecklist.length,
      linkSlug: topLink?.slug ?? null,
      userId: userId ?? null,
    },
  });

  return {
    clipId: clip.id,
    clipTitle: clip.title,
    pinnedCtaComment,
    seededComments,
    dmKeywordChecklist,
    milestones,
    generatedAt: new Date().toISOString(),
  };
}
