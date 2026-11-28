import { ArrowRight, Award, Loader2 } from "lucide-react";
import { usePromoteWinnerMutation } from "../../api/experiments";
import { useReadyWinnersQuery } from "../../api/phase9aBrain";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";

export function ReadyWinnersBanner() {
  const { user } = useAuthStore();
  const { setActiveWorkspace, pushToast } = useUiStore();
  const winnersQuery = useReadyWinnersQuery(Boolean(user));
  const promoteMut = usePromoteWinnerMutation();

  const winners = winnersQuery.data?.readyWinners || [];
  if (winners.length === 0) return null;

  const top = winners[0];

  return (
    <div
      role="status"
      className="mx-5 mt-3 p-3 rounded-xs border border-[#10B981]/50 bg-[#10B981]/10 flex flex-wrap items-center justify-between gap-3 text-xs"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Award className="w-4 h-4 text-emerald-700 dark:text-[#10B981] shrink-0 mt-0.5" />
        <div className="min-w-0">
          <div className="font-mono text-[10px] font-bold uppercase text-emerald-700 dark:text-[#10B981]">
            {winners.length} EXPERIMENT{winners.length > 1 ? "S" : ""} STATISTICALLY READY FOR SELFMEM PROMOTION
          </div>
          <div className="font-semibold text-[#0B1120] dark:text-[#F8FAFC] truncate">
            {top.name} — Winner: <span className="text-emerald-700 dark:text-[#10B981]">{top.leadingArmLabel}</span>{" "}
            ({Math.max(top.confidencePct, top.winProbabilityPct).toFixed(1)}% conf · {top.totalExposures}/{top.minSampleSize} exposures ·{" "}
            {top.liftPct >= 0 ? "+" : ""}
            {top.liftPct}% lift)
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setActiveWorkspace("experiments")}
          className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[#10B981]"
        >
          <span>Inspect</span>
          <ArrowRight className="w-3 h-3" />
        </button>
        <button
          type="button"
          disabled={promoteMut.isPending}
          onClick={async () => {
            const res = await promoteMut.mutateAsync({
              experimentId: top.experimentId,
              armId: top.leadingArmId,
              retireLosingPatterns: true,
            });
            pushToast({
              title: `Promoted "${top.leadingArmLabel}" to SelfMem`,
              detail: `Proven winner rule ${res.ruleId} active in Prompt Compiler`,
              tone: "emerald",
            });
          }}
          className="h-7 px-3 rounded-xs bg-[#10B981] text-[#080A0F] font-bold text-[11px] inline-flex items-center gap-1 hover:opacity-90 disabled:opacity-50"
        >
          {promoteMut.isPending && <Loader2 className="w-3 h-3 animate-spin" />}
          <span>Review &amp; Promote Winner to SelfMem</span>
        </button>
      </div>
    </div>
  );
}
