import type { PlatformUniquenessProfile } from "../../shared/types";

export interface UniquenessMutationPlan {
  profile: PlatformUniquenessProfile;
  videoFilterChain: string;
  extraOutputArgs: string[];
  summary: string;
}

interface ProfilePreset {
  scaleFactor: number;
  xShiftRatio: number;
  yShiftRatio: number;
  contrast: number;
  saturation: number;
  fpsDelta: number;
  description: string;
}

export const PLATFORM_UNIQUENESS_PROFILES: Record<PlatformUniquenessProfile, ProfilePreset> = {
  tiktok_native: {
    scaleFactor: 1.03,
    xShiftRatio: 0.35,
    yShiftRatio: 0.45,
    contrast: 1.03,
    saturation: 1.04,
    fpsDelta: 0.1,
    description: "Micro-crop 103% + crisp TikTok punch contrast + stripped container metadata",
  },
  reels_native: {
    scaleFactor: 1.025,
    xShiftRatio: 0.62,
    yShiftRatio: 0.4,
    contrast: 1.02,
    saturation: 1.03,
    fpsDelta: -0.05,
    description: "Asymmetric 102.5% crop + Reels-native color variance + stripped metadata",
  },
  shorts_native: {
    scaleFactor: 1.02,
    xShiftRatio: 0.5,
    yShiftRatio: 0.3,
    contrast: 1.015,
    saturation: 1.02,
    fpsDelta: 0,
    description: "Vertical 102% headroom shift + clean YouTube Shorts perceptual hash variance",
  },
  fb_native: {
    scaleFactor: 1.035,
    xShiftRatio: 0.42,
    yShiftRatio: 0.55,
    contrast: 1.025,
    saturation: 1.05,
    fpsDelta: 0.05,
    description: "103.5% warm punch crop + stripped EXIF/container signature for FB Reels",
  },
};

export function buildUniquenessMutation(
  profile: PlatformUniquenessProfile,
  width: number,
  height: number,
  fps: number
): UniquenessMutationPlan {
  const preset = PLATFORM_UNIQUENESS_PROFILES[profile];
  const scaledW = Math.max(width + 4, Math.round((width * preset.scaleFactor) / 2) * 2);
  const scaledH = Math.max(height + 4, Math.round((height * preset.scaleFactor) / 2) * 2);
  const maxDx = Math.max(0, scaledW - width);
  const maxDy = Math.max(0, scaledH - height);
  const dx = Math.round(maxDx * preset.xShiftRatio);
  const dy = Math.round(maxDy * preset.yShiftRatio);
  const targetFps = Math.max(24, Number((fps + preset.fpsDelta).toFixed(2)));

  const videoFilterChain =
    `scale=${scaledW}:${scaledH}:force_original_aspect_ratio=increase,` +
    `crop=${width}:${height}:${dx}:${dy},setsar=1,` +
    `eq=contrast=${preset.contrast}:saturation=${preset.saturation},fps=${targetFps}`;

  return {
    profile,
    videoFilterChain,
    extraOutputArgs: ["-map_metadata", "-1", "-fflags", "+bitexact"],
    summary: `${profile}: ${preset.description} (${width}x${height} @ ${targetFps}fps)`,
  };
}
