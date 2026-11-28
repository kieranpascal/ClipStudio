import type { DistributionPlatformId } from "../../../shared/types";

export interface PlatformSpec {
  id: DistributionPlatformId;
  aspectRatio: string;
  durationTarget: string;
  maxTitleLen: number;
  maxHashtags: number;
  ctaPlacement: string;
  complianceTip: string;
}

export const ALL_12_PLATFORMS: PlatformSpec[] = [
  {
    id: "YouTube Shorts",
    aspectRatio: "9:16 (1080x1920)",
    durationTarget: "25–58s (or >60s w/ royalty-free audio)",
    maxTitleLen: 95,
    maxHashtags: 3,
    ctaPlacement: "Related Video + Pinned Comment /go link",
    complianceTip: "Avoid >60s copyrighted audio (global Content ID block risk). Include #ad if affiliate/sponsor.",
  },
  {
    id: "TikTok",
    aspectRatio: "9:16 (1080x1920)",
    durationTarget: "65–90s Creator Rewards (or 25–45s rapid)",
    maxTitleLen: 150,
    maxHashtags: 5,
    ctaPlacement: "Bio Link / TikTok Shop SKU / Comment Trigger",
    complianceTip: "Creator Rewards requires >60s original footage with zero rival platform watermarks.",
  },
  {
    id: "Instagram Reels",
    aspectRatio: "9:16 (1080x1920)",
    durationTarget: "22–55s (Trial Reel hook test first)",
    maxTitleLen: 140,
    maxHashtags: 5,
    ctaPlacement: "Comment Keyword -> /lp bridge page",
    complianceTip: "Use visually & audio-distinct openings for Trial Reels (never text-only duplicates).",
  },
  {
    id: "Instagram Carousels",
    aspectRatio: "4:5 (1080x1350)",
    durationTarget: "5–10 slides (+81% engagement save format)",
    maxTitleLen: 120,
    maxHashtags: 6,
    ctaPlacement: "Final Save/Bookmark CTA Slide + Bio /lp",
    complianceTip: "Place #ad / Affiliate Partner notice on Slide 1 or caption lead.",
  },
  {
    id: "X/Twitter",
    aspectRatio: "9:16 or 16:9 native MP4",
    durationTarget: "30–120s native upload",
    maxTitleLen: 240,
    maxHashtags: 2,
    ctaPlacement: "Reply #1 direct /go link (avoid link in main post)",
    complianceTip: "Native video outperforms external YouTube links; put /go link in self-reply.",
  },
  {
    id: "LinkedIn",
    aspectRatio: "9:16 or 4:5 vertical",
    durationTarget: "45–120s workflow teardown",
    maxTitleLen: 180,
    maxHashtags: 3,
    ctaPlacement: "First comment /lp lead magnet + newsletter CTA",
    complianceTip: "Lead with concrete ROI / workflow breakdown; zero meme spam.",
  },
  {
    id: "Threads",
    aspectRatio: "9:16 / 4:5 native cut",
    durationTarget: "20–60s debate starter",
    maxTitleLen: 220,
    maxHashtags: 2,
    ctaPlacement: "Thread reply with /lp checklist",
    complianceTip: "Open with a contrarian question to maximize thread replies.",
  },
  {
    id: "Facebook Reels",
    aspectRatio: "9:16 (1080x1920)",
    durationTarget: "25–60s high-clarity captions",
    maxTitleLen: 125,
    maxHashtags: 4,
    ctaPlacement: "Pinned comment /go link",
    complianceTip: "Keep bold top/center captions inside safe margins for older demographic legibility.",
  },
  {
    id: "Snapchat Spotlight",
    aspectRatio: "9:16 full bleed",
    durationTarget: "18–55s fast-cut",
    maxTitleLen: 80,
    maxHashtags: 3,
    ctaPlacement: "Profile Public Story link",
    complianceTip: "Zero third-party watermarks or static text borders.",
  },
  {
    id: "Pinterest Idea Pins",
    aspectRatio: "9:16 or 2:3 vertical",
    durationTarget: "15–45s evergreen tutorial",
    maxTitleLen: 100,
    maxHashtags: 4,
    ctaPlacement: "Destination /lp bridge URL + product tag",
    complianceTip: "Optimize title for evergreen search keywords + upfront affiliate disclosure.",
  },
  {
    id: "Rumble",
    aspectRatio: "9:16 or 16:9",
    durationTarget: "45–120s commentary / gaming",
    maxTitleLen: 100,
    maxHashtags: 4,
    ctaPlacement: "Description top line /go link",
    complianceTip: "Verify commentary transformation & clear spoken attribution.",
  },
  {
    id: "Bluesky",
    aspectRatio: "9:16 / 16:9 (<=60s)",
    durationTarget: "20–58s crisp native clip",
    maxTitleLen: 250,
    maxHashtags: 2,
    ctaPlacement: "Inline /lp card or self-reply",
    complianceTip: "Keep under 60s native video limit and include alt-text summary.",
  },
];
