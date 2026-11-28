import type { WorkspaceId } from "../../shared/types";

export interface WorkspaceMeta {
  id: WorkspaceId;
  order: number;
  label: string;
  shortLabel: string;
  description: string;
  inSimpleMode: boolean;
  targetPhase: number;
  subViews: string[];
  v1Features: string[];
}

export const WORKSPACES: WorkspaceMeta[] = [
  {
    id: "dashboard",
    order: 1,
    label: "Command Dashboard",
    shortLabel: "Command",
    description: "5-lens live executive telemetry, pipeline status, affiliate EPC/LTV, split-tests, and AI Brain pulse.",
    inSimpleMode: true,
    targetPhase: 2,
    subViews: ["Command", "Pipeline", "Money & Affiliates", "Split-Test Lab", "AI Brain"],
    v1Features: ["f01", "f02", "f03", "f04", "f06"],
  },
  {
    id: "research",
    order: 2,
    label: "Research & Intel",
    shortLabel: "Research",
    description: "Commander deck, Gap & Rival radar, Format DNA cloner, comment sentiment, and background crawler.",
    inSimpleMode: true,
    targetPhase: 4,
    subViews: [
      "Commander Deck",
      "Gap & Rival Radar",
      "Audience & Comments",
      "Trends & News",
      "Crawler Feeds",
    ],
    v1Features: ["f07", "f08", "f09", "f10", "f11", "f14", "f43", "f54", "f55", "f56"],
  },
  {
    id: "studio",
    order: 3,
    label: "Content Studio",
    shortLabel: "Studio",
    description: "Modular 9:16 Cut Studio, FFmpeg NVENC/x264 muxer, 4:5 Carousel Builder, VOD Slicer, and 10m+ Long-Form.",
    inSimpleMode: true,
    targetPhase: 5,
    subViews: [
      "Media Bin & QA",
      "9:16 Cut Studio",
      "4:5 Carousel Builder",
      "VOD Slicer",
      "Faceless & 10m+ Long-Form",
      "Templates & Asset Alignment",
    ],
    v1Features: [
      "f05", "f12", "f13", "f16", "f17", "f18", "f19", "f20", "f21", "f22", "f23", "f24", "f37", "f57",
    ],
  },
  {
    id: "media-lab",
    order: 4,
    label: "Media & AI Lab",
    shortLabel: "AI Lab",
    description: "Public-domain/meme vault, ITU-R BS.1770 audio DSP, image/video/music generation, and Live Voice Producer.",
    inSimpleMode: false,
    targetPhase: 8,
    subViews: [
      "Asset Vault & Discovery",
      "Voiceover & Audio DSP",
      "Image / Video / Music Gen",
      "Live Voice Producer",
    ],
    v1Features: ["f15", "f25", "f26", "f27", "f28", "f29", "f30"],
  },
  {
    id: "affiliates",
    order: 5,
    label: "Affiliates & Funnels",
    shortLabel: "Affiliates",
    description: "Evergreen LTV, Quick-Trend CPA & Clipping Bounties, /go cloaker, hosted /lp bridge pages, and /mediakit.",
    inSimpleMode: true,
    targetPhase: 6,
    subViews: [
      "Dual-Track Offer Vault",
      "Clipping Bounties Hub",
      "Link Cloaker (/go) & Attribution",
      "Hosted Bridge Pages (/lp)",
      "Email Sequences & Sandbox",
      "Sponsors CRM & Live Media Kit",
    ],
    v1Features: ["f31", "f32", "f33", "f35", "f36", "f58"],
  },
  {
    id: "experiments",
    order: 6,
    label: "Split-Test & ROI Lab",
    shortLabel: "Split-Test",
    description: "Classic A/B & Thompson Sampling bandits, real-event Attribution Sankey, 30d MA velocity, and 24x7 heatmap.",
    inSimpleMode: true,
    targetPhase: 7,
    subViews: [
      "Clip & Trial Reel A/B",
      "Funnel & Email Bandits",
      "Attribution Sankey",
      "30d MA Velocity & 90d Forecast",
      "24x7 Heatmap",
      "Sponsor Health",
    ],
    v1Features: ["f34", "f38", "f39", "f40", "f41", "f42", "f45", "f53"],
  },
  {
    id: "publish",
    order: 7,
    label: "Publish & Fleet",
    shortLabel: "Publish",
    description: "Publish calendar, compliance & disclosure guard, IG Trial Reel outward syndication, and 12-platform fleet.",
    inSimpleMode: false,
    targetPhase: 8,
    subViews: [
      "Publish Queue & Calendar",
      "Auto-Syndication & Pre-Flight",
      "12-Platform Expansion",
      "Channel Fleet",
    ],
    v1Features: ["f44", "f48", "f59"],
  },
  {
    id: "brain",
    order: 8,
    label: "AI Brain & Training",
    shortLabel: "AI Brain",
    description: "12-stage real missions, SelfMem Playbook rules, Swipe File feedback, scheduled learning, and Brand Voice.",
    inSimpleMode: false,
    targetPhase: 3,
    subViews: [
      "12-Stage Missions",
      "SelfMem Playbook Rules",
      "Swipe File & Feedback",
      "Scheduled Learning",
      "Brand Voice",
    ],
    v1Features: ["f46"],
  },
  {
    id: "system",
    order: 9,
    label: "System, Backups & Academy",
    shortLabel: "System",
    description: "Compute & LM Studio routing, Discord/Telegram/WhatsApp bridge, SQLite/R2 backups, Security Vault, and 20-Ch Academy.",
    inSimpleMode: false,
    targetPhase: 8,
    subViews: [
      "Compute & LM Studio",
      "Discord / Telegram / WhatsApp",
      "Backups & Snapshots",
      "Security & API Vault",
      "GitOps & MCP",
      "20-Ch Academy",
    ],
    v1Features: ["f47", "f49", "f50", "f51", "f52", "f60", "f61"],
  },
];

export function getWorkspaceMeta(id: WorkspaceId): WorkspaceMeta {
  return WORKSPACES.find((w) => w.id === id) || WORKSPACES[0];
}
