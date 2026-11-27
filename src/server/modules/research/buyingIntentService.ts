import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type { BuyingIntentCommentRecord } from "../../../shared/types";
import { compilePlaybookPrompt, getBrainPolicy } from "../../ai/promptCompiler";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import {
  affiliateOffers,
  cloakedLinks,
  landingPages,
  researchSignals,
  trainingFeedback,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { buildInitialSparkline, resolveOfferAndFunnelMatch } from "./helpers";

export const BUYING_INTENT_REGEX =
  /\b(price|cost|how much|link|where|which tool|what app|what software|tool|discount|coupon|promo|template|setup|dm|bio|recommend|worth it|subscription)\b/i;

export function encodeBuyingMeta(meta: {
  authorHandle: string;
  platform: string;
  intentScore: number;
  matchedTrigger: string;
  matchedSlug: string | null;
  matchedOfferName: string | null;
  approvalStatus: "draft" | "approved" | "copied";
}): string {
  return JSON.stringify(meta);
}

export function decodeBuyingMeta(raw: string | null): {
  authorHandle: string;
  platform: string;
  intentScore: number;
  matchedTrigger: string;
  matchedSlug: string | null;
  matchedOfferName: string | null;
  approvalStatus: "draft" | "approved" | "copied";
} {
  if (raw && raw.startsWith("{")) {
    try {
      const p = JSON.parse(raw) as Record<string, unknown>;
      return {
        authorHandle: String(p.authorHandle || "@viewer"),
        platform: String(p.platform || "YouTube Shorts"),
        intentScore: Number(p.intentScore || 82),
        matchedTrigger: String(p.matchedTrigger || "tool/link inquiry"),
        matchedSlug: typeof p.matchedSlug === "string" ? p.matchedSlug : null,
        matchedOfferName: typeof p.matchedOfferName === "string" ? p.matchedOfferName : null,
        approvalStatus:
          p.approvalStatus === "approved" || p.approvalStatus === "copied"
            ? p.approvalStatus
            : "draft",
      };
    } catch {
      // fallback below
    }
  }
  return {
    authorHandle: "@viewer",
    platform: "YouTube Shorts",
    intentScore: 80,
    matchedTrigger: "tool/link inquiry",
    matchedSlug: null,
    matchedOfferName: null,
    approvalStatus: "draft",
  };
}

export function listBuyingIntentInbox(limit = 40): {
  comments: BuyingIntentCommentRecord[];
  offers: Array<{ id: string; partnerName: string; niche: string | null; offerHook: string }>;
  slugs: Array<{ slug: string; label: string; kind: "go" | "lp" }>;
} {
  const rows = db
    .select()
    .from(trainingFeedback)
    .where(eq(trainingFeedback.entryType, "buying_intent_comment"))
    .orderBy(desc(trainingFeedback.createdAt))
    .limit(limit)
    .all();

  const comments: BuyingIntentCommentRecord[] = rows.map((row) => {
    const meta = decodeBuyingMeta(row.sourceRefId);
    return {
      id: row.id,
      authorHandle: meta.authorHandle,
      platform: meta.platform,
      commentText: row.contentText,
      intentScore: meta.intentScore,
      matchedTrigger: meta.matchedTrigger,
      niche: row.niche,
      draftReply: row.draftReply,
      matchedSlug: meta.matchedSlug,
      matchedOfferName: meta.matchedOfferName,
      approvalStatus: meta.approvalStatus,
      createdAt: row.createdAt,
    };
  });

  const offers = db
    .select()
    .from(affiliateOffers)
    .all()
    .map((o) => ({
      id: o.id,
      partnerName: o.partnerName,
      niche: o.niche,
      offerHook: o.offerHook,
    }));

  const goSlugs = db
    .select()
    .from(cloakedLinks)
    .all()
    .map((l) => ({ slug: `/go/${l.slug}`, label: l.label, kind: "go" as const }));
  const lpSlugs = db
    .select()
    .from(landingPages)
    .all()
    .map((lp) => ({ slug: `/lp/${lp.slug}`, label: lp.headline, kind: "lp" as const }));

  return { comments, offers, slugs: [...goSlugs, ...lpSlugs] };
}

export async function draftOrUpdateBuyingIntentReply(
  input: {
    commentId?: string;
    commentText: string;
    authorHandle?: string;
    niche?: string;
    platform?: string;
    offerId?: string | null;
    action?: "draft" | "approve" | "copy" | "promote_idea";
    draftReply?: string;
  },
  userId?: string
): Promise<{
  comment: BuyingIntentCommentRecord;
  draftReply: string;
  matchedSlug: string;
  matchedOffer: string;
  promotedSignalId: string | null;
}> {
  const niche = input.niche?.trim() || "tech-ai";
  const platform = input.platform?.trim() || "YouTube Shorts";
  const authorHandle = input.authorHandle?.trim() || "@viewer";
  const offerMatch = resolveOfferAndFunnelMatch(niche, input.offerId);
  const policy = getBrainPolicy();
  const compiled = compilePlaybookPrompt({ domain: "cta_placement", niche, platform });

  const fallbackReply = `Hey ${authorHandle}! Here's the exact setup using ${offerMatch.partnerName} (${offerMatch.offerHook}): ${offerMatch.slug} — includes free checklist (#ad affiliate).`;

  let draftReply = input.draftReply?.trim() || "";
  if (!draftReply || input.action === "draft") {
    const completion = await generateCopilotCompletion({
      systemPrompt: [
        `Draft a concise, high-converting creator comment reply (<240 chars) matching Brand Voice "${policy.brandVoicePersona}" (${policy.brandVoiceTone}).`,
        `Reference the exact link "${offerMatch.slug}" and include "#ad" affiliate disclosure naturally.`,
        compiled.compiledText,
      ].join("\n\n"),
      userPrompt: `Platform: ${platform}\nViewer ${authorHandle} asked: "${input.commentText}"`,
      fallbackText: fallbackReply,
    });
    draftReply = completion.text.trim().slice(0, 480) || fallbackReply;
  }

  const now = new Date().toISOString();
  const nextStatus: "draft" | "approved" | "copied" =
    input.action === "approve"
      ? "approved"
      : input.action === "copy"
        ? "copied"
        : "draft";

  let row = input.commentId
    ? db
        .select()
        .from(trainingFeedback)
        .where(eq(trainingFeedback.id, input.commentId))
        .get()
    : undefined;

  const metaJson = encodeBuyingMeta({
    authorHandle,
    platform,
    intentScore: 90,
    matchedTrigger: input.commentText.match(BUYING_INTENT_REGEX)?.[1] || "buyer inquiry",
    matchedSlug: offerMatch.slug,
    matchedOfferName: offerMatch.partnerName,
    approvalStatus: nextStatus,
  });

  if (row) {
    db.update(trainingFeedback)
      .set({
        draftReply,
        sourceRefId: metaJson,
        userNote: `Status: ${nextStatus} · ${offerMatch.slug}`,
      })
      .where(eq(trainingFeedback.id, row.id))
      .run();
    row = db.select().from(trainingFeedback).where(eq(trainingFeedback.id, row.id)).get()!;
  } else {
    const newId = `tfb_bi_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    db.insert(trainingFeedback)
      .values({
        id: newId,
        entryType: "buying_intent_comment",
        domain: "cta_placement",
        niche,
        sourceRefId: metaJson,
        contentText: input.commentText,
        userNote: `Status: ${nextStatus} · ${offerMatch.slug}`,
        draftReply,
        processedIntoRuleId: null,
        createdAt: now,
      })
      .run();
    row = db.select().from(trainingFeedback).where(eq(trainingFeedback.id, newId)).get()!;
  }

  let promotedSignalId: string | null = null;
  if (input.action === "promote_idea") {
    promotedSignalId = `sig_obj_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`;
    db.insert(researchSignals)
      .values({
        id: promotedSignalId,
        signalType: "outlier_brief",
        niche,
        title: `Answer Viewer Objection: "${input.commentText.slice(0, 88)}"`,
        sourceName: `Buying-Intent Inbox (${platform})`,
        sourceUrl: null,
        score: 88,
        estRpmUsd: 11.5,
        payloadJson: {
          platform,
          velocityScore: 88,
          gapScore: 85,
          hookMechanic: `Cold open quoting viewer comment "${input.commentText.slice(0, 68)}" with instant proof answer.`,
          monetizationFit: `Route viewers to ${offerMatch.slug} (${offerMatch.partnerName})`,
          assignedOfferId: offerMatch.offerId,
          sparkline: buildInitialSparkline(88, now),
        },
        pinned: true,
        status: "shortlisted",
        createdAt: now,
      })
      .run();
  }

  writeAuditLog({
    actor: "user",
    action: `buying_intent_${input.action || "draft"}`,
    entityType: "training_feedback",
    entityId: row.id,
    status: "executed",
    details: { matchedSlug: offerMatch.slug, promotedSignalId, userId: userId ?? null },
  });

  const meta = decodeBuyingMeta(row.sourceRefId);
  return {
    comment: {
      id: row.id,
      authorHandle: meta.authorHandle,
      platform: meta.platform,
      commentText: row.contentText,
      intentScore: meta.intentScore,
      matchedTrigger: meta.matchedTrigger,
      niche: row.niche,
      draftReply: row.draftReply,
      matchedSlug: meta.matchedSlug,
      matchedOfferName: meta.matchedOfferName,
      approvalStatus: meta.approvalStatus,
      createdAt: row.createdAt,
    },
    draftReply,
    matchedSlug: offerMatch.slug,
    matchedOffer: offerMatch.partnerName,
    promotedSignalId,
  };
}
