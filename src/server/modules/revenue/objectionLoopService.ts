import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  ObjectionCluster,
  ObjectionHealResult,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  approvalGates,
  emailSequences,
  landingPages,
  trainingFeedback,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { createClipRecord } from "../clips/service";
import { addSequenceStep, createSequence } from "../funnels/emailService";

const OBJECTION_BUCKETS: Array<{
  theme: string;
  rx: RegExp;
  rebuttal: string;
}> = [
  {
    theme: "Price & ROI Justification",
    rx: /\b(price|cost|expensive|how much|worth it|subscription|free)\b/i,
    rebuttal:
      "Start with the free starter tier or 14-day sandbox — one saved edit/funnel pays back the monthly fee.",
  },
  {
    theme: "Setup Complexity & Time",
    rx: /\b(hard|complex|time|setup|beginner|work on|mac|windows)\b/i,
    rebuttal:
      "Runs out of the box with pre-built templates in under 10 minutes — zero coding required.",
  },
  {
    theme: "Proof & Authenticity Skepticism",
    rx: /\b(fake|real|proof|scam|actually|work|results|trust)\b/i,
    rebuttal:
      "Verified using live SQLite attribution events and post-render FFprobe telemetry.",
  },
];

export function healCommentObjections(
  input: {
    landingPageId?: string;
    sequenceId?: string;
    customComments?: string[];
    niche?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): ObjectionHealResult {
  const feedbackRows = db
    .select()
    .from(trainingFeedback)
    .where(eq(trainingFeedback.entryType, "buying_intent_comment"))
    .orderBy(desc(trainingFeedback.createdAt))
    .limit(40)
    .all();

  const allComments = [
    ...(input.customComments || []),
    ...feedbackRows.map((r) => r.contentText),
  ].filter(Boolean);

  const samplePool =
    allComments.length > 0
      ? allComments
      : [
          "Is this actually worth the subscription price for a small channel?",
          "How long does the setup take if I'm a beginner?",
          "Does this work without paying for expensive cloud tools?",
        ];

  const clusters: ObjectionCluster[] = OBJECTION_BUCKETS.map((bucket) => {
    const matched = samplePool.filter((c) => bucket.rx.test(c));
    return {
      theme: bucket.theme,
      count: Math.max(1, matched.length),
      sampleComments: (matched.length > 0 ? matched : samplePool.slice(0, 1)).slice(0, 3),
      recommendedRebuttal: bucket.rebuttal,
    };
  });

  const proposedFaqItems = clusters.map((c) => ({
    question: `Addressing "${c.theme}": ${c.sampleComments[0]}`,
    answer: c.recommendedRebuttal,
  }));

  const targetLp = input.landingPageId
    ? db.select().from(landingPages).where(eq(landingPages.id, input.landingPageId)).get()
    : db.select().from(landingPages).orderBy(desc(landingPages.createdAt)).get();

  const now = new Date().toISOString();
  let landingPageGateId: string | null = null;
  if (targetLp) {
    landingPageGateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;
    const faqAddon = proposedFaqItems
      .map((f) => `${f.question} → ${f.answer}`)
      .join(" | ")
      .slice(0, 180);
    db.insert(approvalGates)
      .values({
        id: landingPageGateId,
        missionId: null,
        copilotThreadId: null,
        toolName: "publish_landing_page",
        toolArgsJson: {
          pageId: targetLp.id,
          slug: targetLp.slug,
          headline: targetLp.headline,
          active: true,
        },
        previewSummary: `Publish FAQ objection-buster update to live /lp/${targetLp.slug}: ${faqAddon}`,
        estCostUsd: 0,
        status: "pending",
        resolvedAt: null,
        createdAt: now,
      })
      .run();
  }

  let seq = input.sequenceId
    ? db.select().from(emailSequences).where(eq(emailSequences.id, input.sequenceId)).get()
    : db.select().from(emailSequences).orderBy(desc(emailSequences.createdAt)).get();

  if (!seq) {
    const createdSeq = createSequence(
      {
        name: "Objection-Crusher Auto Sequence",
        niche: input.niche || "tech-ai",
        triggerLpId: targetLp?.id ?? null,
        linkedOfferId: targetLp?.linkedOfferId ?? null,
        active: false,
      },
      userId
    );
    seq = db.select().from(emailSequences).where(eq(emailSequences.id, createdSeq.id)).get()!;
  }

  const step2 = addSequenceStep(seq.id, {
    stepOrder: 2,
    delayDays: 1,
    subjectA: `Quick answer to "${clusters[0].theme}"`,
    subjectB: `Before you decide — 3 common questions answered`,
    bodyMarkdown: [
      `We noticed creators asking these exact questions:`,
      "",
      ...proposedFaqItems.map((f) => `**Q: ${f.question}**\n${f.answer}\n`),
      "Reply to this email or check your starter checklist anytime.",
    ].join("\n"),
  });

  const clipTitle = `Objection Buster: ${clusters[0].theme}`;
  const clip = createClipRecord(
    {
      title: clipTitle,
      niche: input.niche || targetLp?.niche || "tech-ai",
      sourcePlatform: "YouTube Shorts",
      durationSec: 35,
      transcript: [
        `[0-3s Hook] "${clusters[0].sampleComments[0]}" — here is the honest 35-second answer.`,
        `[3-22s Rebuttal] ${clusters[0].recommendedRebuttal} ${clusters[1].recommendedRebuttal}`,
        `[22-35s CTA] Full FAQ & free starter checklist in the pinned link (#ad).`,
      ].join("\n"),
      hookBannerText: "HONEST 35S ANSWER",
    },
    userId
  );

  const summary = `Clustered ${samplePool.length} objections into ${clusters.length} themes -> created ASK gate for /lp/${targetLp?.slug || "draft"}, Step-2 objection email (${step2?.id || "none"}), and 35s clip (${clip.id}).`;

  writeAuditLog({
    actor,
    action: "comment_objections_healed",
    entityType: "clip",
    entityId: clip.id,
    status: "executed",
    details: {
      landingPageGateId,
      sequenceId: seq.id,
      step2EmailId: step2?.id ?? null,
      objectionClipId: clip.id,
      userId: userId ?? null,
    },
  });

  return {
    clusters,
    proposedFaqItems,
    landingPageGateId,
    sequenceId: seq.id,
    step2EmailId: step2?.id ?? null,
    objectionClipId: clip.id,
    summary,
  };
}
