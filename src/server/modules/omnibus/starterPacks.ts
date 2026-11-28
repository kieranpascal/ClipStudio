import type { IngestionConnectorType } from "../../../shared/types";

export interface StarterSourceSeed {
  id: string;
  name: string;
  connectorType: IngestionConnectorType;
  urlOrQuery: string;
  category: string;
  niche: string;
}

export interface IngestedRawItem {
  sourceId: string;
  sourceName: string;
  connectorType: IngestionConnectorType;
  title: string;
  url: string;
  niche: string;
  velocityScore: number;
  isLaunchCandidate?: boolean;
  estRecurringCommissionPct?: number;
  estLtvUsd?: number;
  publishedAt: string;
}

export const STARTER_INGESTION_PACK: StarterSourceSeed[] = [
  {
    id: "src_yt_atom_creator",
    name: "YouTube Creator Insider Atom",
    connectorType: "youtube_atom",
    urlOrQuery: "https://www.youtube.com/feeds/videos.xml?channel_id=UCGg-ULlqeZRXARFO4tVRXjg",
    category: "platform-updates",
    niche: "tech-ai",
  },
  {
    id: "src_gnews_creator",
    name: "Google News · Creator Monetization",
    connectorType: "google_news_rss",
    urlOrQuery: "https://news.google.com/rss/search?q=creator+economy+youtube+shorts+tiktok+monetization",
    category: "news-rss",
    niche: "tech-ai",
  },
  {
    id: "src_gtrends_daily",
    name: "Google Trends Daily US",
    connectorType: "google_trends_rss",
    urlOrQuery: "https://trends.google.com/trending/rss?geo=US",
    category: "trends",
    niche: "finance",
  },
  {
    id: "src_hn_algolia_ai",
    name: "Hacker News Algolia · AI Video & Agents",
    connectorType: "hacker_news",
    urlOrQuery: "AI video editor local GPU ffmpeg agent",
    category: "dev-community",
    niche: "tech-ai",
  },
  {
    id: "src_ph_launches",
    name: "Product Hunt · SaaS & Creator Launches",
    connectorType: "product_hunt_rss",
    urlOrQuery: "https://www.producthunt.com/feed",
    category: "saas-launches",
    niche: "tech-ai",
  },
  {
    id: "src_gh_releases_ai",
    name: "GitHub Releases · Open Creator Stack",
    connectorType: "github_releases",
    urlOrQuery: "https://github.com/postiz-app/postiz-app/releases.atom",
    category: "open-source",
    niche: "tech-ai",
  },
  {
    id: "src_bsky_creator",
    name: "Bluesky Public Search · Short-Form ROI",
    connectorType: "bluesky_search",
    urlOrQuery: "short form video retention affiliate funnel",
    category: "social-pulse",
    niche: "tech-ai",
  },
  {
    id: "src_wiki_spikes",
    name: "Wikipedia Pageview Spikes",
    connectorType: "wikipedia_spikes",
    urlOrQuery: "https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access",
    category: "macro-spikes",
    niche: "faceless-doc",
  },
  {
    id: "src_arxiv_ai",
    name: "ArXiv cs.AI Multimodal Releases",
    connectorType: "arxiv_rss",
    urlOrQuery: "https://rss.arxiv.org/rss/cs.AI",
    category: "research",
    niche: "tech-ai",
  },
  {
    id: "src_platform_changelog",
    name: "Official Platform & Compliance Changelogs",
    connectorType: "platform_changelog",
    urlOrQuery: "https://support.google.com/youtube/announcements/rss",
    category: "policy-radar",
    niche: "tech-ai",
  },
];

export function buildDeterministicDryRunItems(source: {
  id: string;
  name: string;
  connectorType: IngestionConnectorType;
  niche: string;
  urlOrQuery: string;
}): IngestedRawItem[] {
  const now = new Date().toISOString();
  const baseUrl = source.urlOrQuery.startsWith("https://")
    ? source.urlOrQuery
    : `https://signals.clipstudio.local/topic/${encodeURIComponent(source.connectorType)}`;

  switch (source.connectorType) {
    case "youtube_atom":
      return [
        {
          sourceId: source.id,
          sourceName: source.name,
          connectorType: source.connectorType,
          title: "Local GPU Video Agents Replace Cloud Editing Subscriptions",
          url: `${baseUrl}#yt-gpu-agents`,
          niche: source.niche,
          velocityScore: 91,
          publishedAt: now,
        },
        {
          sourceId: source.id,
          sourceName: source.name,
          connectorType: source.connectorType,
          title: "Shorts 60s Content ID Audio Split Guide",
          url: `${baseUrl}#yt-shorts-split`,
          niche: source.niche,
          velocityScore: 86,
          publishedAt: now,
        },
      ];
    case "hacker_news":
      return [
        {
          sourceId: source.id,
          sourceName: source.name,
          connectorType: source.connectorType,
          title: "Local GPU Video Agents Replace Cloud Editing Subscriptions",
          url: "https://news.ycombinator.com/item?id=44100211",
          niche: source.niche,
          velocityScore: 93,
          publishedAt: now,
        },
        {
          sourceId: source.id,
          sourceName: source.name,
          connectorType: source.connectorType,
          title: "SQLite WAL + Litestream Zero-Cost Creator Analytics",
          url: "https://news.ycombinator.com/item?id=44100299",
          niche: source.niche,
          velocityScore: 82,
          publishedAt: now,
        },
      ];
    case "bluesky_search":
    case "mastodon_tag":
      return [
        {
          sourceId: source.id,
          sourceName: source.name,
          connectorType: source.connectorType,
          title: "Local GPU Video Agents Replace Cloud Editing Subscriptions",
          url: "https://bsky.app/profile/creatorops.bsky.social/post/3klocalgpu",
          niche: source.niche,
          velocityScore: 89,
          publishedAt: now,
        },
        {
          sourceId: source.id,
          sourceName: source.name,
          connectorType: source.connectorType,
          title: "Comment-to-DM Funnel Benchmarks Beat Bio Links 4x",
          url: "https://bsky.app/profile/growthlab.bsky.social/post/3kdmfunnel",
          niche: source.niche,
          velocityScore: 85,
          publishedAt: now,
        },
      ];
    case "product_hunt_rss":
      return [
        {
          sourceId: source.id,
          sourceName: source.name,
          connectorType: source.connectorType,
          title: "Launch: ClipMetrics Pro — Automated Retention & Partner Payout SaaS",
          url: "https://www.producthunt.com/posts/clipmetrics-pro",
          niche: "tech-ai",
          velocityScore: 90,
          isLaunchCandidate: true,
          estRecurringCommissionPct: 30,
          estLtvUsd: 210,
          publishedAt: now,
        },
        {
          sourceId: source.id,
          sourceName: source.name,
          connectorType: source.connectorType,
          title: "Comment-to-DM Funnel Benchmarks Beat Bio Links 4x",
          url: "https://www.producthunt.com/posts/dm-funnel-benchmarks",
          niche: "tech-ai",
          velocityScore: 84,
          publishedAt: now,
        },
      ];
    case "github_releases":
      return [
        {
          sourceId: source.id,
          sourceName: source.name,
          connectorType: source.connectorType,
          title: "Launch: VoiceClone Studio v2.4 — Open Self-Hosted Dubbing SaaS",
          url: "https://github.com/creator-stack/voiceclone-studio/releases/tag/v2.4.0",
          niche: "tech-ai",
          velocityScore: 88,
          isLaunchCandidate: true,
          estRecurringCommissionPct: 25,
          estLtvUsd: 180,
          publishedAt: now,
        },
      ];
    case "google_news_rss":
    case "google_trends_rss":
      return [
        {
          sourceId: source.id,
          sourceName: source.name,
          connectorType: source.connectorType,
          title: "TikTok Creator Rewards 65s Payout Surge Q4",
          url: `${baseUrl}#tiktok-rewards-65s`,
          niche: source.niche,
          velocityScore: 87,
          publishedAt: now,
        },
      ];
    default:
      return [
        {
          sourceId: source.id,
          sourceName: source.name,
          connectorType: source.connectorType,
          title: `${source.name}: Niche Pulse Brief`,
          url: `${baseUrl}#pulse-${source.id}`,
          niche: source.niche,
          velocityScore: 68,
          publishedAt: now,
        },
      ];
  }
}
