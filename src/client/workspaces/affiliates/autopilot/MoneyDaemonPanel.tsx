import { Bot, Loader2, Play, Save } from "lucide-react";
import { useEffect, useState } from "react";
import type { MoneyDaemonAutonomyLevel, MoneyDaemonCadence } from "../../../../shared/types";
import {
  useDaemonConfigQuery,
  useDaemonRunsQuery,
  useRunDaemonNowMutation,
  useUpdateDaemonConfigMutation,
} from "../../../api/revenue";
import { StudioSectionHeader } from "../../../components/chrome/StudioChrome";
import { useUiStore } from "../../../stores/uiStore";

export function MoneyDaemonPanel() {
  const { pushToast } = useUiStore();
  const cfgQuery = useDaemonConfigQuery();
  const runsQuery = useDaemonRunsQuery();
  const updateCfg = useUpdateDaemonConfigMutation();
  const runNow = useRunDaemonNowMutation();

  const cfg = cfgQuery.data?.config;
  const runs = runsQuery.data?.runs || [];

  const [enabled, setEnabled] = useState(false);
  const [cadence, setCadence] = useState<MoneyDaemonCadence>("daily");
  const [maxDailyRuns, setMaxDailyRuns] = useState(3);
  const [dailyCapUsd, setDailyCapUsd] = useState(2);
  const [minEvUsd, setMinEvUsd] = useState(15);
  const [autonomyLevel, setAutonomyLevel] = useState<MoneyDaemonAutonomyLevel>("draft_and_ask");

  useEffect(() => {
    if (!cfg) return;
    setEnabled(cfg.enabled);
    setCadence(cfg.cadence);
    setMaxDailyRuns(cfg.maxDailyRuns);
    setDailyCapUsd(cfg.dailyCloudSpendCapUsd);
    setMinEvUsd(cfg.minEvThresholdUsd);
    setAutonomyLevel(cfg.autonomyLevel);
  }, [cfg]);

  return (
    <div className="space-y-4">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Scheduled Autonomous Money Daemon Policy"
          detail="SQLite job 'money_daemon_cycle' · Drafts assets & creates ASK gates for live actions"
          rightSlot={
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={updateCfg.isPending}
                onClick={async () => {
                  await updateCfg.mutateAsync({
                    enabled,
                    cadence,
                    maxDailyRuns,
                    dailyCloudSpendCapUsd: dailyCapUsd,
                    minEvThresholdUsd: minEvUsd,
                    autonomyLevel,
                  });
                  pushToast({
                    title: "Money Daemon Policy Saved",
                    detail: `Enabled=${enabled} · Cadence=${cadence}`,
                    tone: "emerald",
                  });
                }}
                className="h-7 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <Save className="w-3 h-3 text-[#10B981]" />
                <span>Save Policy</span>
              </button>
              <button
                type="button"
                disabled={runNow.isPending}
                onClick={async () => {
                  const res = await runNow.mutateAsync({ forceThresholdOverride: true });
                  pushToast({
                    title: "Money Daemon Cycle Completed",
                    detail: res.run.summary,
                    tone: res.run.status === "completed" ? "emerald" : "amber",
                  });
                }}
                className="h-7 px-3 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold inline-flex items-center gap-1"
              >
                {runNow.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Play className="w-3 h-3" />
                )}
                <span>Run Daemon Cycle Now</span>
              </button>
            </div>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <label className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center gap-2">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="accent-[#10B981]"
            />
            <span className="font-semibold">Daemon Enabled</span>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10px] text-slate-500">CADENCE</span>
            <select
              value={cadence}
              onChange={(e) => setCadence(e.target.value as MoneyDaemonCadence)}
              className="w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            >
              <option value="hourly">Hourly</option>
              <option value="every_6h">Every 6 Hours</option>
              <option value="daily">Daily</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10px] text-slate-500">AUTONOMY</span>
            <select
              value={autonomyLevel}
              onChange={(e) => setAutonomyLevel(e.target.value as MoneyDaemonAutonomyLevel)}
              className="w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            >
              <option value="draft_and_ask">Draft &amp; ASK</option>
              <option value="auto_safe_stages">Auto Safe Stages</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10px] text-slate-500">MAX RUNS / DAY</span>
            <input
              type="number"
              value={maxDailyRuns}
              onChange={(e) => setMaxDailyRuns(Number(e.target.value))}
              className="w-full h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10px] text-slate-500">CLOUD CAP ($/DAY)</span>
            <input
              type="number"
              step="0.5"
              value={dailyCapUsd}
              onChange={(e) => setDailyCapUsd(Number(e.target.value))}
              className="w-full h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10px] text-slate-500">MIN EV ($)</span>
            <input
              type="number"
              value={minEvUsd}
              onChange={(e) => setMinEvUsd(Number(e.target.value))}
              className="w-full h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </label>
        </div>
      </section>

      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Daemon Run Ledger (daemon_runs)"
          detail={`${runs.length} recorded cycles`}
        />
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {runs.length === 0 ? (
            <div className="p-4 text-xs text-slate-500 flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#10B981]" />
              <span>No Money Daemon cycles run yet. Click &ldquo;Run Daemon Cycle Now&rdquo; above.</span>
            </div>
          ) : (
            runs.map((r) => (
              <div
                key={r.id}
                className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="font-bold text-[#10B981]">
                    {r.id} · {r.status.toUpperCase()} ({r.triggerSource})
                  </span>
                  <span className="text-slate-500">
                    Persona {r.personaScore ?? "—"} · Compliance {r.complianceScore ?? "—"} · {r.createdAt.slice(0, 19)}
                  </span>
                </div>
                <div className="text-slate-700 dark:text-slate-200">{r.summary}</div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
