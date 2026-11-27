import { Award, FlaskConical, Sparkles } from "lucide-react";
import type { DashboardSummaryResponse } from "../../../shared/types";
import { usePromoteExperimentWinnerMutation } from "../../api/dashboard";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

const STAGE_LABEL: Record<string, string> = {
  hook: "Video Hook A/B",
  trial_reel: "IG Trial Reel",
  cta_placement: "CTA Placement",
  landing_page: "Landing Page Bandit",
  cloaked_link: "Link Splitter (/go)",
  email_subject: "Email Subject Test",
};

export function SplitTestLabLens({
  data,
  compact,
}: {
  data: DashboardSummaryResponse;
  compact: boolean;
}) {
  const { setSelectedEntity } = useUiStore();
  const promoteMutation = usePromoteExperimentWinnerMutation();
  const { experiments, totalRunning, totalWinnerLocked, promotedCount } = data.splitTest;
  const pad = compact ? "p-3" : "p-4";

  return (
    <div className={`${compact ? "p-3.5 space-y-3.5" : "p-5 space-y-5"} flex-1`}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">ACTIVE SPLIT TESTS</div>
          <div className="font-mono text-xl font-bold tabular-nums mt-0.5 text-[#E1392B]">
            {totalRunning}
          </div>
        </div>
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">WINNERS LOCKED</div>
          <div className="font-mono text-xl font-bold tabular-nums mt-0.5 text-[#10B981]">
            {totalWinnerLocked}
          </div>
        </div>
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">PROMOTED TO PLAYBOOK</div>
          <div className="font-mono text-xl font-bold tabular-nums mt-0.5">
            {promotedCount}
          </div>
        </div>
      </div>

      <section
        className={`rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] ${pad} space-y-3`}
      >
        <StudioSectionHeader
          zone="action"
          title="Hook A/B, Landing Page Bandits, Link Splitters & Email Subject Tests"
          detail={`${experiments.length} experiments in SQLite`}
          rightSlot={<FlaskConical className="w-4 h-4 text-[#E1392B]" />}
        />

        <div className="space-y-3">
          {experiments.map((exp) => {
            const confidence = exp.confidencePct ?? 0;
            return (
              <div
                key={exp.id}
                onClick={() =>
                  setSelectedEntity({
                    id: exp.id,
                    type: "experiment",
                    label: exp.name,
                  })
                }
                className="p-3.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] hover:border-[#E1392B] cursor-pointer space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded-[2px] bg-[#E1392B]/15 text-[#E1392B] font-mono text-[10px] font-semibold">
                        {STAGE_LABEL[exp.stage] || exp.stage}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 uppercase">
                        {exp.strategy} · {exp.status}
                      </span>
                    </div>
                    <h4 className="font-display text-sm font-bold mt-1">{exp.name}</h4>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-mono text-[10px] text-slate-500">CONFIDENCE</div>
                      <div className="font-mono text-sm font-bold text-[#10B981] tabular-nums">
                        {confidence.toFixed(1)}%
                      </div>
                    </div>
                    {exp.promotedRuleId ? (
                      <span className="px-2.5 py-1 rounded-xs bg-emerald-500/15 text-[#10B981] font-mono text-[11px] font-semibold inline-flex items-center gap-1">
                        <Award className="w-3.5 h-3.5" />
                        <span>In Playbook</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={promoteMutation.isPending}
                        onClick={(e) => {
                          e.stopPropagation();
                          promoteMutation.mutate({ experimentId: exp.id });
                        }}
                        className="h-8 px-3 rounded-xs bg-[#E1392B] text-white text-xs font-semibold hover:bg-[#c83024] inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Promote Winner to Playbook</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Arms & Traffic Split Ratios */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {exp.arms.map((arm) => {
                    const convRate =
                      arm.impressions > 0
                        ? ((arm.conversions / arm.impressions) * 100).toFixed(1)
                        : "0.0";
                    const isWinner = exp.winnerArmId === arm.id;
                    return (
                      <div
                        key={arm.id}
                        className={`p-2.5 rounded-xs border text-xs space-y-1.5 ${
                          isWinner
                            ? "border-[#10B981] bg-emerald-500/5"
                            : "border-[#DCE2EC] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold truncate">{arm.label}</span>
                          <span className="font-mono text-[11px] font-bold tabular-nums">
                            {arm.trafficWeightPct.toFixed(0)}% traffic
                          </span>
                        </div>
                        <div className="h-1.5 rounded-[1px] bg-[#E2E8F0] dark:bg-[#080A0F] overflow-hidden">
                          <div
                            className={`h-full ${isWinner ? "bg-[#10B981]" : "bg-[#E1392B]"}`}
                            style={{ width: `${Math.min(100, Math.max(4, arm.trafficWeightPct))}%` }}
                          />
                        </div>
                        <div className="font-mono text-[10px] text-slate-500 flex items-center justify-between tabular-nums">
                          <span>
                            {arm.impressions} imp · {arm.conversions} conv ({convRate}%)
                          </span>
                          <span>${arm.revenueUsd.toFixed(2)} rev</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {experiments.length === 0 && (
            <div className="py-8 text-center text-xs text-slate-500">
              No active split-test experiments in SQLite yet. Launch Hook, LP, /go, or Email Subject tests from Copilot or Workspace 6.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
