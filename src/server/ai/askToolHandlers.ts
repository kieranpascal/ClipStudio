import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { db } from "../db/client";
import {
  clips,
  cloakedLinks,
  experiments,
  landingPages,
  playbookRules,
} from "../db/schema";
import { jobQueue } from "../jobs/queue";
import type { ToolExecutionResult } from "./autoToolHandlers";

export async function runPublishClipLive(args: {
  clipId?: string;
  publishStatus?: "published" | "scheduled";
  scheduledFor?: string;
}): Promise<ToolExecutionResult> {
  const target = args.clipId
    ? db.select().from(clips).where(eq(clips.id, args.clipId)).get()
    : db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(1).get();

  if (!target) {
    return {
      summary: "No matching clip found in SQLite to publish.",
      output: { updated: false },
    };
  }

  const nextStatus = args.publishStatus || "published";
  const now = new Date().toISOString();
  db.update(clips)
    .set({
      publishStatus: nextStatus,
      scheduledFor: nextStatus === "scheduled" ? args.scheduledFor || now : target.scheduledFor,
      publishedAt: nextStatus === "published" ? now : target.publishedAt,
      updatedAt: now,
    })
    .where(eq(clips.id, target.id))
    .run();

  return {
    summary: `Updated clip "${target.title}" (${target.id}) to publishStatus="${nextStatus}".`,
    output: { clipId: target.id, title: target.title, publishStatus: nextStatus, updatedAt: now },
  };
}

export async function runSendEmailBroadcast(args: {
  subject: string;
  audienceTag?: string;
  sandboxMode?: boolean;
}): Promise<ToolExecutionResult> {
  const job = jobQueue.enqueue({
    jobType: "email_send",
    payload: {
      subject: args.subject,
      audienceTag: args.audienceTag || "all_active",
      sandboxMode: args.sandboxMode ?? true,
    },
  });
  return {
    summary: `Queued email broadcast job ${job.id} ("${args.subject}", sandbox=${args.sandboxMode ?? true}).`,
    output: { jobId: job.id, subject: args.subject, status: job.status },
  };
}

export async function runPushLiveFunnelOrLinkChange(args: {
  targetType: "landing_page" | "cloaked_link";
  targetId?: string;
  headline?: string;
  ctaButtonText?: string;
  label?: string;
  active?: boolean;
}): Promise<ToolExecutionResult> {
  if (args.targetType === "cloaked_link") {
    const link = args.targetId
      ? db.select().from(cloakedLinks).where(eq(cloakedLinks.id, args.targetId)).get()
      : db.select().from(cloakedLinks).orderBy(desc(cloakedLinks.createdAt)).limit(1).get();
    if (!link) {
      return { summary: "No cloaked link found to update.", output: { updated: false } };
    }
    db.update(cloakedLinks)
      .set({
        label: args.label || link.label,
        active: args.active ?? link.active,
      })
      .where(eq(cloakedLinks.id, link.id))
      .run();
    return {
      summary: `Updated cloaked link /go/${link.slug} (${link.id}).`,
      output: { targetType: "cloaked_link", id: link.id, slug: link.slug },
    };
  }

  const lp = args.targetId
    ? db.select().from(landingPages).where(eq(landingPages.id, args.targetId)).get()
    : db.select().from(landingPages).orderBy(desc(landingPages.createdAt)).limit(1).get();
  if (!lp) {
    return { summary: "No landing page found to update.", output: { updated: false } };
  }
  db.update(landingPages)
    .set({
      headline: args.headline || lp.headline,
      ctaButtonText: args.ctaButtonText || lp.ctaButtonText,
      active: args.active ?? lp.active,
    })
    .where(eq(landingPages.id, lp.id))
    .run();

  return {
    summary: `Updated live landing page /lp/${lp.slug} (${lp.id}).`,
    output: { targetType: "landing_page", id: lp.id, slug: lp.slug },
  };
}

export async function runPaidCloudMediaGeneration(args: {
  mediaType: "video" | "image" | "music";
  prompt: string;
  clipId?: string;
}): Promise<ToolExecutionResult> {
  const job = jobQueue.enqueue({
    jobType: args.mediaType === "video" ? "ffmpeg_render" : "carousel_render",
    payload: {
      paidCloudMedia: true,
      mediaType: args.mediaType,
      prompt: args.prompt,
      clipId: args.clipId ?? null,
    },
  });
  return {
    summary: `Queued paid cloud ${args.mediaType} generation job ${job.id}.`,
    output: { jobId: job.id, mediaType: args.mediaType, status: job.status },
  };
}

export async function runBakeStrategyRuleIntoDefaults(args: {
  domain?: string;
  niche?: string;
  ruleText: string;
  rationale?: string;
  experimentId?: string;
}): Promise<ToolExecutionResult> {
  const now = new Date().toISOString();
  const id = `pbr_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  db.insert(playbookRules)
    .values({
      id,
      domain: args.domain || "hook",
      niche: args.niche ?? null,
      platform: null,
      ruleText: args.ruleText,
      isAntiPattern: false,
      confidenceScore: 0.85,
      sampleSize: 1,
      liftPct: 0,
      status: "proven_winner",
      rationale: args.rationale || "Baked into global Playbook defaults via approved gate",
      supersedesId: null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  if (args.experimentId) {
    db.update(experiments)
      .set({ status: "winner_locked", promotedRuleId: id })
      .where(eq(experiments.id, args.experimentId))
      .run();
  }

  return {
    summary: `Baked rule "${args.ruleText}" (${id}) into global SelfMem Playbook defaults.`,
    output: { ruleId: id, status: "proven_winner", domain: args.domain || "hook" },
  };
}
