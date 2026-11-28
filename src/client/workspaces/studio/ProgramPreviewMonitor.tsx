import {
  Eye,
  EyeOff,
  Film,
  Pause,
  Play,
  Redo2,
  Save,
  ShieldAlert,
  Undo2,
  Volume2,
} from "lucide-react";
import { useState } from "react";
import type { ClipRecord } from "../../../shared/types";
import { useClipAssetsQuery } from "../../api/studio";
import { useStudioStore } from "../../stores/studioStore";

export function ProgramPreviewMonitor({
  clip,
  saving,
  onSave,
}: {
  clip: ClipRecord;
  saving: boolean;
  onSave: () => void;
}) {
  const {
    draft,
    past,
    future,
    playheadSec,
    isPlaying,
    showSafeZones,
    setShowSafeZones,
    setPlayheadSec,
    setIsPlaying,
    undo,
    redo,
  } = useStudioStore();
  const [monitorMode, setMonitorMode] = useState<"stage" | "rendered">("stage");
  const assetsQuery = useClipAssetsQuery(clip.id);
  const assets = assetsQuery.data?.assets || [];
  const latestMp4 = assets.find((a) => a.assetRole === "rendered_mp4") || null;
  const latestWav = assets.find((a) => a.assetRole === "voiceover_wav") || null;

  const layout = draft?.layout || {};
  const captions = draft?.captions || [];
  const activeCaption =
    captions.find((c) => playheadSec >= c.startSec && playheadSec <= c.endSec) ||
    captions[0];
  const hasCollisionRisk =
    Boolean(layout.hasBakedSourceCaptions) ||
    clip.sourcePlatform.toLowerCase().includes("tiktok") ||
    clip.sourcePlatform.toLowerCase().includes("reels");

  return (
    <div className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="px-1.5 py-0.5 rounded-[2px] bg-[#E1392B]/15 text-[#E1392B] font-semibold">
            {layout.aspectRatio || "9:16"} PROGRAM
          </span>
          <span className="text-slate-500 uppercase">{layout.template || "split-stack"}</span>
          <span className="text-slate-400">·</span>
          <span className="tabular-nums font-semibold">
            {playheadSec.toFixed(1)}s / {clip.durationSec}s
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowSafeZones(!showSafeZones)}
            className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-mono inline-flex items-center gap-1"
            title="Toggle Safe-Zone HUD"
          >
            {showSafeZones ? <Eye className="w-3 h-3 text-[#10B981]" /> : <EyeOff className="w-3 h-3" />}
            <span>Safe Zones</span>
          </button>
          <button
            type="button"
            disabled={past.length === 0}
            onClick={undo}
            title={`Undo (${past.length}/25)`}
            className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] disabled:opacity-40 text-[11px] inline-flex items-center gap-1"
          >
            <Undo2 className="w-3 h-3" />
            <span className="font-mono">{past.length}</span>
          </button>
          <button
            type="button"
            disabled={future.length === 0}
            onClick={redo}
            title={`Redo (${future.length})`}
            className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] disabled:opacity-40 text-[11px] inline-flex items-center gap-1"
          >
            <Redo2 className="w-3 h-3" />
            <span className="font-mono">{future.length}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onSave}
            className="h-7 px-2.5 rounded-xs bg-[#10B981] hover:bg-[#0ea572] text-white text-[11px] font-semibold inline-flex items-center gap-1"
          >
            <Save className="w-3 h-3" />
            <span>{saving ? "Saving..." : "Save Cut"}</span>
          </button>
        </div>
      </div>

      {/* 9:16 Broadcast Monitor Stage or Local Range-Streamed MP4 */}
      {latestMp4 && (
        <div className="flex items-center justify-center gap-1 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => setMonitorMode("stage")}
            className={`h-6 px-2.5 rounded-xs border ${
              monitorMode === "stage"
                ? "border-[#E1392B] bg-[#E1392B]/15 text-[#E1392B] font-semibold"
                : "border-[#CDD5E0] dark:border-[#252C3B] text-slate-500"
            }`}
          >
            Canvas Stage
          </button>
          <button
            type="button"
            onClick={() => setMonitorMode("rendered")}
            className={`h-6 px-2.5 rounded-xs border inline-flex items-center gap-1 ${
              monitorMode === "rendered"
                ? "border-[#10B981] bg-[#10B981]/15 text-emerald-700 dark:text-[#10B981] font-semibold"
                : "border-[#CDD5E0] dark:border-[#252C3B] text-slate-500"
            }`}
          >
            <Film className="w-3 h-3" />
            <span>Stream Rendered MP4</span>
          </button>
        </div>
      )}

      {monitorMode === "rendered" && latestMp4 ? (
        <div className="mx-auto w-[270px] h-[480px] rounded-xs border border-[#252C3B] bg-[#080A0F] overflow-hidden flex items-center justify-center">
          <video
            key={latestMp4.id}
            controls
            playsInline
            preload="metadata"
            src={`/api/studio/media/${encodeURIComponent(latestMp4.id)}/stream`}
            className="w-full h-full object-contain"
          />
        </div>
      ) : (
        <div className="mx-auto w-[270px] h-[480px] rounded-xs border border-[#252C3B] bg-[#080A0F] relative overflow-hidden flex flex-col justify-between select-none">
        {/* Top Layout Zone */}
        <div
          className="relative bg-gradient-to-br from-[#1B2230] to-[#0E1117] border-b border-[#252C3B]/80 flex items-center justify-center"
          style={{
            height:
              layout.template === "fullscreen-pip"
                ? "100%"
                : layout.template === "reaction-focus"
                  ? "54%"
                  : "38%",
          }}
        >
          <div className="text-center px-4">
            <div className="font-mono text-[10px] text-slate-400 uppercase">
              {layout.template === "dual-cam"
                ? "Dual-Cam Co-Stream"
                : layout.template === "blurred-backdrop"
                  ? "16:9 Intact + Blur Fill"
                  : "Camera / Creator Frame"}
            </div>
            <div className="text-xs font-semibold text-white/90 mt-1 line-clamp-2">
              {clip.streamerName || clip.title}
            </div>
          </div>

          {layout.watermarkHandle && (
            <div className="absolute top-3 right-3 font-mono text-[10px] text-white/70">
              {layout.watermarkHandle}
            </div>
          )}

          {layout.disclosureOverlayEnabled && (
            <div className="absolute top-3 left-3 px-1.5 py-0.5 rounded-[2px] bg-[#0B0E14]/90 border border-[#10B981]/50 font-mono text-[9px] font-bold text-[#10B981]">
              {layout.disclosureOverlayText || "#ad · Affiliate"}
            </div>
          )}

          {layout.showHookBanner !== false && layout.hookBannerText && (
            <div className="absolute inset-x-4 top-10 px-2.5 py-1.5 rounded-[2px] bg-[#E1392B] text-white text-center font-display text-xs font-bold tracking-tight shadow-md">
              {layout.hookBannerText}
            </div>
          )}
        </div>

        {/* Bottom Gameplay/Demo Zone */}
        {layout.template !== "fullscreen-pip" && (
          <div className="flex-1 bg-[#0B0E14] relative flex items-center justify-center p-4">
            <div className="text-center space-y-1">
              <div className="font-mono text-[10px] text-slate-500 uppercase">
                Primary Visual Deck · {clip.niche || "creator"}
              </div>
              <div className="text-[11px] text-slate-300 line-clamp-3">
                {clip.transcript?.slice(0, 110) || clip.title}
              </div>
            </div>
          </div>
        )}

        {/* Active Caption Overlay */}
        {activeCaption && (
          <div
            className="absolute inset-x-4 px-2.5 py-1.5 rounded-[2px] bg-[#0B0E14]/90 border border-white/15 text-center text-xs font-bold text-white transition-all"
            style={{
              bottom:
                hasCollisionRisk && layout.autoShiftCollisionMargin !== false
                  ? "132px"
                  : "74px",
            }}
          >
            {activeCaption.text}
          </div>
        )}

        {/* Safe Zone + Collision Guide Overlays */}
        {showSafeZones && (
          <>
            <div className="absolute inset-x-0 top-0 h-14 border-b border-dashed border-sky-400/50 pointer-events-none" />
            <div className="absolute inset-y-16 right-0 w-12 border-l border-dashed border-amber-400/40 pointer-events-none flex items-center justify-center">
              <span className="-rotate-90 font-mono text-[8px] text-amber-300/80 whitespace-nowrap">
                HUD RAIL
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 h-20 border-t border-dashed border-[#E1392B]/60 bg-[#E1392B]/10 pointer-events-none flex items-end justify-center pb-1.5">
              <span className="font-mono text-[9px] text-[#E1392B] inline-flex items-center gap-1">
                {hasCollisionRisk && <ShieldAlert className="w-3 h-3" />}
                {hasCollisionRisk ? "BAKED CAPTION ZONE (SHIFTED)" : "PLATFORM CAPTION SAFE ZONE"}
              </span>
            </div>
          </>
        )}
      </div>
      )}

      {latestWav && (
        <div className="p-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Volume2 className="w-3 h-3 text-[#10B981]" />
              <span>MASTERED VOICEOVER ({latestWav.title})</span>
            </span>
          </div>
          <audio
            key={latestWav.id}
            controls
            preload="metadata"
            src={`/api/studio/media/${encodeURIComponent(latestWav.id)}/stream`}
            className="w-full h-8"
          />
        </div>
      )}

      {/* Shuttle Transport */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => setIsPlaying(!isPlaying)}
          className="h-8 w-8 rounded-xs bg-[#E1392B] text-white inline-flex items-center justify-center shrink-0"
          aria-label="Play or pause preview"
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
        <input
          type="range"
          min={0}
          max={Math.max(10, clip.durationSec)}
          step={0.1}
          value={playheadSec}
          onChange={(e) => setPlayheadSec(Number(e.target.value))}
          className="flex-1 accent-[#E1392B]"
        />
        <span className="font-mono text-[11px] tabular-nums text-slate-500">
          {playheadSec.toFixed(1)}s
        </span>
      </div>
      {layout.midClipCta?.linkedSlugOrKeyword && (
        <div className="px-2 py-1 rounded-xs border border-[#10B981]/35 bg-[#10B981]/10 font-mono text-[10px] text-[#10B981] flex items-center justify-between gap-2">
          <span>MID-CLIP CTA @ {layout.midClipCta.timestampSec}s ({layout.midClipCta.timestampPct}%)</span>
          <span className="font-bold">{layout.midClipCta.linkedSlugOrKeyword}</span>
        </div>
      )}
    </div>
  );
}
