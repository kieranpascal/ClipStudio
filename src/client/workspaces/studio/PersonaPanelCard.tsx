import { Loader2, Sparkles, Users, Wand2 } from "lucide-react";
import { useState } from "react";
import type { ClipRecord, PersonaPanelResult } from "../../../shared/types";
import { usePersonaPanelMutation } from "../../api/revenue";
import { useUiStore } from "../../stores/uiStore";

export function PersonaPanelCard({ clip }: { clip: ClipRecord }) {
  const { pushToast } = useUiStore();
  const personaMut = usePersonaPanelMutation();
  const [panel, setPanel] = useState<PersonaPanelResult | null>(null);

  async function handleRun(autoFix: boolean) {
    const res = await personaMut.mutateAsync({ clipId: clip.id, autoFix });
    setPanel(res.panel);
    pushToast({
      title: autoFix
        ? `2-Pass Reflection Auto-Fix Applied (Hold ${res.panel.overallHoldScore}/100)`
        : `5-Persona Stress Test: ${res.panel.overallHoldScore}/100`,
      detail: `Sends/Reach ${res.panel.sendsPerReachScore}/100 · Mid-Clip CTA at ${res.panel.midClipCtaSec}s`,
      tone: res.panel.overallHoldScore >= 78 ? "emerald" : "amber",
    });
  }

  return (
    <section className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-mono text-[10px] text-[#E1392B] font-semibold flex items-center gap-1">
            <Users className="w-3.5 h-3.5" />
            <span>5-PERSONA STRESS TEST + SENDS/REACH + EU AI ACT ART. 50</span>
          </div>
          <div className="text-[11px] text-slate-500">
            Predicts swipe-away risk, shareability, &amp; optimal 55–72% Mid-Clip Soft CTA.
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={personaMut.isPending}
            onClick={() => void handleRun(false)}
            className="h-7 px-2.5 rounded-xs bg-[#151922] dark:bg-white text-white dark:text-[#0B0E14] font-semibold text-[11px] inline-flex items-center gap-1"
          >
            {personaMut.isPending ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3" />
            )}
            <span>Run 5-Persona Stress Test</span>
          </button>
          <button
            type="button"
            disabled={personaMut.isPending}
            onClick={() => void handleRun(true)}
            className="h-7 px-2.5 rounded-xs bg-[#10B981] text-[#080A0F] font-bold text-[11px] inline-flex items-center gap-1"
          >
            <Wand2 className="w-3 h-3" />
            <span>Auto-Fix Weak Beats</span>
          </button>
        </div>
      </div>

      {panel && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10px]">
            <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
              <div className="text-slate-500">AVG HOLD</div>
              <div className="font-bold text-sm">{panel.overallHoldScore}/100</div>
            </div>
            <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
              <div className="text-slate-500">SENDS / REACH</div>
              <div className="font-bold text-sm text-[#10B981]">{panel.sendsPerReachScore}/100</div>
            </div>
            <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
              <div className="text-slate-500">MID-CLIP CTA</div>
              <div className="font-bold text-sm">{panel.midClipCtaSec}s</div>
            </div>
            <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
              <div className="text-slate-500">EU ART. 50</div>
              <div
                className={`font-bold text-xs mt-0.5 ${
                  panel.euAiActArt50.compliant ? "text-[#10B981]" : "text-amber-500"
                }`}
              >
                {panel.euAiActArt50.compliant ? "COMPLIANT" : "LABEL NEEDED"}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            {panel.personas.map((p) => (
              <div
                key={p.personaId}
                className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B] flex items-center justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0">
                  <span className="font-semibold">{p.personaName}:</span>{" "}
                  <span className="text-slate-500">{p.verdict}</span>
                </div>
                <span className="font-mono text-[10px] shrink-0 text-[#E1392B]">
                  {p.holdScore}/100 · {p.predictedSwipeAwaySec}s
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
