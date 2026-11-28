import { desc, eq } from "drizzle-orm";
import type { AtomizedClipPack, AuditActor } from "../../../shared/types";
import { db } from "../../db/client";
import { clips, cloakedLinks, landingPages, longFormBlueprints } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

const SHORT_VIDEO_PLATFORMS: Array<{
  platform: string;
  aspectRatio: string;
  complianceNote: string;
}> = [
  { platform: "TikTok", aspectRatio: "9:16", complianceNote: "Target 65–90s for Creator Rewards; zero rival watermarks." },
  { platform: "YouTube Shorts", aspectRatio: "9:16", complianceNote: "25–58s rapid cut (or >60s w/ royalty-free audio); 100/day upload quota." },
  { platform: "Instagram Reels", aspectRatio: "9:16", complianceNote: "Test as IG Trial Reel first; distinct visual/audio hook." },
  { platform: "Facebook Reels", aspectRatio: "9:16", complianceNote: "High-contrast top/center safe-zone captions." },
  { platform: "Snapchat Spotlight", aspectRatio: "9:16", complianceNote: "Full-bleed 9:16 without border templates." },
  { platform: "Pinterest Video", aspectRatio: "9:16 / 2:3", complianceNote: "Evergreen search keywords + upfront #ad tag." },
  { platform: "Lemon8", aspectRatio: "3:4 / 9:16", complianceNote: "Tutorial breakdown + itemized checklist overlay." },
  { platform: "Rumble", aspectRatio: "9:16 / 16:9", complianceNote: "Clear spoken commentary attribution." },
  { platform: "LinkedIn", aspectRatio: "9:16 / 4:5", complianceNote: "Lead with workflow ROI & operator takeaway." },
  { platform: "X", aspectRatio: "9:16 / 16:9", complianceNote: "Native video in main post; place /go link in self-reply (#1)." },
  { platform: "Bluesky", aspectRatio: "9:16 (<=60s)", complianceNote: "ATProto zero app review; include descriptive alt-text." },
  { platform: "Threads", aspectRatio: "9:16 / 4:5", complianceNote: "Open with a polarising workflow question to drive replies." },
];

export function atomizeClipOmnibus(
  clipOrBlueprintId: string,
  opts?: {
    goSlug?: string;
    lpSlug?: string;
    jurisdiction?: "UK" | "US" | "EU";
  },
  actor: AuditActor = "user",
  userId?: string
): AtomizedClipPack {
  const clip = db.select().from(clips).where(eq(clips.id, clipOrBlueprintId)).get();
  const blueprint = !clip
    ? db.select().from(longFormBlueprints).where(eq(longFormBlueprints.id, clipOrBlueprintId)).get()
    : null;

  if (!clip && !blueprint) {
    throw new Error("CLIP_OR_BLUEPRINT_NOT_FOUND");
  }

  const defaultLink = db.select().from(cloakedLinks).orderBy(desc(cloakedLinks.createdAt)).limit(1).get();
  const defaultLp = db.select().from(landingPages).orderBy(desc(landingPages.createdAt)).limit(1).get();

  const goSlug = opts?.goSlug || defaultLink?.slug || "starter-stack";
  const lpSlug = opts?.lpSlug || defaultLp?.slug || "creator-checklist";
  const goPath = `/go/${goSlug}`;
  const lpPath = `/lp/${lpSlug}`;
  const jurisdiction = opts?.jurisdiction || "UK";
  const disclosureTag =
    jurisdiction === "UK"
      ? "#ad · Affiliate Partner"
      : jurisdiction === "EU"
        ? "#ad · Werbehinweis"
        : "#ad #affiliate";

  const sourceTitle = clip ? clip.title : blueprint!.longFormTitle;
  const niche = (clip ? clip.niche : blueprint!.niche) || "tech-ai";
  const transcript =
    (clip ? clip.transcript : blueprint!.fullScript)?.trim() ||
    `${sourceTitle} breaks down the exact workflow to capture higher retention and recurring monetization without bloated tools.`;
  const seoSlug = sourceTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64) || "clip-breakdown";
  const now = new Date().toISOString();

  const shortFormVideo = SHORT_VIDEO_PLATFORMS.map((spec) => ({
    platform: spec.platform,
    aspectRatio: spec.aspectRatio,
    title: `${sourceTitle}`.slice(0, 95),
    hook: `Stop guessing ${niche}: ${sourceTitle.slice(0, 58)}`,
    caption: `${sourceTitle}\n\nFull checklist & workflow -> ${spec.platform === "X" ? "reply #1" : lpPath} (${disclosureTag})`,
    hashtags: [`#${niche.replace(/[^a-z0-9]/gi, "")}`, "#CreatorWorkflow", "#ClipStudio"],
    ctaLink: spec.platform === "X" ? goPath : lpPath,
    complianceNote: spec.complianceNote,
  }));

  const baseSlides = [
    `01 · Hook: Why ${sourceTitle.slice(0, 48)} changes ${niche} ROI`,
    `02 · Problem: Most creators lose 60%+ clicks to un-tracked bio links`,
    `03 · Step 1: Audit 3s scroll-stop & -14 LUFS voiceover clarity`,
    `04 · Step 2: Place Mid-Clip CTA at 58% retention peak`,
    `05 · Step 3: Route buyers into ${lpPath} + Day-4 Offer Ladder`,
    `06 · Save & Grab the Stack at ${goPath} (${disclosureTag})`,
  ];

  const carouselsAndDecks = [
    { format: "Instagram 4:5 Carousel", aspectRatio: "4:5 (1080x1350)", coverHeadline: sourceTitle, slides: baseSlides, ctaSlide: `Comment STACK or visit ${lpPath}` },
    { format: "TikTok Photo Mode", aspectRatio: "9:16 (1080x1920)", coverHeadline: `5-Step ${niche} Playbook`, slides: baseSlides, ctaSlide: `Save this swipe pack -> ${goPath}` },
    { format: "LinkedIn PDF Carousel", aspectRatio: "4:5 PDF Deck", coverHeadline: `Operator Teardown: ${sourceTitle}`, slides: baseSlides, ctaSlide: `Download full SOP at ${lpPath}` },
    { format: "Pinterest Idea Pin", aspectRatio: "2:3 Evergreen Pin", coverHeadline: `How to Automate ${sourceTitle.slice(0, 36)}`, slides: baseSlides.slice(0, 5), ctaSlide: `Tap link -> ${lpPath}` },
    { format: "Lemon8 Magazine", aspectRatio: "3:4 Editorial", coverHeadline: `${sourceTitle} Checklist`, slides: baseSlides, ctaSlide: `Full toolkit: ${goPath}` },
    { format: "Substack Notes Visual", aspectRatio: "16:9 / 4:5 Card", coverHeadline: `Field Notes: ${sourceTitle}`, slides: baseSlides.slice(0, 4), ctaSlide: `Read full issue + ${lpPath}` },
  ];

  const communityBroadcasts = [
    {
      channel: "Telegram Channel",
      subjectOrHeader: `NEW DROP · ${sourceTitle}`,
      messageBody: `${transcript.slice(0, 220)}\n\nChecklist: ${lpPath}\nDirect tool link: ${goPath} (${disclosureTag})`,
      ctaUrl: lpPath,
    },
    {
      channel: "WhatsApp Channel",
      subjectOrHeader: `${sourceTitle}`,
      messageBody: `Quick 60s teardown: ${transcript.slice(0, 180)} -> Grab the template: ${lpPath}`,
      ctaUrl: lpPath,
    },
    {
      channel: "Discord Drop",
      subjectOrHeader: `@here New ${niche} Breakdown: ${sourceTitle}`,
      messageBody: `We just shipped "${sourceTitle}". Full SOP & /go tracked stack inside ${lpPath}.`,
      ctaUrl: goPath,
    },
    {
      channel: "Skool / Whop Post",
      subjectOrHeader: `Case Study: ${sourceTitle}`,
      messageBody: `Here is the step-by-step workflow extracted from our top ${niche} clip:\n1. Hook audit\n2. Mid-clip bridge\n3. ${lpPath} funnel`,
      ctaUrl: lpPath,
    },
    {
      channel: "Newsletter Issue",
      subjectOrHeader: `[Issue] ${sourceTitle} (3-minute breakdown)`,
      messageBody: `${transcript.slice(0, 320)}\n\nContinue reading & claim bonus stack: ${lpPath} (${disclosureTag})`,
      ctaUrl: lpPath,
    },
  ];

  const seoMarkdown = [
    `# ${sourceTitle}`,
    "",
    `> *${disclosureTag}* · Canonical Resource: [${lpPath}](${lpPath})`,
    "",
    "## Executive Summary",
    transcript,
    "",
    "## Step-by-Step Implementation",
    "1. **Hook & Scroll-Stop Verification:** Audit the first 0.5s frame and cut dead air >0.4s.",
    `2. **Mid-Clip Monetization Bridge:** Route high-intent viewers at 58% retention directly to \`${lpPath}\`.`,
    `3. **Evergreen Offer Stack:** Pair recurring tools via \`${goPath}\` with automated Day-4 downsells.`,
    "",
    `## Get the Complete Template`,
    `Download the live checklist and stack links at [${lpPath}](${lpPath}).`,
  ].join("\n");

  const searchAndSeo = {
    seoBlogArticle: {
      title: `${sourceTitle}: Complete 2026 Operator Guide`,
      slug: seoSlug,
      metaDescription: `${sourceTitle} — step-by-step ${niche} workflow, retention benchmarks, and verified toolkit (${lpPath}).`,
      canonicalLpUrl: lpPath,
      markdownBody: seoMarkdown,
      targetPlatforms: ["WordPress", "Ghost", "Medium", "Dev.to"],
    },
    quoraRedditBrief: {
      questionAngle: `What is the fastest ${niche} workflow to turn short-form clips into recurring affiliate revenue?`,
      valueAnswer: `Based on our production telemetry for "${sourceTitle}": 1) Remove >0.4s dead air, 2) Hold 55%+ viewers to the mid-clip bridge, 3) Send traffic to an owned bridge page instead of a bare bio link.`,
      softCta: `I documented the exact checklist at ${lpPath} (${disclosureTag}).`,
    },
    googleBusinessProfileUpdate: {
      headline: `New ${niche} Guide: ${sourceTitle.slice(0, 46)}`,
      summary: `${transcript.slice(0, 160)} Read the full breakdown and download our free template.`,
      ctaType: "LEARN_MORE",
      ctaUrl: lpPath,
    },
  };

  const durationSec = clip ? Math.round(clip.durationSec || 45) : (blueprint!.targetDurationMin || 10) * 60;
  const audioMicroPodcast = {
    episodeTitle: `Micro-Pod · ${sourceTitle}`,
    showNotes: `${transcript.slice(0, 300)} | Full stack: ${lpPath} | ${disclosureTag}`,
    chapters: ["00:00 Hook & Core Thesis", "00:18 Proof & Telemetry", "00:42 Actionable CTA Bridge"],
    enclosureUrl: `/feed/podcast.xml#${clipOrBlueprintId}`,
    podcastFeedUrl: "/feed/podcast.xml",
    durationSec,
  };

  writeAuditLog({
    actor,
    action: "clip_atomized_omnibus",
    entityType: clip ? "clip" : "long_form_blueprint",
    entityId: clipOrBlueprintId,
    status: "executed",
    details: { shortFormCount: shortFormVideo.length, carouselCount: carouselsAndDecks.length, userId: userId ?? null },
  });

  return {
    sourceId: clipOrBlueprintId,
    sourceKind: clip ? "clip" : "long_form_blueprint",
    sourceTitle,
    niche,
    generatedAt: now,
    modalities: {
      shortFormVideo,
      carouselsAndDecks,
      communityBroadcasts,
      searchAndSeo,
      audioMicroPodcast,
    },
  };
}
