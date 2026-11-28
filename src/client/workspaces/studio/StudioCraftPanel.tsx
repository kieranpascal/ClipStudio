import { Film, Loader2, Scissors, Sparkles, Target, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import type {
  AutoJumpCutResponse,
  ClipRecord,
  EnhanceScrollStopResponse,
  FilmstripFrameItem,
  MidClipCtaPlacement,
  MidClipCtaStyle,
} from "../../../shared/types";
import {
  useAutoJumpCutMutation,
  useEnhanceScrollStopMutation,
  useExtractFilmstripMutation,
  useUpdateMidClipCtaMutation,
} from "../../api/studioAcademyPitch";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";

export function StudioCraftPanel({ clip }: { clip: ClipRecord }) {
  const { pushToast } = useUiStore();
  const { applyDraftChange } = useStudioStore();
  const jumpMut = useAutoJumpCutMutation();
  const stripMut = useExtractFilmstripMutation();
  const enhanceMut = useEnhanceScrollStopMutation();
  const ctaMut = useUpdateMidClipCtaMutation();

  const [minSilenceSec, setMinSilenceSec] = useState(0.4);
  const [breathPadSec, setBreathPadSec] = useState(0.18);
  const [punchZoom, setPunchZoom] = useState(true);
  const [jumpOut, setJumpOut] = useState<AutoJumpCutResponse | null>(null);
  const [frames, setFrames] = useState<FilmstripFrameItem[]>([]);
  const [enhanceOut, setEnhanceOut] = useState<EnhanceScrollStopResponse | null>(null);

  const existingCta = (clip.layout as { midClipCta?: MidClipCtaPlacement } | null)?.midClipCta;
  const [ctaPct, setCtaPct] = useState(existingCta?.timestampPct ?? 62);
  const [ctaStyle, setCtaStyle] = useState<MidClipCtaStyle>(
    existingCta?.style ?? "comment_keyword_callout"
  );
  const [bridgeCue, setBridgeCue] = useState(
    existingCta?.spokenBridgeCue ?? "Comment STACK and I will send the exact link"
  );
  const [ctaTarget, setCtaTarget] = useState(
    existingCta?.linkedSlugOrKeyword ?? "STACK"
  );

  useEffect(() => {
    setFrames([]);
    setEnhanceOut(null);
    setJumpOut(null);
    const nextCta = (clip.layout as { midClipCta?: MidClipCtaPlacement } | null)?.midClipCta;
    if (nextCta) {
      setCtaPct(nextCta.timestampPct);
      setCtaStyle(nextCta.style);
      setBridgeCue(nextCta.spokenBridgeCue);
      setCtaTarget(nextCta.linkedSlugOrKeyword);
    }
  }, [clip.id, clip.layout?.midClipCta]);

  async function handleJumpCut() {
    const res = await jumpMut.mutateAsync({
      clipId: clip.id,
      minSilenceSec,
      breathPadSec,
      alternatingPunchZoom: punchZoom,
    });
    setJumpOut(res);
    pushToast({
      title: `Auto Jump-Cut Ready (-${res.secondsTrimmed}s trimmed)`,
      detail: `${res.beforeDurationSec}s -> ${res.afterDurationSec}s · ${res.cutsApplied} cuts`,
      tone: "emerald",
    });
  }

  async function handleExtractFrames() {
    const res = await stripMut.mutateAsync({ clipId: clip.id });
    setFrames(res.frames);
    pushToast({
      title: `Extracted ${res.frames.length} PNG Filmstrip Frames`,
      detail: `0.0s, 0.5s, 60%, 90% from ${res.sourceDurationSec}s timeline`,
      tone: "emerald",
    });
  }

  async function handleEnhanceScrollStop() {
    const res = await enhanceMut.mutateAsync({ clipId: clip.id });
    setEnhanceOut(res);
    setFrames(res.frames);
    pushToast({
      title: `Scroll-Stop Enhanced (${res.beforeAudit.contrastScore} -> ${res.afterAudit.contrastScore}/100)`,
      detail: res.afterAudit.legibilityVerdict.replace(/_/g, " "),
      tone: "emerald",
    });
  }

  async function handleSaveMidCta() {
    const res = await ctaMut.mutateAsync({
      clipId: clip.id,
      timestampPct: ctaPct,
      style: ctaStyle,
      spokenBridgeCue: bridgeCue,
      linkedSlugOrKeyword: ctaTarget,
    });
    applyDraftChange((prev) => ({
      ...prev,
      layout: { ...prev.layout, midClipCta: res.midClipCta },
    }));
    pushToast({
      title: `Mid-Clip CTA Pinned at ${res.midClipCta.timestampSec}s (${res.midClipCta.timestampPct}%)`,
      detail: `${res.midClipCta.style} -> ${res.midClipCta.linkedSlugOrKeyword}`,
      tone: "emerald",
    });
  }

  const ctaSecPreview = Number((((clip.durationSec || 30) * ctaPct) / 100).toFixed(1));

  return (
    <div className="space-y-4">
      <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] text-[#E1392B] font-bold flex items-center gap-1">
              <Scissors className="w-3.5 h-3.5" />
              <span>1. FFMPEG PSYCHOACOUSTIC AUTO JUMP-CUT ENGINE</span>
            </div>
            <div className="text-[11px] text-slate-500">
              Trims dead air &gt;0.4s with ~0.18s natural breath pads, 15ms audio micro-fades &amp; 1.04x zoom.
            </div>
          </div>
          <button
            type="button"
            disabled={jumpMut.isPending}
            onClick={() => void handleJumpCut()}
            className="h-8 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold inline-flex items-center gap-1.5"
          >
            {jumpMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Scissors className="w-3.5 h-3.5" />}
            <span>Execute Auto Jump-Cut</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <label className="text-[11px]">
            <span className="font-mono text-[10px] text-slate-500 block">MIN SILENCE (SEC)</span>
            <input
              type="number"
              step="0.05"
              min={0.2}
              max={2}
              value={minSilenceSec}
              onChange={(e) => setMinSilenceSec(Number(e.target.value))}
              className="mt-1 w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-mono"
            />
          </label>
          <label className="text-[11px]">
            <span className="font-mono text-[10px] text-slate-500 block">BREATH PAD (SEC)</span>
            <input
              type="number"
              step="0.02"
              min={0.04}
              max={0.4}
              value={breathPadSec}
              onChange={(e) => setBreathPadSec(Number(e.target.value))}
              className="mt-1 w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-mono"
            />
          </label>
          <label className="flex items-center gap-2 pt-4 text-[11px] font-semibold">
            <input type="checkbox" checked={punchZoom} onChange={(e) => setPunchZoom(e.target.checked)} />
            <span>Alternating 1.04x Zoom</span>
          </label>
        </div>

        {jumpOut && (
          <div className="p-2.5 rounded-xs border border-[#10B981]/40 bg-white dark:bg-[#151922] flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono text-[11px] space-y-0.5">
              <div className="text-[#10B981] font-bold">
                JUMP-CUT READY · {jumpOut.beforeDurationSec}s → {jumpOut.afterDurationSec}s (-{jumpOut.secondsTrimmed}s)
              </div>
              <div className="text-slate-500">
                Cuts Applied: {jumpOut.cutsApplied} · Segments: {jumpOut.keepSegments.length} · Asset {jumpOut.assetId}
              </div>
            </div>
            <video controls src={jumpOut.streamUrl} className="h-24 rounded-xs border border-[#252C3B]" />
          </div>
        )}
      </section>

      <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] text-sky-500 font-bold flex items-center gap-1">
              <Film className="w-3.5 h-3.5" />
              <span>2. 4-FRAME PNG FILMSTRIP &amp; SCROLL-STOP ENHANCER</span>
            </div>
            <div className="text-[11px] text-slate-500">
              Inspect 0.0s, 0.5s, 60%, and 90% frames and boost first-frame contrast + mobile hook banner.
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={stripMut.isPending}
              onClick={() => void handleExtractFrames()}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-semibold inline-flex items-center gap-1"
            >
              {stripMut.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Film className="w-3 h-3" />}
              <span>Extract 4-Frame Filmstrip</span>
            </button>
            <button
              type="button"
              disabled={enhanceMut.isPending}
              onClick={() => void handleEnhanceScrollStop()}
              className="h-8 px-2.5 rounded-xs bg-[#10B981] text-[#080A0F] font-bold inline-flex items-center gap-1"
            >
              {enhanceMut.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
              <span>Auto-Enhance Scroll-Stop Frame</span>
            </button>
          </div>
        </div>

        {enhanceOut && (
          <div className="p-2 rounded-xs border border-[#10B981]/35 bg-white dark:bg-[#151922] font-mono text-[11px] text-[#10B981]">
            SCROLL-STOP RE-AUDIT: {enhanceOut.beforeAudit.contrastScore}/100 →{" "}
            <strong>{enhanceOut.afterAudit.contrastScore}/100</strong> ({enhanceOut.afterAudit.legibilityVerdict})
          </div>
        )}

        {frames.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {frames.map((f) => (
              <div key={f.frameName} className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] overflow-hidden">
                <img src={f.url} alt={f.label} className="w-full h-28 object-cover bg-[#0B0E14]" />
                <div className="p-1.5 font-mono text-[10px]">
                  <div className="font-bold truncate">{f.label}</div>
                  <div className="text-slate-500">t={f.timestampSec}s · {(f.sizeBytes / 1024).toFixed(1)} KB</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-[10px] text-[#10B981] font-bold flex items-center gap-1">
            <Target className="w-3.5 h-3.5" />
            <span>3. MID-CLIP INFLECTION CTA TIMELINE (55–72% RETENTION WINDOW)</span>
          </div>
          <span className="font-mono text-[11px] font-bold text-[#10B981]">
            Cue @ {ctaPct}% ({ctaSecPreview}s)
          </span>
        </div>
        <input
          aria-label="Mid-clip CTA inflection percentage"
          type="range"
          min={15}
          max={90}
          value={ctaPct}
          onChange={(e) => setCtaPct(Number(e.target.value))}
          className="w-full accent-[#10B981]"
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <select
            aria-label="Mid-clip CTA visual style"
            value={ctaStyle}
            onChange={(e) => setCtaStyle(e.target.value as MidClipCtaStyle)}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-mono text-[11px]"
          >
            <option value="comment_keyword_callout">Comment Keyword Callout</option>
            <option value="lower_third_pill">Lower-Third Pill</option>
            <option value="native_product_tag">Native Product Tag</option>
          </select>
          <input
            aria-label="Mid-clip spoken bridge cue"
            value={bridgeCue}
            onChange={(e) => setBridgeCue(e.target.value)}
            placeholder="Spoken bridge cue..."
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
          />
          <input
            aria-label="Linked /go slug or DM keyword"
            value={ctaTarget}
            onChange={(e) => setCtaTarget(e.target.value)}
            placeholder="DM keyword or /go slug"
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-mono"
          />
        </div>
        <button
          type="button"
          disabled={ctaMut.isPending}
          onClick={() => void handleSaveMidCta()}
          className="h-8 px-3 rounded-xs bg-[#10B981] text-[#080A0F] font-bold inline-flex items-center gap-1.5"
        >
          {ctaMut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
          <span>Save Mid-Clip CTA Placement</span>
        </button>
      </section>
    </div>
  );
}
