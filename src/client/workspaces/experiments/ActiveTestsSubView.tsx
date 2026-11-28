import {
  Archive,
  Award,
  FlaskConical,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import type { ExperimentScope, ExperimentWithMetrics } from "../../../shared/types";
import {
  usePromoteWinnerMutation,
  useRebalanceExperimentMutation,
  useRecordOutcomeMutation,
  useUpdateExperimentMutation,
} from "../../api/experiments";
import { useUiStore } from "../../stores/uiStore";
import { ContextualBanditSlicesPanel } from "./ContextualBanditSlicesPanel";
import { CreateExperimentModal } from "./CreateExperimentModal";

const SCOPE_LABELS: Record<ExperimentScope, string> = {
  video_hook_ab: "Video Hook / Trial Reel",
  landing_page_bandit: "Landing Page Bandit",
  cloaked_link_bandit: "Link Splitter (/go)",
  email_subject_ab: "Email Subject A/B",
  cta_placement_ab: "CTA Placement A/B",
};

export function ActiveTestsSubView({
  experiments,
  scopeFilter,
  onScopeFilterChange,
}: {
  experiments: ExperimentWithMetrics[];
  scopeFilter: string;
  onScopeFilterChange: (scope: string) => void;
}) {
  const { pushToast, setSelectedEntity } = useUiStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [retireLosers, setRetireLosers] = useState<Record<string, boolean>>({});
  const [outcomeTarget, setOutcomeTarget] = useState<{
    expId: string;
    armId: string;
    exposures: number;
    conversions: number;
    revenueUsd: number;
  } | null>(null);

  const updateMut = useUpdateExperimentMutation();
  const rebalanceMut = useRebalanceExperimentMutation();
  const outcomeMut = useRecordOutcomeMutation();
  const promoteMut = usePromoteWinnerMutation();

  const filtered = experiments.filter((e) =>
    scopeFilter === "all" ? e.status !== "archived" : e.scope === scopeFilter && e.status !== "archived"
  );

  const handlePromote = async (exp: ExperimentWithMetrics) => {
    try {
      const res = await promoteMut.mutateAsync({
        experimentId: exp.id,
        retireLosingPatterns: Boolean(retireLosers[exp.id]),
      });
      pushToast({
        title: "Winner promoted to SelfMem Playbook",
        detail: `Rule ${res.ruleId} saved as proven_winner`,
        tone: "emerald",
      });
    } catch (err) {
      pushToast({
        title: "Promote failed",
        detail: err instanceof Error ? err.message : "Error",
        tone: "crimson",
      });
    }
  };

  return (
    <div className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: "All Scopes" },
            { id: "video_hook_ab", label: "Video Hook & Trial Reels" },
            { id: "landing_page_bandit", label: "Landing Page Bandits" },
            { id: "cloaked_link_bandit", label: "/go Link Splitters" },
            { id: "email_subject_ab", label: "Email Subject A/B" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onScopeFilterChange(tab.id)}
              className={`h-8 px-3 rounded-xs text-xs font-medium border transition-colors ${
                scopeFilter === tab.id
                  ? "bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#0B0E14] border-transparent"
                  : "border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-slate-600 dark:text-slate-300 hover:border-[#E1392B]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="h-8 px-3.5 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Split-Test / Bandit</span>
        </button>
      </div>

      <div className="space-y-3">
        {filtered.map((exp) => {
          const isCompleted = exp.status === "completed" || exp.status === "winner_locked";
          return (
            <div
              key={exp.id}
              onClick={() =>
                setSelectedEntity({ id: exp.id, type: "experiment", label: exp.name })
              }
              className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] hover:border-[#E1392B]/60 space-y-3 cursor-pointer"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                    <span className="px-1.5 py-0.5 rounded-[2px] bg-[#E1392B]/15 text-[#E1392B] font-semibold">
                      {SCOPE_LABELS[exp.scope] || exp.stage}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-[2px] border border-[#CDD5E0] dark:border-[#252C3B] uppercase">
                      {exp.strategy === "thompson_bandit" ? "Thompson Bandit" : "Classic A/B"}
                    </span>
                    <span
                      className={`uppercase font-semibold ${
                        exp.status === "running"
                          ? "text-[#10B981]"
                          : exp.status === "paused"
                            ? "text-[#F59E0B]"
                            : "text-slate-400"
                      }`}
                    >
                      {exp.status}
                    </span>
                    {exp.targetEntityId && (
                      <span className="text-slate-500">
                        Target: {exp.targetEntityType} ({exp.targetEntityId})
                      </span>
                    )}
                  </div>
                  <h4 className="font-display text-sm font-bold">{exp.name}</h4>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="px-2.5 py-1 rounded-xs bg-[#F8FAFC] dark:bg-[#0E1117] border border-[#DCE2EC] dark:border-[#252C3B] text-right font-mono tabular-nums">
                    <div className="text-[9px] text-slate-500">
                      {exp.strategy === "classic_ab" ? "Z-CONFIDENCE" : "CONFIDENCE"} · LIFT
                    </div>
                    <div className="text-xs font-bold text-[#10B981]">
                      {(exp.confidencePct ?? 0).toFixed(1)}% · {exp.liftPct >= 0 ? "+" : ""}
                      {exp.liftPct.toFixed(1)}%
                    </div>
                  </div>

                  {!isCompleted && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          rebalanceMut.mutate(exp.id);
                        }}
                        disabled={rebalanceMut.isPending}
                        className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-xs font-medium inline-flex items-center gap-1 hover:border-[#10B981]"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-[#10B981]" />
                        <span>Rebalance</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateMut.mutate({
                            id: exp.id,
                            patch: { status: exp.status === "running" ? "paused" : "running" },
                          });
                        }}
                        className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-xs inline-flex items-center gap-1"
                      >
                        {exp.status === "running" ? (
                          <><Pause className="w-3.5 h-3.5" /><span>Pause</span></>
                        ) : (
                          <><Play className="w-3.5 h-3.5" /><span>Resume</span></>
                        )}
                      </button>
                    </>
                  )}

                  {exp.promotedRuleId ? (
                    <span className="h-8 px-2.5 rounded-xs bg-emerald-500/15 text-[#10B981] font-mono text-[11px] font-semibold inline-flex items-center gap-1">
                      <Award className="w-3.5 h-3.5" />
                      <span>Promoted ({exp.promotedRuleId})</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={promoteMut.isPending}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handlePromote(exp);
                      }}
                      className="h-8 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Promote Winner to Playbook</span>
                    </button>
                  )}

                  <button
                    type="button"
                    title="Archive experiment"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateMut.mutate({ id: exp.id, patch: { status: "archived" } });
                    }}
                    className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-slate-400 hover:text-[#E1392B]"
                  >
                    <Archive className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Arm telemetry grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {exp.arms.map((arm) => {
                  const highlightWinner = arm.isWinner || (!exp.winnerArmId && arm.isLeading);
                  return (
                    <div
                      key={arm.id}
                      className={`p-3 rounded-xs border space-y-2 ${
                        highlightWinner
                          ? "border-[#10B981] bg-emerald-500/5"
                          : "border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold truncate">{arm.label}</span>
                        <span className="font-mono text-[11px] font-bold tabular-nums text-[#10B981]">
                          {arm.allocationWeight.toFixed(1)}% split
                        </span>
                      </div>
                      <div className="h-1.5 rounded-[1px] bg-[#E2E8F0] dark:bg-[#080A0F] overflow-hidden">
                        <div
                          className={`h-full ${highlightWinner ? "bg-[#10B981]" : "bg-[#E1392B]"}`}
                          style={{ width: `${Math.min(100, Math.max(3, arm.allocationWeight))}%` }}
                        />
                      </div>
                      <div className="font-mono text-[10px] text-slate-500 flex items-center justify-between tabular-nums">
                        <span>{arm.exposures} exp · {arm.conversions} conv ({arm.conversionRatePct}%)</span>
                        <span>P(best) {arm.winProbabilityPct}%</span>
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 flex items-center justify-between tabular-nums">
                        <span>Beta(α={arm.alpha.toFixed(0)}, β={arm.beta.toFixed(0)})</span>
                        <span className="text-emerald-500 font-semibold">${arm.revenueUsd.toFixed(2)}</span>
                      </div>
                      {!isCompleted && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOutcomeTarget({
                              expId: exp.id,
                              armId: arm.id,
                              exposures: 10,
                              conversions: 2,
                              revenueUsd: 49,
                            });
                          }}
                          className="w-full h-7 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] text-[11px] font-mono hover:border-[#E1392B]"
                        >
                          + Record Outcome
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {!exp.promotedRuleId && (
                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                  <span className="font-mono tabular-nums">
                    Sample progress: {exp.totalExposures}/{exp.minSampleSize} ({exp.sampleProgressPct}%) · Floor {exp.minExplorationFloor}%
                  </span>
                  <label
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(retireLosers[exp.id])}
                      onChange={(e) =>
                        setRetireLosers((prev) => ({ ...prev, [exp.id]: e.target.checked }))
                      }
                    />
                    <span>Retire losing patterns as anti-patterns on promote</span>
                  </label>
                </div>
              )}

              {outcomeTarget?.expId === exp.id && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="p-3 rounded-xs border border-[#E1392B]/50 bg-[#0B0E14]/40 flex flex-wrap items-end gap-2 text-xs"
                >
                  <label className="space-y-1">
                    <span className="font-mono text-[10px] text-slate-400">Exposures (+)</span>
                    <input
                      type="number"
                      min={0}
                      value={outcomeTarget.exposures}
                      onChange={(e) =>
                        setOutcomeTarget({ ...outcomeTarget, exposures: Number(e.target.value) || 0 })
                      }
                      className="w-24 h-8 px-2 rounded-xs border border-[#252C3B] bg-[#0E1117] font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-mono text-[10px] text-slate-400">Conversions (+)</span>
                    <input
                      type="number"
                      min={0}
                      value={outcomeTarget.conversions}
                      onChange={(e) =>
                        setOutcomeTarget({ ...outcomeTarget, conversions: Number(e.target.value) || 0 })
                      }
                      className="w-24 h-8 px-2 rounded-xs border border-[#252C3B] bg-[#0E1117] font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-mono text-[10px] text-slate-400">Revenue ($)</span>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={outcomeTarget.revenueUsd}
                      onChange={(e) =>
                        setOutcomeTarget({ ...outcomeTarget, revenueUsd: Number(e.target.value) || 0 })
                      }
                      className="w-24 h-8 px-2 rounded-xs border border-[#252C3B] bg-[#0E1117] font-mono tabular-nums"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={outcomeMut.isPending}
                    onClick={async () => {
                      await outcomeMut.mutateAsync({
                        experimentId: outcomeTarget.expId,
                        armId: outcomeTarget.armId,
                        exposures: outcomeTarget.exposures,
                        conversions: outcomeTarget.conversions,
                        revenueUsd: outcomeTarget.revenueUsd,
                        logAttributionEvent: true,
                      });
                      setOutcomeTarget(null);
                      pushToast({ title: "Outcome recorded & weights rebalanced", tone: "emerald" });
                    }}
                    className="h-8 px-3 rounded-xs bg-[#10B981] text-[#0B0E14] font-semibold"
                  >
                    Save &amp; Rebalance
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutcomeTarget(null)}
                    className="h-8 px-2.5 rounded-xs border border-[#252C3B] text-slate-400"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="p-10 rounded-xs border border-dashed border-[#CDD5E0] dark:border-[#252C3B] text-center space-y-2 text-xs text-slate-500">
            <FlaskConical className="w-6 h-6 mx-auto text-[#E1392B]" />
            <div>No active split tests in this filter. Click &ldquo;New Split-Test / Bandit&rdquo; to launch one.</div>
          </div>
        )}
      </div>
      <ContextualBanditSlicesPanel experiments={filtered} />
      <CreateExperimentModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
