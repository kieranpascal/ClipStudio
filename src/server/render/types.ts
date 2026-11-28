import type {
  CaptionSegment,
  PlatformUniquenessProfile,
  PostRenderVerification,
  RenderProbeInfo,
  StudioLayout,
  SubtitleCollisionReport,
} from "../../shared/types";

export interface VideoRenderRequest {
  clipId: string;
  title: string;
  aspectRatio: "9:16" | "16:9";
  width: number;
  height: number;
  durationSec: number;
  fps: number;
  isProxy?: boolean;
  platformUniquenessProfile?: PlatformUniquenessProfile;
  layout: Partial<StudioLayout>;
  captions: CaptionSegment[];
  sourceVideoPath?: string | null;
  voiceoverWavPath?: string | null;
  duckOriginalDb?: number;
  autoShiftCollisionMargin?: boolean;
  includeDisclosureOverlay?: boolean;
  disclosureText?: string;
}

export interface VideoRenderOutput {
  engineId: string;
  assetId: string;
  filePath: string;
  outputFileName: string;
  encoderUsed: string;
  collisionReport: SubtitleCollisionReport;
  verification: PostRenderVerification;
}

/**
 * Decoupled RenderEngine interface.
 * Primary implementation: FFmpegRenderEngine ("ffmpeg-local").
 * V2.1 plugin slot: RemotionRenderEngine can register here without changing callers.
 */
export interface RenderEngine {
  readonly id: string;
  readonly label: string;
  readonly supportsHardwareAccel: boolean;
  probe(): Promise<RenderProbeInfo>;
  renderVideo(request: VideoRenderRequest): Promise<VideoRenderOutput>;
}

const renderEngines = new Map<string, RenderEngine>();
let defaultEngineId = "ffmpeg-local";

export function registerRenderEngine(engine: RenderEngine, makeDefault = false): void {
  renderEngines.set(engine.id, engine);
  if (makeDefault || renderEngines.size === 1) {
    defaultEngineId = engine.id;
  }
}

export function getRenderEngine(engineId?: string | null): RenderEngine {
  const targetId = engineId && renderEngines.has(engineId) ? engineId : defaultEngineId;
  const engine = renderEngines.get(targetId);
  if (!engine) {
    throw new Error(`No render engine registered for "${targetId}".`);
  }
  return engine;
}

export function listRenderEngines(): Array<{
  id: string;
  label: string;
  supportsHardwareAccel: boolean;
}> {
  return Array.from(renderEngines.values()).map((e) => ({
    id: e.id,
    label: e.label,
    supportsHardwareAccel: e.supportsHardwareAccel,
  }));
}
