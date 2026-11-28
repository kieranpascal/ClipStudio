import { HeartPulse, Loader2, Wand2 } from "lucide-react";
import { useState } from "react";
import type { ClipRecord, MatchedBeatCue } from "../../../shared/types";
import { useMatchBeatsMutation } from "../../api/apexIntel";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

const POLARITY_TONE: Record<string, string> = {
  tension: "bg-[#E1392B]/15 text-[#E1392B]",
  proof: "bg-[#10B981]/15 text-[#10B981]",
  curiosity: "bg-sky-500/15 text-sky-500",
  payoff: "bg-amber-500/15 text-amber-600 dark:text-[#F59E0B]",
};

export function BeatBrollMatcherCard({ activeClip }: { activeClip?: ClipRecord }) {
  const { pushToast } = useUiStore();
  const matchMut = useMatchBeatsMutation();
  const [beats, setBeats] = useState<MatchedBeatCue[]>([]);

  async function handleMatch(injectIntoClip: boolean) {
    if (!activeClip) {
      pushToast({ title: "Select a target clip first", tone: "amber" });
      return;
    }
    const res = await matchMut.mutateAsync({
      clipId: activeClip.id,
      injectIntoClip,
    });
    setBeats(res.beats);
    pushToast({
      title: injectIntoClip
        ? `Injected ${res.injectedCuesCount} Emotional Beat Cues`
        : `Scored ${res.beats.length} 3s Script Beats`,
      detail: activeClip.title,
      tone: "emerald",
    });
  }

  return (
    <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
      <StudioSectionHeader
        zone="telemetry"
        title="Semantic Beat-to-B-Roll Emotional Arc Matcher"
        detail="Scores 3-second beats by emotional polarity (tension / proof / curiosity / payoff) and maps Asset Vault visuals"
        rightSlot={
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!activeClip || matchMut.isPending}
              onClick={() => void handleMatch(false)}
              className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-[11px] font-semibold inline-flex items-center gap-1"
            >
              {matchMut.isPending ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <HeartPulse className="w-3 h-3 text-[#E1392B]" />
              )}
              <span>Score 3s Beats</span>
            </button>
            <button
              type="button"
              disabled={!activeClip || matchMut.isPending}
              onClick={() => void handleMatch(true)}
              className="h-7 px-2.5 rounded-xs bg-[#10B981] text-[#080A0F] text-[11px] font-bold inline-flex items-center gap-1"
            >
              <Wand2 className="w-3 h-3" />
              <span>Inject All Cues into Clip</span>
            </button>
          </div>
        }
      />

      {beats.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
          {beats.map((b) => (
            <div
              key={b.beatIndex}
              className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1"
            >
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="font-bold">
                  BEAT {b.beatIndex} ({b.startSec}s–{b.endSec}s)
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded-[2px] font-bold uppercase ${
                    POLARITY_TONE[b.polarity] || POLARITY_TONE.curiosity
                  }`}
                >
                  {b.polarity} · {b.polarityScore}
                </span>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                &ldquo;{b.scriptExcerpt}&rdquo;
              </div>
              <div className="text-[10px] font-mono text-emerald-700 dark:text-[#10B981] truncate">
                → {b.matchedAssetTitle} ({b.recommendedEffect})
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
