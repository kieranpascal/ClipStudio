import type { ContentNiche, SocialPlatform, SupportedLocale } from "./common";
import type { MidClipCtaPlacement } from "./studioAcademyPitch";

export type LayoutTemplate =
  | "split-stack"
  | "fullscreen-pip"
  | "blurred-backdrop"
  | "reaction-focus"
  | "dual-cam"
  | "hud-zoom";

export type CaptionStylePreset =
  | "kinetic-highlight"
  | "bold-clean"
  | "minimal-lower"
  | "broadcast-lower"
  | "arcade-pop"
  | "comic-impact";

export type CaptionFontFamily = "jakarta" | "oswald" | "playfair" | "mono";

export type HookBannerPosition = "top" | "upper-third" | "center" | "lower";

export type MusicBedId =
  | "none"
  | "cinematic-pulse"
  | "lofi-focus"
  | "phonk-drift"
  | "tech-minimal"
  | "suspense-riser";

export type SfxKind = "riser" | "bass-drop" | "whoosh" | "camera-click" | "glitch-cut";

export type VoiceProfileId = "Puck" | "Charon" | "Kore" | "Fenrir" | "Zephyr";

export type LoudnessPresetId = "youtube_tiktok" | "shorts_punch" | "podcast_longform";

export type CarouselPreset = "tweet" | "imessage" | "notebook" | "data_card" | "checklist";

export type FacelessStyleId = "authority-tech" | "reddit-debate" | "mystery-doc" | "split-loop";

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StudioLayout {
  template: LayoutTemplate;
  aspectRatio?: "9:16" | "16:9";
  facecamHeightPercent: number;
  sourceFacecamRect: CropRect;
  sourceGameplayRect: CropRect;
  captionStyle: CaptionStylePreset;
  captionFont?: CaptionFontFamily;
  captionHighlightColor?: string;
  captionAutoEmoji?: boolean;
  showHookBanner: boolean;
  hookBannerText: string;
  hookBannerPosition?: HookBannerPosition;
  hookStartSec: number;
  hookDurationSec: number;
  prependPeakHook: boolean;
  watermarkHandle?: string;
  watermarkOpacity: number;
  endCardCta?: string;
  musicBedId?: MusicBedId;
  musicBedGainDb?: number;
  isolateVocalsDmca?: boolean;
  removeSilence?: boolean;
  silenceThresholdDb?: number;
  targetLufs: number;
  truePeakDb: number;
  hasBakedSourceCaptions?: boolean;
  autoShiftCollisionMargin?: boolean;
  disclosureOverlayEnabled?: boolean;
  disclosureOverlayText?: string;
  midClipCta?: MidClipCtaPlacement;
}

export interface CaptionSegment {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  emphasisWord?: string;
}

export interface SfxCue {
  id: string;
  timeSec: number;
  kind: SfxKind;
  gainDb: number;
}

export interface BrollCue {
  id: string;
  timeSec: number;
  durationSec: number;
  effect: "zoom-punch" | "slow-mo" | "freeze-flash" | "meme-cutaway" | "hud-callout";
  label: string;
  promptNote: string;
  assetUrl?: string;
  license?: string;
  sourceName?: string;
}

export interface ReviewNote {
  id: string;
  timeSec: number;
  author: string;
  text: string;
  resolved: boolean;
  createdAt: string;
}

export interface SlangCorrection {
  wrong: string;
  right: string;
}

export interface LocalizedTrack {
  locale: SupportedLocale;
  languageName: string;
  tiktokCaption: string;
  reelsCaption: string;
  shortsTitle: string;
  captions: CaptionSegment[];
  provider?: string;
  updatedAt?: string;
}

export interface HookVariant {
  id: string;
  label: string;
  bannerText: string;
  hookStartSec?: number;
  angle: string;
  predictedHoldLift: string;
}

export interface TrialReelHookVariant {
  id: string;
  label: string;
  visualCue: string;
  openingFraming: string;
  brollDirection: string;
  spokenHookFirst3s: string;
  audioCue: string;
  bannerText: string;
  distinctnessScore: number;
  predictedHoldLift: string;
}

export interface ClipHealthScore {
  overallScore: number;
  overall: number;
  grade: "A+" | "A" | "B+" | "B" | "C";
  hookPillar: number;
  pacingPillar: number;
  monetizationPillar: number;
  engagementParity: number;
  audioVideoSync: number;
  metadataCompleteness: number;
  summary: string;
  recommendedAction: string;
  scoredAt: string;
}

export interface HookRetentionPoint {
  sec: number;
  retentionPct: number;
  note?: string;
}

export interface HookGradeResult {
  overallScore: number;
  score: number;
  curiosityScore: number;
  storyArcScore: number;
  pacingScore: number;
  captionScore: number;
  verdict: string;
  fixSummary: string;
  suggestedHookStartSec: number;
  suggestedHookBanner: string;
  retentionCurve: HookRetentionPoint[];
  gradedAt: string;
}

export interface ComplianceCheckItem {
  id: string;
  label: string;
  status: "pass" | "warn" | "fail";
  detail: string;
}

export interface ComplianceCheckResult {
  passed: boolean;
  score: number;
  targetPlatform: SocialPlatform | string;
  durationTargetMode: "shorts_rapid_25_58" | "tiktok_rewards_65_90";
  durationStatus: "optimal" | "warning" | "mismatch";
  durationWarning: string | null;
  ytOver60sContentIdRisk: boolean;
  visualOriginalityScore: number;
  disclosurePresent: boolean;
  disclosureRecommendedText: string;
  checks: ComplianceCheckItem[];
  checkedAt: string;
}

export interface CarouselSlide {
  id: string;
  index: number;
  eyebrow?: string;
  headline: string;
  body: string;
  footerNote?: string;
  accentColor?: string;
  isCtaSlide?: boolean;
}

export interface CarouselExportResult {
  clipId: string;
  zipAssetId: string;
  zipFilePath: string;
  slideshowAssetId: string | null;
  slideshowFilePath: string | null;
  slideCount: number;
  width: number;
  height: number;
}

export interface RenderProbeInfo {
  ffmpegAvailable: boolean;
  ffprobeAvailable: boolean;
  compiledEncoders: string[];
  verifiedEncoder: string;
  isHardwareAccelerated: boolean;
  hasWhisperFilter: boolean;
  hasLibass: boolean;
  probeNotes: string[];
}

export interface SubtitleCollisionReport {
  hasCollisionRisk: boolean;
  detectedSourceCaptionZone: "none" | "bottom_third" | "lower_center";
  recommendedMarginV: number;
  autoShifted: boolean;
  warningMessage: string | null;
}

export interface PostRenderVerification {
  fileExists: boolean;
  fileSizeBytes: number;
  width: number;
  height: number;
  aspectRatio: string;
  matchesRequestedDimensions: boolean;
  hasVideo: boolean;
  hasAudio: boolean;
  videoDurationSec: number;
  audioDurationSec: number;
  avSyncDriftMs: number;
  measuredLufs: number | null;
  truePeakDbtp: number | null;
  encoderUsed: string;
  verifiedAt: string;
}

export interface VoiceoverMasterResult {
  assetId: string;
  filePath: string;
  audioUrl: string;
  presetId: LoudnessPresetId;
  targetLufs: number;
  measuredLufs: number;
  truePeakDbtp: number;
  durationSec: number;
  compliancePassed: boolean;
  voiceName: VoiceProfileId;
  script: string;
}

export interface VodMoment {
  id: string;
  title: string;
  startSec: number;
  endSec: number;
  peakEnergy: number;
  hookBanner: string;
  transcriptExcerpt: string;
  contextArcPadded?: boolean;
}

export interface VodMontagePlan {
  id: string;
  clipIds: string[];
  totalDurationSec: number;
  ffmpegCommandPreview: string;
  renderJobId?: string;
}

export interface LongFormShotItem {
  id: string;
  chapterIndex: number;
  timeRange: string;
  visualType: "a_roll" | "b_roll" | "screen_demo" | "data_graphic" | "sponsor_read";
  shotDescription: string;
  brollCue: string;
  voiceoverCue: string;
}

export interface LongFormSponsorSlot {
  placementTime: string;
  durationSec: number;
  integrationAngle: string;
  disclosureRequired: string;
}

export interface LongFormVoiceoverPlan {
  voiceProfile: VoiceProfileId;
  targetLufs: number;
  estimatedWordCount: number;
  pacingWpm: number;
  chaptersVoiceCueCount: number;
}

export interface BrandPresetRecord {
  id: string;
  name: string;
  template: LayoutTemplate;
  captionStyle: CaptionStylePreset;
  captionFont: CaptionFontFamily;
  hookBannerPosition: HookBannerPosition;
  watermarkHandle: string;
  watermarkOpacity: number;
  endCardCta: string;
  targetLufs: number;
}

export interface StudioCapabilitiesResponse {
  renderProbe: RenderProbeInfo;
  engines: Array<{ id: string; label: string; supportsHardwareAccel: boolean }>;
  loudnessPresets: Array<{ id: LoudnessPresetId; label: string; targetLufs: number; truePeakDbtp: number }>;
  locales: Array<{ code: SupportedLocale; label: string }>;
  slangDictionary: SlangCorrection[];
  brandPresets: BrandPresetRecord[];
}

export interface AssetAlignmentSegment {
  id: string;
  label: string;
  startSec: number;
  endSec: number;
  metricLabel: string;
  score: number;
  ma30Baseline: number;
  deltaFromMa: number;
  belowMa: boolean;
  alreadyAligned: boolean;
  recommendedAsset: {
    id: string;
    title: string;
    assetRole: string;
    license: string | null;
  } | null;
}

export interface WhisperTranscribeResponse {
  mode: "ffmpeg_whisper" | "fallback";
  whisperModelConfigured: boolean;
  whisperModelPath: string | null;
  text: string;
  segments: CaptionSegment[];
  note: string;
}

export interface ClipCreateInput {
  title: string;
  contentFormat?: "short_video" | "carousel_4x5" | "long_form";
  sourcePlatform?: string;
  sourceUrl?: string;
  niche?: ContentNiche | string;
  gameCategory?: string;
  durationSec?: number;
  transcript?: string;
}
