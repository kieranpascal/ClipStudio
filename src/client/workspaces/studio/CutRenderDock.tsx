import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Cpu, Download, Film, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import type {
  ClipRecord,
  PlatformUniquenessProfile,
  PostRenderVerification,
  RenderProfileId,
} from "../../../shared/types";
import {
  useClipAssetsQuery,
  useRenderJobQuery,
  useRenderVideoMutation,
  useStudioCapabilitiesQuery,
} from "../../api/studio";
import { useRenderProfilesQuery } from "../../api/studioPhase9a";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";

export function CutRenderDock({ clip }: { clip: ClipRecord }) {
  const [renderProfileId, setRenderProfileId] = useState<RenderProfileId>("shorts_rapid_9x16");
  const [uniquenessProfile, setUniquenessProfile] = useState<"" | PlatformUniquenessProfile>("");
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const { draft, setPlayheadSec } = useStudioStore();
  const { pushToast } = useUiStore();

  const qc = useQueryClient();
  const capsQuery = useStudioCapabilitiesQuery();
  const profilesQuery = useRenderProfilesQuery();
  const assetsQuery = useClipAssetsQuery(clip.id);
  const renderMutation = useRenderVideoMutation();
  const jobQuery = useRenderJobQuery(activeJobId);

  const jobStatus = jobQuery.data?.job?.status;
  useEffect(() => {
    if (jobStatus === "completed") {
      void qc.invalidateQueries({ queryKey: ["clip-assets", clip.id] });
      void qc.invalidateQueries({ queryKey: ["clips"] });
      void qc.invalidateQueries({ queryKey: ["system", "diagnostics"] });
    }
  }, [clip.id, jobStatus, qc]);

  const probe = capsQuery.data?.renderProbe;
  const profiles = profilesQuery.data?.profiles || [];
  const activeProfile = profiles.find((p) => p.id === renderProfileId);
  const aspectRatio: "9:16" | "16:9" =
    activeProfile?.aspectRatio || (renderProfileId === "longform_16x9" ? "16:9" : "9:16");
  const captions = draft?.captions || [];
  const brollCues = draft?.brollCues || [];
  const job = jobQuery.data?.job;
  const renderedAssets = (assetsQuery.data?.assets || []).filter(
    (a) => a.assetRole === "rendered_mp4"
  );
  const latestMp4 = renderedAssets[0];
  const verification =
    (job?.result?.verification as PostRenderVerification | undefined) ||
    (latestMp4?.metadata as unknown as PostRenderVerification | undefined);

  async function handleLaunchRender() {
    const res = await renderMutation.mutateAsync({
      clipId: clip.id,
      aspectRatio,
      renderProfileId,
      ...(uniquenessProfile ? { platformUniquenessProfile: uniquenessProfile } : {}),
      durationSec: Math.min(180, Math.max(5, Number(clip.durationSec || 12))),
      autoShiftCollisionMargin: draft?.layout.autoShiftCollisionMargin !== false,
      includeDisclosureOverlay: Boolean(draft?.layout.disclosureOverlayEnabled),
    });
    setActiveJobId(res.job.id);
    pushToast({
      title: `FFmpeg Render Queued (${activeProfile?.label || aspectRatio})`,
      detail: `Job ${res.job.id} · Encoder: ${probe?.verifiedEncoder || "libx264"}`,
      tone: "emerald",
    });
  }

  return (
    <div className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-3">
      {/* Timeline Strip */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
          <span>NON-DESTRUCTIVE TIMELINE ({captions.length} CAPTIONS · {brollCues.length} B-ROLL CUES)</span>
          <span className="tabular-nums">{clip.durationSec}s</span>
        </div>
        <div className="h-9 rounded-xs bg-[#0E1117] border border-[#252C3B] relative overflow-hidden flex items-center px-2 gap-1.5">
          {captions.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setPlayheadSec(c.startSec)}
              className="h-5 px-2 rounded-[2px] bg-[#E1392B]/25 border border-[#E1392B]/50 text-[10px] font-mono text-white truncate max-w-[160px]"
              title={`${c.startSec}s–${c.endSec}s: ${c.text}`}
            >
              {c.startSec.toFixed(1)}s · {c.text}
            </button>
          ))}
          {brollCues.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setPlayheadSec(b.timeSec)}
              className="h-5 px-2 rounded-[2px] bg-[#10B981]/20 border border-[#10B981]/50 text-[10px] font-mono text-[#10B981] truncate max-w-[140px]"
            >
              B-Roll {b.timeSec}s
            </button>
          ))}
        </div>
      </div>

      {/* Native FFmpeg Render Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0] dark:border-[#252C3B]">
        <div className="space-y-0.5 text-xs">
          <div className="flex items-center gap-2 font-mono text-[11px]">
            <Cpu className="w-3.5 h-3.5 text-[#10B981]" />
            <span className="font-semibold">
              Local Encoder: {probe?.verifiedEncoder || "probing..."}
            </span>
            <span className="text-slate-500">
              {probe?.isHardwareAccelerated ? "(Hardware GPU)" : "(CPU x264 verified)"}
            </span>
          </div>
          {job && (
            <div className="font-mono text-[11px] text-slate-500">
              Job {job.id}: <span className="font-semibold uppercase text-[#E1392B]">{job.status}</span>
              {job.errorMessage ? ` — ${job.errorMessage}` : ""}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Render profile"
            value={renderProfileId}
            onChange={(e) => setRenderProfileId(e.target.value as RenderProfileId)}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs font-mono"
          >
            {profiles.length > 0 ? (
              profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} · {p.recommendedDurationNote}
                </option>
              ))
            ) : (
              <>
                <option value="shorts_rapid_9x16">9:16 Rapid Shorts (1080×1920)</option>
                <option value="tiktok_rewards_9x16">9:16 TikTok Rewards 65–90s</option>
                <option value="longform_16x9">16:9 Long-Form 1080p</option>
                <option value="fast_draft_proxy">Fast Draft Proxy (540×960)</option>
              </>
            )}
          </select>

          <select
            aria-label="Platform uniqueness mutator"
            value={uniquenessProfile}
            onChange={(e) =>
              setUniquenessProfile(e.target.value as "" | PlatformUniquenessProfile)
            }
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs font-mono"
          >
            <option value="">Hash: Standard</option>
            <option value="tiktok_native">Hash: TikTok Native</option>
            <option value="reels_native">Hash: Reels Native</option>
            <option value="shorts_native">Hash: Shorts Native</option>
            <option value="fb_native">Hash: FB Native</option>
          </select>

          <button
            type="button"
            disabled={renderMutation.isPending || job?.status === "running"}
            onClick={handleLaunchRender}
            className="h-9 px-4 rounded-xs bg-[#E1392B] hover:bg-[#c83024] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            {renderMutation.isPending || job?.status === "running" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Film className="w-3.5 h-3.5" />
            )}
            <span>Render Full MP4 (Local FFmpeg)</span>
          </button>
        </div>
      </div>

      {/* Post-Render FFprobe Verification Badge */}
      {verification && (
        <div className="p-2.5 rounded-xs border border-[#10B981]/40 bg-[#10B981]/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <div className="flex items-center gap-2 text-[#10B981]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              ffprobe Verified: {verification.width}x{verification.height} ({verification.aspectRatio}) ·{" "}
              {verification.hasAudio ? "Audio Muxed" : "No Audio"} ·{" "}
              {verification.videoDurationSec}s · Drift {verification.avSyncDriftMs}ms ·{" "}
              {verification.measuredLufs != null ? `${verification.measuredLufs} LUFS` : verification.encoderUsed}
            </span>
          </div>
          {latestMp4?.sourceUrl && (
            <a
              href={latestMp4.sourceUrl}
              download={`${clip.id}.mp4`}
              className="px-2.5 py-1 rounded-xs bg-[#10B981] text-white font-semibold inline-flex items-center gap-1"
            >
              <Download className="w-3 h-3" />
              <span>Download MP4</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}
