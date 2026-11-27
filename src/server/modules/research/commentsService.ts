import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  BuyingIntentCommentRecord,
  CommentAnalysisResult,
  CommentSentimentBreakdown,
  EditingStyleVerdict,
} from "../../../shared/types";
import { compilePlaybookPrompt } from "../../ai/promptCompiler";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import { researchSignals, trainingFeedback } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import {
  BUYING_INTENT_REGEX,
  draftOrUpdateBuyingIntentReply,
  encodeBuyingMeta,
  listBuyingIntentInbox,
} from "./buyingIntentService";
import {
  buildInitialSparkline,
  extractLooseJson,
  resolveOfferAndFunnelMatch,
} from "./helpers";

export { draftOrUpdateBuyingIntentReply, listBuyingIntentInbox };

function parseRawCommentsInput(
  raw: string | string[] | undefined,
  niche: string,
  platform: string
): Array<{ authorHandle: string; commentText: string; platform: string }> {
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((line, i) => ({
      authorHandle: `@viewer_${i + 1}`,
      commentText: line.trim(),
      platform,
    }));
  }
  if (typeof raw === "string" && raw.trim()) {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 2);
    if (lines.length > 0) {
      return lines.slice(0, 40).map((line, i) => {
        const match = line.match(/^(@[\w.-]+)\s*[:|-]\s*(.+)$/);
        return {
          authorHandle: match ? match[1] : `@viewer_${i + 1}`,
          commentText: match ? match[2].trim() : line,
          platform,
        };
      });
    }
  }
  return [
    {
      authorHandle: "@alex_edits",
      commentText: "What tool did you use for the 3-second captions and where is the link?",
      platform,
    },
    {
      authorHandle: "@maya_builds",
      commentText: `How much does this ${niche} setup cost per month? Is there a free template?`,
      platform,
    },
    {
      authorHandle: "@sam_creator",
      commentText: "Love the fast pacing without heavy phonk clutter — do a full tutorial next!",
      platform,
    },
    {
      authorHandle: "@jordan_dev",
      commentText: "Lower third captions get blocked by the description bar on mobile, shift them up.",
      platform,
    },
  ];
}

export async function analyzeCommentsAndBuyingIntent(
  input: {
    niche?: string;
    topicQuery?: string;
    platform?: string;
    rawComments?: string | string[];
    sourceUrl?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<CommentAnalysisResult> {
  const niche = input.niche?.trim() || "tech-ai";
  const platform = input.platform?.trim() || "YouTube Shorts";
  const comments = parseRawCommentsInput(input.rawComments, niche, platform);
  const compiled = compilePlaybookPrompt({ domain: "caption", niche, platform });
  const offerMatch = resolveOfferAndFunnelMatch(niche);

  const fallbackStyles: EditingStyleVerdict[] = [
    {
      styleName: "Split-Stack Proof + Kinetic Captions",
      templateHint: "split-stack",
      sentimentScore: 89,
      verdict: "loved",
      audienceTakeaway: "Viewers stay past second 3 when proof appears before narration.",
      directorAdjustment: "Keep captions in center_safe zone above 260px bottom UI.",
    },
    {
      styleName: "Sub-Hit Cold Open (-14 LUFS)",
      templateHint: "blurred-backdrop",
      sentimentScore: 82,
      verdict: "loved",
      audienceTakeaway: "Clean vocal presence outperforms heavy background phonk.",
      directorAdjustment: "Maintain -18dB music ducking under spoken hook.",
    },
    {
      styleName: "Lower-Third Static Text",
      templateHint: "fullscreen-pip",
      sentimentScore: 44,
      verdict: "fatigued",
      audienceTakeaway: "Collides with platform UI captions and descriptions.",
      directorAdjustment: "Auto-shift text up via Baked-Subtitle Collision guard.",
    },
  ];

  const fallbackBreakdown: CommentSentimentBreakdown = {
    positivePct: 68,
    polarizingPct: 20,
    negativePct: 12,
    executiveSummary: `Analyzed ${comments.length} ${platform} comment(s) in ${niche}: strong demand for exact tool links and pricing clarity, alongside praise for center-safe pacing.`,
    directorDirective:
      "Lead with transparent pricing/setup proof and pin your /go or /lp link in the top reply.",
  };

  const completion = await generateCopilotCompletion({
    systemPrompt: `Analyze comment thread for sentiment, pain points, video idea requests, and editing style verdicts. Return ONLY JSON.\n${compiled.compiledText}`,
    userPrompt: `Niche: ${niche} | Platform: ${platform} | Topic: ${input.topicQuery || "Short-form retention & tools"}\nComments:\n${comments.map((c) => `${c.authorHandle}: ${c.commentText}`).join("\n")}`,
    fallbackText: JSON.stringify({
      breakdown: fallbackBreakdown,
      styleScores: fallbackStyles,
      painPoints: [
        "Viewers want exact tool stack pricing before clicking.",
        "Mobile bottom captions get obscured by description overlays.",
      ],
      videoIdeaRequests: [
        `60-second ${niche} tool cost vs local workflow breakdown`,
        "Exact preset & caption safe-zone template walkthrough",
      ],
    }),
  });

  const parsed = extractLooseJson<{
    breakdown?: Partial<CommentSentimentBreakdown>;
    styleScores?: EditingStyleVerdict[];
    painPoints?: string[];
    videoIdeaRequests?: string[];
  }>(completion.text);

  const breakdown: CommentSentimentBreakdown = {
    positivePct: Number(parsed?.breakdown?.positivePct) || fallbackBreakdown.positivePct,
    polarizingPct: Number(parsed?.breakdown?.polarizingPct) || fallbackBreakdown.polarizingPct,
    negativePct: Number(parsed?.breakdown?.negativePct) || fallbackBreakdown.negativePct,
    executiveSummary:
      parsed?.breakdown?.executiveSummary?.trim() || fallbackBreakdown.executiveSummary,
    directorDirective:
      parsed?.breakdown?.directorDirective?.trim() || fallbackBreakdown.directorDirective,
  };

  const styleScores =
    Array.isArray(parsed?.styleScores) && parsed.styleScores.length > 0
      ? parsed.styleScores.slice(0, 6)
      : fallbackStyles;
  const painPoints =
    Array.isArray(parsed?.painPoints) && parsed.painPoints.length > 0
      ? parsed.painPoints.map(String).slice(0, 6)
      : ["Viewers ask for transparent pricing and exact link placement."];
  const videoIdeaRequests =
    Array.isArray(parsed?.videoIdeaRequests) && parsed.videoIdeaRequests.length > 0
      ? parsed.videoIdeaRequests.map(String).slice(0, 6)
      : [`Full ${niche} step-by-step setup + free template walkthrough`];

  const now = new Date().toISOString();
  const signalId = `sig_sent_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  db.insert(researchSignals)
    .values({
      id: signalId,
      signalType: "sentiment_snapshot",
      niche,
      title: `Sentiment & Intent Scan: ${input.topicQuery?.trim() || `${niche} (${platform})`}`,
      sourceName: `${platform} Comments (${completion.provider})`,
      sourceUrl: input.sourceUrl || null,
      score: breakdown.positivePct,
      estRpmUsd: 10.2,
      payloadJson: {
        platform,
        velocityScore: breakdown.positivePct,
        gapScore: 76,
        hookMechanic: breakdown.directorDirective,
        monetizationFit: `Route buyer comments to ${offerMatch.slug} (${offerMatch.partnerName})`,
        breakdown,
        styleScores,
        painPoints,
        videoIdeaRequests,
        sparkline: buildInitialSparkline(breakdown.positivePct, now),
      },
      pinned: false,
      status: "inbox",
      createdAt: now,
    })
    .run();

  const recentExisting = db
    .select()
    .from(trainingFeedback)
    .where(eq(trainingFeedback.entryType, "buying_intent_comment"))
    .orderBy(desc(trainingFeedback.createdAt))
    .limit(50)
    .all();
  const existingTexts = new Set(recentExisting.map((r) => r.contentText.trim().toLowerCase()));

  const buyingIntentComments: BuyingIntentCommentRecord[] = [];
  for (const item of comments) {
    const match = item.commentText.match(BUYING_INTENT_REGEX);
    if (!match) continue;
    const trigger = match[1].toLowerCase();
    const intentScore = Math.min(
      98,
      74 + (item.commentText.includes("?") ? 10 : 0) + (/(link|price|cost|tool)/i.test(trigger) ? 11 : 5)
    );
    const initialDraft = `Hey ${item.authorHandle} — I use ${offerMatch.partnerName} for this (${offerMatch.offerHook}). Grab the setup link here: ${offerMatch.slug} (#ad affiliate).`;

    let savedId = `tfb_bi_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    const existingRow = recentExisting.find(
      (r) => r.contentText.trim().toLowerCase() === item.commentText.trim().toLowerCase()
    );
    if (existingRow) {
      savedId = existingRow.id;
    } else if (!existingTexts.has(item.commentText.trim().toLowerCase())) {
      existingTexts.add(item.commentText.trim().toLowerCase());
      db.insert(trainingFeedback)
        .values({
          id: savedId,
          entryType: "buying_intent_comment",
          domain: "cta_placement",
          niche,
          sourceRefId: encodeBuyingMeta({
            authorHandle: item.authorHandle,
            platform: item.platform,
            intentScore,
            matchedTrigger: trigger,
            matchedSlug: offerMatch.slug,
            matchedOfferName: offerMatch.partnerName,
            approvalStatus: "draft",
          }),
          contentText: item.commentText,
          userNote: `Buying intent detected (${trigger})`,
          draftReply: initialDraft,
          processedIntoRuleId: null,
          createdAt: now,
        })
        .run();
    }

    buyingIntentComments.push({
      id: savedId,
      authorHandle: item.authorHandle,
      platform: item.platform,
      commentText: item.commentText,
      intentScore,
      matchedTrigger: trigger,
      niche,
      draftReply: existingRow?.draftReply || initialDraft,
      matchedSlug: offerMatch.slug,
      matchedOfferName: offerMatch.partnerName,
      approvalStatus: "draft",
      createdAt: existingRow?.createdAt || now,
    });
  }

  writeAuditLog({
    actor,
    action: "comments_analyzed",
    entityType: "research_signal",
    entityId: signalId,
    status: "executed",
    details: {
      niche,
      platform,
      totalComments: comments.length,
      buyingIntentCount: buyingIntentComments.length,
      userId: userId ?? null,
    },
  });

  return {
    signalId,
    niche,
    platform,
    breakdown,
    styleScores,
    painPoints,
    videoIdeaRequests,
    buyingIntentComments,
    provider: completion.provider,
  };
}
