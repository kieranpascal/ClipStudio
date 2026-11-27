import { ArrowUpRight, Brain, Cpu, Database, HardDrive, MessageSquarePlus, Sparkles } from "lucide-react";
import { useState } from "react";
import type { DashboardSummaryResponse } from "../../../shared/types";
import { useTrainingFeedbackMutation } from "../../api/brain";
import { useMissionsList } from "../../api/missions";
import {
  useBrainFeedback,
  usePlaybookRules,
  usePromoteFeedbackMutation,
} from "../../api/playbook";
import { useEnqueueJobMutation } from "../../api/system";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function AiBrainLens({
  data,
  compact,
}: {
  data: DashboardSummaryResponse;
  compact: boolean;
}) {
  const { setActiveWorkspace } = useUiStore();
  const { playbookSummary, systemHealth } = data.aiBrain;

  const liveRulesQuery = usePlaybookRules(true);
  const liveMissionsQuery = useMissionsList(true);
  const liveFeedbackQuery = useBrainFeedback(true);

  const [swipeNote, setSwipeNote] = useState("");
  const feedbackMutation = useTrainingFeedbackMutation();
  const promoteMutation = usePromoteFeedbackMutation();
  const backupMutation = useEnqueueJobMutation();
  const pad = compact ? "p-3" : "p-4";

  const rules = liveRulesQuery.data?.rules || playbookSummary.recentChanges;
  const missions = liveMissionsQuery.data?.missions || [];
  const feedbackItems = liveFeedbackQuery.data?.feedback || data.aiBrain.feedbackStream.items;

  const provenCount = rules.filter((r) => r.status === "proven_winner").length;
  const testingHypoCount = rules.filter(
    (r) => r.status === "testing" || r.status === "hypothesis"
  ).length;
  const retiredAntiCount = rules.filter(
    (r) => r.status === "retired_fatigued" || r.isAntiPattern
  ).length;

  const submitSwipeNote = () => {
    if (!swipeNote.trim()) return;
    feedbackMutation.mutate(
      {
        entryType: "swipe_file",
        domain: "hook",
        contentText: swipeNote.trim(),
        userNote: "Added via AI Brain Dashboard Lens",
      },
      { onSuccess: () => setSwipeNote("") }
    );
  };

  return (
    <div className={`${compact ? "p-3.5 space-y-3.5" : "p-5 space-y-5"} flex-1`}>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Live SelfMem Playbook Rules */}
        <section
          className={`xl:col-span-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] ${pad} space-y-3`}
        >
          <StudioSectionHeader
            zone="telemetry"
            title="SelfMem Playbook Rules & Lifecycle Changes"
            detail={`${provenCount} proven · ${testingHypoCount} testing/hypo · ${retiredAntiCount} retired/anti`}
            rightSlot={
              <button
                type="button"
                onClick={() => setActiveWorkspace("brain")}
                className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[#E1392B]"
              >
                <Brain className="w-3.5 h-3.5 text-[#E1392B]" />
                <span>Open AI Brain Workspace</span>
              </button>
            }
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {[
              { label: "Total Rules", val: rules.length, cls: "" },
              { label: "Proven Winners", val: provenCount, cls: "text-[#10B981]" },
              { label: "Testing / Hypo", val: testingHypoCount, cls: "text-[#F59E0B]" },
              { label: "Retired / Anti", val: retiredAntiCount, cls: "text-[#E1392B]" },
            ].map((s) => (
              <div
                key={s.label}
                className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              >
                <div className="font-mono text-[10px] text-slate-500 uppercase">{s.label}</div>
                <div className={`font-mono text-lg font-bold tabular-nums ${s.cls}`}>
                  {s.val}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {rules.slice(0, 8).map((rule) => (
              <div
                key={rule.id}
                className="px-3 py-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-start justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <span className="px-1.5 py-0.2 rounded-[2px] bg-[#E1392B]/15 text-[#E1392B] uppercase font-semibold">
                      {rule.domain}
                    </span>
                    <span
                      className={`uppercase font-semibold ${
                        rule.status === "proven_winner"
                          ? "text-[#10B981]"
                          : rule.status === "retired_fatigued" || rule.isAntiPattern
                            ? "text-[#E1392B]"
                            : "text-[#F59E0B]"
                      }`}
                    >
                      {rule.isAntiPattern ? "ANTI-PATTERN" : rule.status}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      conf {(rule.confidenceScore * 100).toFixed(0)}% · n={rule.sampleSize}
                    </span>
                  </div>
                  <div className="font-medium text-[#0B1120] dark:text-[#F8FAFC]">
                    {rule.ruleText}
                  </div>
                </div>
              </div>
            ))}
            {rules.length === 0 && (
              <div className="text-xs text-slate-500 py-5 text-center">
                No SelfMem Playbook rules recorded yet. Open AI Brain & Training to add or distill rules.
              </div>
            )}
          </div>
        </section>

        {/* Local PC LM Studio + Backup Health Card */}
        <section
          className={`rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] ${pad} space-y-3`}
        >
          <StudioSectionHeader
            zone="telemetry"
            title="Local LM Studio & Backup Health"
            detail={systemHealth.activeComputeTier}
            rightSlot={<Cpu className="w-4 h-4 text-[#10B981]" />}
          />

          <div className="space-y-2 text-xs">
            <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between">
              <span className="text-slate-500">LM Studio Endpoint</span>
              <span
                className={`font-mono font-bold ${
                  systemHealth.lmStudioReachable ? "text-[#10B981]" : "text-[#F59E0B]"
                }`}
              >
                {systemHealth.lmStudioReachable ? "ONLINE" : "OFFLINE (FALLBACK READY)"}
              </span>
            </div>
            <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between">
              <span className="text-slate-500">Gemini API Key</span>
              <span
                className={`font-mono font-bold ${
                  systemHealth.geminiKeyConfigured ? "text-[#10B981]" : "text-slate-400"
                }`}
              >
                {systemHealth.geminiKeyConfigured ? "VAULT / ENV READY" : "NOT SET (OFFLINE OK)"}
              </span>
            </div>
            <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between">
              <span className="text-slate-500">Monthly AI Spend</span>
              <span className="font-mono font-bold tabular-nums">
                ${systemHealth.monthlySpendUsd.toFixed(3)} / ${systemHealth.monthlySpendCapUsd}
              </span>
            </div>
            <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between">
              <span className="text-slate-500 inline-flex items-center gap-1">
                <Database className="w-3.5 h-3.5" /> SQLite WAL & Backups
              </span>
              <span className="font-mono font-bold text-[#10B981] tabular-nums">
                {systemHealth.sqliteWalMode ? "WAL ON" : "WAL OFF"} · {systemHealth.backupsCount} snaps
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={backupMutation.isPending}
            onClick={() =>
              backupMutation.mutate({
                jobType: "backup_snapshot",
                payload: { source: "ai-brain-lens" },
              })
            }
            className="w-full h-8 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] hover:border-[#10B981] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <HardDrive className="w-3.5 h-3.5 text-[#10B981]" />
            <span>Queue Local Backup Snapshot</span>
          </button>
        </section>
      </div>

      {/* Live 12-Stage Missions + Swipe File & Feedback Stream */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section
          className={`rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] ${pad} space-y-3`}
        >
          <StudioSectionHeader
            zone="telemetry"
            title="Active 12-Stage Mission Progress"
            detail={`${missions.length} mission(s) in SQLite`}
            rightSlot={
              <button
                type="button"
                onClick={() => setActiveWorkspace("brain")}
                className="text-[11px] font-mono font-semibold text-[#E1392B] hover:underline inline-flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Manage Missions</span>
              </button>
            }
          />
          <div className="space-y-2">
            {missions.slice(0, 6).map((m) => {
              const pct = Math.min(100, Math.round((m.currentStageIndex / 12) * 100));
              return (
                <div
                  key={m.id}
                  className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold truncate">{m.prompt}</span>
                    <span className="font-mono text-[11px] text-[#E1392B] font-bold shrink-0">
                      Stage {m.currentStageIndex}/12 · {m.status}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-[1px] bg-[#E2E8F0] dark:bg-[#080A0F] overflow-hidden">
                    <div className="h-full bg-[#10B981]" style={{ width: `${Math.max(5, pct)}%` }} />
                  </div>
                </div>
              );
            })}
            {missions.length === 0 && (
              <div className="text-xs text-slate-500 py-6 text-center">
                No 12-Stage Missions started yet. Open AI Brain & Training to launch an autonomous mission.
              </div>
            )}
          </div>
        </section>

        <section
          className={`rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] ${pad} space-y-3`}
        >
          <StudioSectionHeader
            zone="action"
            title="Swipe File & Training Feedback Stream"
            detail={`${feedbackItems.length} recent entries`}
          />

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={swipeNote}
              onChange={(e) => setSwipeNote(e.target.value)}
              placeholder="Save a winning hook or Swipe File note..."
              className="flex-1 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs"
            />
            <button
              type="button"
              disabled={feedbackMutation.isPending || !swipeNote.trim()}
              onClick={submitSwipeNote}
              className="h-8 px-3 rounded-xs bg-[#E1392B] text-white text-xs font-semibold hover:bg-[#c83024] inline-flex items-center gap-1 disabled:opacity-50"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
          </div>

          <div className="space-y-1.5 max-h-52 overflow-y-auto">
            {feedbackItems.slice(0, 10).map((item) => (
              <div
                key={item.id}
                className="px-3 py-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs space-y-1"
              >
                <div className="flex items-center justify-between font-mono text-[10px] text-slate-500">
                  <span className="uppercase font-semibold text-[#10B981]">
                    {item.entryType} · {item.domain || "general"}
                  </span>
                  <div className="flex items-center gap-2">
                    {!item.processedIntoRuleId && (
                      <button
                        type="button"
                        disabled={promoteMutation.isPending}
                        onClick={() => promoteMutation.mutate({ feedbackId: item.id })}
                        className="text-[#E1392B] hover:underline inline-flex items-center gap-0.5 font-semibold"
                      >
                        <ArrowUpRight className="w-3 h-3" />
                        <span>Promote</span>
                      </button>
                    )}
                    <span>{item.createdAt.slice(0, 10)}</span>
                  </div>
                </div>
                <div className="text-[#0B1120] dark:text-[#F8FAFC]">{item.contentText}</div>
              </div>
            ))}
            {feedbackItems.length === 0 && (
              <div className="text-xs text-slate-500 py-4 text-center">
                No training feedback logged yet. Rate Copilot responses or add a Swipe File note above.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
