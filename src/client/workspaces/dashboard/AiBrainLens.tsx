import { Brain, Cpu, Database, HardDrive, MessageSquarePlus, Sparkles } from "lucide-react";
import { useState } from "react";
import type { DashboardSummaryResponse } from "../../../shared/types";
import { useTrainingFeedbackMutation } from "../../api/brain";
import { useEnqueueJobMutation } from "../../api/system";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";

export function AiBrainLens({
  data,
  compact,
}: {
  data: DashboardSummaryResponse;
  compact: boolean;
}) {
  const { playbookSummary, missions, feedbackStream, systemHealth } = data.aiBrain;
  const [swipeNote, setSwipeNote] = useState("");
  const feedbackMutation = useTrainingFeedbackMutation();
  const backupMutation = useEnqueueJobMutation();
  const pad = compact ? "p-3" : "p-4";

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
        {/* Recent SelfMem Playbook Changes */}
        <section
          className={`xl:col-span-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] ${pad} space-y-3`}
        >
          <StudioSectionHeader
            zone="telemetry"
            title="SelfMem Playbook Rules & Lifecycle Changes"
            detail={`${playbookSummary.provenWinners} proven · ${playbookSummary.testing} testing · ${playbookSummary.antiPatterns} anti-patterns`}
            rightSlot={<Brain className="w-4 h-4 text-[#E1392B]" />}
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {[
              { label: "Total Rules", val: playbookSummary.total, cls: "" },
              { label: "Proven Winners", val: playbookSummary.provenWinners, cls: "text-[#10B981]" },
              { label: "Testing / Hypo", val: playbookSummary.testing + playbookSummary.hypotheses, cls: "text-[#F59E0B]" },
              { label: "Retired / Anti", val: playbookSummary.retired + playbookSummary.antiPatterns, cls: "text-[#E1392B]" },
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
            {playbookSummary.recentChanges.map((rule) => (
              <div
                key={rule.id}
                className="px-3 py-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-start justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px]">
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
            {playbookSummary.recentChanges.length === 0 && (
              <div className="text-xs text-slate-500 py-5 text-center">
                No SelfMem Playbook rules recorded yet.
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

      {/* 12-Stage Missions + Swipe File & Feedback Stream */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section
          className={`rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] ${pad} space-y-3`}
        >
          <StudioSectionHeader
            zone="telemetry"
            title="Active 12-Stage Mission Progress"
            detail={`${missions.length} mission(s) in SQLite`}
            rightSlot={<Sparkles className="w-4 h-4 text-[#F59E0B]" />}
          />
          <div className="space-y-2">
            {missions.map((m) => {
              const pct = Math.min(100, Math.round((m.currentStageIndex / m.totalStages) * 100));
              return (
                <div
                  key={m.id}
                  className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold truncate">{m.prompt}</span>
                    <span className="font-mono text-[11px] text-[#E1392B] font-bold shrink-0">
                      Stage {m.currentStageIndex}/{m.totalStages}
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
                No 12-Stage Missions started yet (Phase 3 activates the autonomous mission runner).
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
            detail={`${feedbackStream.items.length} recent entries`}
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
            {feedbackStream.items.map((item) => (
              <div
                key={item.id}
                className="px-3 py-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs space-y-0.5"
              >
                <div className="flex items-center justify-between font-mono text-[10px] text-slate-500">
                  <span className="uppercase font-semibold text-[#10B981]">
                    {item.entryType} · {item.domain || "general"}
                  </span>
                  <span>{item.createdAt.slice(0, 10)}</span>
                </div>
                <div className="text-[#0B1120] dark:text-[#F8FAFC]">{item.contentText}</div>
              </div>
            ))}
            {feedbackStream.items.length === 0 && (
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
