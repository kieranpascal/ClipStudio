import { Loader2, ShieldAlert } from "lucide-react";
import { useState } from "react";
import type { RedTeamPreMortemResult } from "../../../shared/types";
import { useRedTeamPreMortemMutation } from "../../api/apexIntel";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function RedTeamPreMortemCard({
  missionId,
  clipId,
  draftBrief,
  niche,
}: {
  missionId?: string;
  clipId?: string;
  draftBrief: string;
  niche?: string;
}) {
  const { pushToast } = useUiStore();
  const redTeamMut = useRedTeamPreMortemMutation();
  const [result, setResult] = useState<RedTeamPreMortemResult | null>(null);

  async function handleRun() {
    const res = await redTeamMut.mutateAsync({
      missionId,
      clipId,
      draftBrief,
      niche,
    });
    setResult(res.preMortem);
    pushToast({
      title: `Red-Team Risk: ${res.preMortem.overallRiskScore}/100`,
      detail: `Verdict: ${res.preMortem.survivalVerdict.replace(/_/g, " ")}`,
      tone: res.preMortem.overallRiskScore >= 72 ? "crimson" : "amber",
    });
  }

  return (
    <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-3">
      <StudioSectionHeader
        zone="action"
        title="Adversarial Red-Team Pre-Mortem Agent"
        detail="Hostile skeptic critique before production — exposes retention cliffs, weak monetization bridges, trend decay & compliance risks"
        rightSlot={
          <button
            type="button"
            disabled={redTeamMut.isPending}
            onClick={() => void handleRun()}
            className="h-8 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            {redTeamMut.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5" />
            )}
            <span>Run Red-Team Pre-Mortem</span>
          </button>
        }
      />

      {result && (
        <div className="space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
            <span className="font-semibold truncate">{result.targetLabel}</span>
            <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
              <span className="text-[#E1392B]">RISK {result.overallRiskScore}/100</span>
              <span className="px-1.5 py-0.5 rounded-[2px] bg-amber-500/15 text-amber-700 dark:text-[#F59E0B] uppercase">
                {result.survivalVerdict.replace(/_/g, " ")}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {result.failureModes.map((fm) => (
              <div
                key={fm.id}
                className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1"
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span
                    className={`font-bold uppercase ${
                      fm.severity === "crimson" ? "text-[#E1392B]" : "text-[#F59E0B]"
                    }`}
                  >
                    {fm.category.replace(/_/g, " ")}
                  </span>
                  <span className="font-bold">Risk {fm.riskScore}/100</span>
                </div>
                <div className="font-semibold">{fm.title}</div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">{fm.critique}</p>
                <div className="text-[10px] font-mono text-[#10B981]">
                  Fix: {fm.preMortemFix}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
