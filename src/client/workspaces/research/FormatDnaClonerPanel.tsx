import { BookmarkCheck, Dna, Film, Link2, Loader2, Rocket } from "lucide-react";
import { useState } from "react";
import type { CounterClipResult, FormatDnaResult } from "../../../shared/types";
import {
  useCounterClipMutation,
  useExtractFormatDnaMutation,
  useSaveFormatDnaMutation,
} from "../../api/research";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

interface FormatDnaClonerPanelProps {
  onClipCreated: (result: CounterClipResult) => void;
}

export function FormatDnaClonerPanel({ onClipCreated }: FormatDnaClonerPanelProps) {
  const pushToast = useUiStore((s) => s.pushToast);
  const launchMissionFromContext = useUiStore((s) => s.launchMissionFromContext);
  const extractMutation = useExtractFormatDnaMutation();
  const saveMutation = useSaveFormatDnaMutation();
  const counterClipMutation = useCounterClipMutation();

  const [sourceUrl, setSourceUrl] = useState("");
  const [transcript, setTranscript] = useState("");
  const [niche, setNiche] = useState("tech-ai");
  const [result, setResult] = useState<FormatDnaResult | null>(null);

  const handleExtract = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!sourceUrl.trim() && !transcript.trim()) || extractMutation.isPending) return;
    extractMutation.mutate(
      {
        sourceUrl: sourceUrl.trim() || undefined,
        transcript: transcript.trim() || undefined,
        niche,
      },
      {
        onSuccess: (res) => {
          setResult(res);
          pushToast({
            title: "Format DNA extracted",
            detail: `${res.dna.beatCadence.length} beats · ${res.dna.hookArchetype}`,
            tone: "emerald",
          });
        },
        onError: (err) =>
          pushToast({
            title: "Format DNA extraction failed",
            detail: err instanceof Error ? err.message : "Provide URL or transcript",
            tone: "crimson",
          }),
      }
    );
  };

  const handleSaveToPlaybook = () => {
    if (!result) return;
    saveMutation.mutate(
      {
        signalId: result.signal.id,
        dna: result.dna,
        domain: "template",
        saveToPlaybook: true,
        saveToSwipeFile: true,
      },
      {
        onSuccess: (saved) =>
          pushToast({
            title: "Saved DNA to SelfMem Playbook & Swipe File",
            detail: saved.rule ? `Rule ${saved.rule.id} added as hypothesis.` : "Swipe File updated.",
            tone: "emerald",
          }),
      }
    );
  };

  const handleSpinUpClip = () => {
    if (!result) return;
    counterClipMutation.mutate(
      {
        signalId: result.signal.id,
        rivalTitle: result.dna.title,
        rivalTranscript: result.dna.beatCadence.map((b) => `${b.timeWindow}: ${b.narrationCue}`).join(" "),
        niche: result.dna.niche,
        platform: result.dna.platform,
        hookMechanic: result.dna.hookPattern,
        counterHookBanner: result.dna.hookArchetype.toUpperCase().slice(0, 32),
        recommendedTemplate: result.dna.recommendedTemplate,
        weaknessToExploit: result.dna.monetizationAngle,
      },
      { onSuccess: (clipRes) => onClipCreated(clipRes) }
    );
  };

  return (
    <section className="p-5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
      <StudioSectionHeader
        zone="action"
        title='Format DNA & "Recreate from Link" Cloner'
        detail="Extract transferable pacing, hook architecture & monetization beats into SelfMem"
      />

      <form onSubmit={handleExtract} className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
        <div className="lg:col-span-5 space-y-2">
          <div className="relative">
            <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="Paste YouTube, Shorts, TikTok, or IG Reel URL..."
              className="w-full h-9 pl-8 pr-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </div>
          <textarea
            rows={3}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Optional transcript, hook notes, or structure cues..."
            className="w-full p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            >
              <option value="tech-ai">AI & Tech</option>
              <option value="finance">Finance</option>
              <option value="gaming">Gaming</option>
              <option value="podcasts">Podcasts</option>
            </select>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSourceUrl("https://www.youtube.com/shorts/demo_viral_format");
                  setTranscript("0-2s show invoice drop $180 -> $0 local render. 3-25s 3 ffmpeg steps. 26-40s pinned /go kit.");
                }}
                className="text-[11px] font-mono text-slate-500 hover:text-[#E1392B]"
              >
                Load Sample URL
              </button>
              <button
                type="submit"
                disabled={extractMutation.isPending || (!sourceUrl.trim() && !transcript.trim())}
                className="h-8 px-3.5 rounded-xs bg-[#E1392B] hover:bg-[#c83024] disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5"
              >
                {extractMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Dna className="w-3.5 h-3.5" />
                )}
                <span>Extract Format DNA</span>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          {!result ? (
            <div className="h-full min-h-[160px] rounded-xs border border-dashed border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-center p-5 text-center text-slate-500">
              Paste any reference video URL or script notes on the left to extract its beat cadence, visual pacing, caption rhythm, CTA timing, and reusable SelfMem Playbook rule.
            </div>
          ) : (
            <div className="rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[10px] text-[#10B981] uppercase">
                    {result.dna.platform} · {result.dna.durationTargetLabel} · {result.dna.hookArchetype}
                  </div>
                  <div className="font-display text-sm font-bold text-[#0B1120] dark:text-[#F8FAFC]">
                    {result.dna.title}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={saveMutation.isPending}
                    onClick={handleSaveToPlaybook}
                    className="h-7 px-2.5 rounded-xs border border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981] text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <BookmarkCheck className="w-3.5 h-3.5" />
                    <span>Save DNA to SelfMem Playbook</span>
                  </button>
                  <button
                    type="button"
                    disabled={counterClipMutation.isPending}
                    onClick={handleSpinUpClip}
                    className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Spin Up Counter-Clip</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      launchMissionFromContext({
                        prompt: `Recreate Format DNA "${result.dna.title}" (${result.dna.hookArchetype}): ${result.dna.monetizationAngle}`,
                        nicheFocus: result.dna.niche || niche,
                        sourceLabel: `Format DNA: ${result.dna.title.slice(0, 44)}`,
                      })
                    }
                    className="h-7 px-2.5 rounded-xs border border-[#E1392B]/50 text-[#E1392B] text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>Launch Mission</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
                  <span className="font-mono text-[10px] text-slate-500 block">AUDIENCE PROMISE</span>
                  {result.dna.audiencePromise}
                </div>
                <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
                  <span className="font-mono text-[10px] text-slate-500 block">HOOK PATTERN</span>
                  {result.dna.hookPattern}
                </div>
                <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
                  <span className="font-mono text-[10px] text-slate-500 block">VISUAL & CAPTION RHYTHM</span>
                  {result.dna.visualPacing} · {result.dna.captionRhythm}
                </div>
                <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
                  <span className="font-mono text-[10px] text-slate-500 block">CTA TIMING & MONETIZATION</span>
                  {result.dna.ctaTiming} — {result.dna.monetizationAngle}
                </div>
              </div>

              <div className="space-y-1">
                <div className="font-mono text-[10px] text-slate-500">EXTRACTED BEAT CADENCE</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {result.dna.beatCadence.map((beat) => (
                    <div
                      key={beat.beatNumber}
                      className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B] text-[11px]"
                    >
                      <span className="font-mono text-[#E1392B] font-semibold">
                        #{beat.beatNumber} ({beat.timeWindow})
                      </span>{" "}
                      <span className="font-semibold">{beat.purpose}:</span> {beat.narrationCue}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </form>
    </section>
  );
}
