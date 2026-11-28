import type {
  DistributionProviderType,
  ProviderCatalogItem,
  ProviderQuotaAdvisory,
} from "../../../shared/types";

export const PROVIDER_CATALOG: ProviderCatalogItem[] = [
  {
    providerType: "postiz",
    displayName: "Postiz Open-Source Bridge (30+ Channels)",
    supportedChannelCount: 30,
    defaultBaseUrl: "https://api.postiz.com/public/v1",
    defaultChannels: [
      "YouTube Shorts",
      "TikTok",
      "Instagram Reels",
      "Facebook Reels",
      "X",
      "LinkedIn",
      "Threads",
      "Bluesky",
      "Mastodon",
      "Pinterest",
      "Reddit",
      "Slack",
      "Discord",
      "Telegram",
      "Dribbble",
      "Medium",
      "Dev.to",
      "Hashnode",
      "WordPress",
      "Shopify",
      "Nostr",
      "Lemmy",
    ],
    authNote: "Supports cloud API or self-hosted POSTIZ_LOCAL_URL opt-in allowlist; token encrypted in secrets_vault.",
    requiresAppReview: false,
  },
  {
    providerType: "upload_post",
    displayName: "Upload-Post Unified Video API (22 Channels)",
    supportedChannelCount: 22,
    defaultBaseUrl: "https://api.upload-post.com/api/v1",
    defaultChannels: [
      "TikTok",
      "YouTube Shorts",
      "Instagram Reels",
      "Facebook Reels",
      "LinkedIn Video",
      "X Video",
      "Threads",
      "Bluesky",
      "Pinterest Idea Pins",
      "Snapchat Spotlight",
    ],
    authNote: "Single multipart upload fan-out across 22 short-video endpoints.",
    requiresAppReview: false,
  },
  {
    providerType: "buffer",
    displayName: "Buffer GraphQL Scheduling API",
    supportedChannelCount: 12,
    defaultBaseUrl: "https://api.buffer.com/graphql",
    defaultChannels: ["Instagram", "TikTok", "YouTube", "LinkedIn", "Pinterest", "Bluesky", "Mastodon", "Threads"],
    authNote: "Bearer token stored in AES-256-GCM secrets_vault.",
    requiresAppReview: false,
  },
  {
    providerType: "post_bridge",
    displayName: "Post-Bridge Creator Scheduler",
    supportedChannelCount: 14,
    defaultBaseUrl: "https://api.post-bridge.com/v1",
    defaultChannels: ["TikTok", "Instagram Reels", "YouTube Shorts", "Threads", "Bluesky", "X"],
    authNote: "API key header auth for bulk carousel + short-video scheduling.",
    requiresAppReview: false,
  },
  {
    providerType: "ayrshare",
    displayName: "Ayrshare Multi-Social Enterprise API",
    supportedChannelCount: 16,
    defaultBaseUrl: "https://api.ayrshare.com/api/post",
    defaultChannels: ["TikTok", "YouTube", "Instagram", "Facebook", "X", "LinkedIn", "Pinterest", "Reddit", "Telegram"],
    authNote: "Profile-key + Bearer auth for multi-brand agency fleets.",
    requiresAppReview: false,
  },
  {
    providerType: "webhook",
    displayName: "Generic HTTPS Webhook (n8n / Make / Activepieces)",
    supportedChannelCount: 30,
    defaultBaseUrl: "https://hooks.example.com/clipstudio-dispatch",
    defaultChannels: ["Custom n8n Flow", "Make Scenario", "Activepieces Router"],
    authNote: "Strict HTTPS + public DNS SSRF guard; optional HMAC bearer secret.",
    requiresAppReview: false,
  },
  {
    providerType: "telegram_channel",
    displayName: "Telegram Channel Native Broadcast",
    supportedChannelCount: 1,
    defaultBaseUrl: "https://api.telegram.org/bot",
    defaultChannels: ["Telegram Broadcast Channel"],
    authNote: "Zero app review; bot token stored in secrets_vault.",
    requiresAppReview: false,
  },
  {
    providerType: "discord_channel",
    displayName: "Discord Announcement Webhook Bridge",
    supportedChannelCount: 1,
    defaultBaseUrl: "https://discord.com/api/webhooks/",
    defaultChannels: ["Discord Announcements"],
    authNote: "Direct webhook broadcast with rich embed CTA links.",
    requiresAppReview: false,
  },
  {
    providerType: "bluesky",
    displayName: "Bluesky ATProto Direct Bridge (Zero App Review)",
    supportedChannelCount: 1,
    defaultBaseUrl: "https://bsky.social/xrpc/com.atproto.repo.createRecord",
    defaultChannels: ["Bluesky Video & Thread"],
    authNote: "Open ATProto session/app-password — zero third-party app review required.",
    requiresAppReview: false,
  },
  {
    providerType: "mastodon",
    displayName: "Mastodon / Fediverse Status Bridge",
    supportedChannelCount: 1,
    defaultBaseUrl: "https://mastodon.social/api/v1/statuses",
    defaultChannels: ["Mastodon Fediverse"],
    authNote: "Instance OAuth Bearer token encrypted in Vault.",
    requiresAppReview: false,
  },
  {
    providerType: "wordpress",
    displayName: "WordPress / Ghost / Medium SEO Draft Bridge",
    supportedChannelCount: 3,
    defaultBaseUrl: "https://cms.example.com/wp-json/wp/v2/posts",
    defaultChannels: ["WordPress Draft", "Ghost Post", "Dev.to / Medium"],
    authNote: "Publishes transcript-to-SEO articles with canonical /lp/:slug CTA.",
    requiresAppReview: false,
  },
  {
    providerType: "beehiiv",
    displayName: "Beehiiv / Substack Newsletter Draft Bridge",
    supportedChannelCount: 2,
    defaultBaseUrl: "https://api.beehiiv.com/v2/publications",
    defaultChannels: ["Beehiiv Issue Draft", "Newsletter Broadcast"],
    authNote: "Turns top-performing clips into owned newsletter issues.",
    requiresAppReview: false,
  },
];

export const PLATFORM_2026_ADVISORIES: ProviderQuotaAdvisory[] = [
  {
    platform: "YouTube Shorts",
    severity: "warning",
    advisory: "YouTube Data API enforces a 100 uploads/day separate upload quota; >60s clips require royalty-free audio to avoid global Content ID blocks.",
  },
  {
    platform: "X",
    severity: "warning",
    advisory: "X API carries ~$0.20 per URL-post API fee & reach penalty on external links; publish native video first and place /go links in reply #1.",
  },
  {
    platform: "Instagram Reels",
    severity: "warning",
    advisory: "Instagram Content Publishing enforces 50–100 API container creations per 24h; Trial Reels require visually & audio-distinct openings.",
  },
  {
    platform: "TikTok",
    severity: "info",
    advisory: "TikTok Creator Rewards payouts require strictly >60s (65–90s) original vertical footage with zero rival platform watermarks.",
  },
  {
    platform: "Bluesky",
    severity: "info",
    advisory: "Bluesky ATProto requires zero app review; keep native video <=60s with descriptive alt-text.",
  },
];

export function getProviderCatalogItem(type: DistributionProviderType): ProviderCatalogItem {
  return PROVIDER_CATALOG.find((p) => p.providerType === type) || PROVIDER_CATALOG[0];
}

export function pickRelevantAdvisories(channels: string[]): ProviderQuotaAdvisory[] {
  const joined = channels.join(" ").toLowerCase();
  const matched = PLATFORM_2026_ADVISORIES.filter((adv) => {
    const key = adv.platform.toLowerCase().split(" ")[0];
    return joined.includes(key) || (key === "x" && /\bx\b|twitter/.test(joined));
  });
  return matched.length > 0 ? matched : PLATFORM_2026_ADVISORIES.slice(0, 3);
}
