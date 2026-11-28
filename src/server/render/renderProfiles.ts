import type { RenderProfileId, RenderProfileSpec } from "../../shared/types";

export const RENDER_PROFILES: RenderProfileSpec[] = [
  {
    id: "shorts_rapid_9x16",
    label: "9:16 Rapid Shorts (1080×1920)",
    aspectRatio: "9:16",
    width: 1080,
    height: 1920,
    fps: 30,
    recommendedDurationNote: "25–58s rapid retention",
    isProxy: false,
  },
  {
    id: "tiktok_rewards_9x16",
    label: "9:16 TikTok Rewards 65–90s (1080×1920)",
    aspectRatio: "9:16",
    width: 1080,
    height: 1920,
    fps: 30,
    recommendedDurationNote: ">60s Creator Rewards eligible",
    isProxy: false,
  },
  {
    id: "longform_16x9",
    label: "16:9 Long-Form 1080p (1920×1080)",
    aspectRatio: "16:9",
    width: 1920,
    height: 1080,
    fps: 30,
    recommendedDurationNote: "YouTube 10m+ landscape",
    isProxy: false,
  },
  {
    id: "fast_draft_proxy",
    label: "Fast Draft Proxy (540×960 · 24fps)",
    aspectRatio: "9:16",
    width: 540,
    height: 960,
    fps: 24,
    recommendedDurationNote: "Quick QA preview encode",
    isProxy: true,
  },
];

export function getRenderProfile(
  profileId?: string | null,
  fallbackAspectRatio?: "9:16" | "16:9"
): RenderProfileSpec {
  if (profileId) {
    const found = RENDER_PROFILES.find((p) => p.id === (profileId as RenderProfileId));
    if (found) return found;
  }
  if (fallbackAspectRatio === "16:9") {
    return RENDER_PROFILES[2];
  }
  return RENDER_PROFILES[0];
}
