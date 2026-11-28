import { Bot, Loader2, Play, Sparkles, Zap } from "lucide-react";
import {
  useDaemonConfigQuery,
  useDaemonRunsQuery,
  useRunDaemonNowMutation,
} from "../../api/revenue";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function DaemonStatusCard({ compact }: { compact: boolean }) {
  const { setActiveWorkspace, setActiveSubView, pushToast } = useUiStore();
  const cfgQuery = useDaemonConfigQuery();
  const runsQuery = useDaemonRunsQuery();
  const runNow = useRunDaemonNowMutation();

  const cfg = cfgQuery.data?.config;
  const latestRun = runsQuery.data?.runs?.[0];
  const pad = compact ? "p-3" : "p-4";

  return (
    <section
      className={`rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] ${pad} space-y-3`}
    >
      <StudioSectionHeader
        zone="action"
        title="Autonomous Money Daemon & Wizards"
        detail={
          cfg
            ? `${cfg.enabled ? "ACTIVE" : "STANDBY"} · ${cfg.cadence} · $${cfg.minEvThresholdUsd} min EV · $${cfg.dailyCloudSpendCapUsd}/day cap`
            : "Loading daemon telemetry..."
        }
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveWorkspace("affiliates");
                setActiveSubView("autopilot");
              }}
              className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[11px] font-semibold hover:border-[#10B981] inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Launch Money Wizards</span>
            </button>
            <button
              type="button"
              disabled={runNow.isPending}
              onClick={async () => {
                const res = await runNow.mutateAsync({ forceThresholdOverride: true });
                pushToast({
                  title: "Money Daemon Cycle Executed",
                  detail: res.run.summary,
                  tone: res.run.status === "completed" ? "emerald" : "amber",
                });
              }}
              className="h-7 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {runNow.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>Run Cycle Now</span>
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
        <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <Bot className="w-3.5 h-3.5 text-[#10B981]" />
            <span>Daemon Mode</span>
          </span>
          <span
            className={`font-mono font-bold text-[11px] ${
              cfg?.enabled ? "text-[#10B981]" : "text-amber-500"
            }`}
          >
            {cfg?.enabled ? "SCHEDULED ON" : "MANUAL / DRAFT+ASK"}
          </span>
        </div>

        <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <Zap className="w-3.5 h-3.5 text-[#E1392B]" />
            <span>Autonomy Gate</span>
          </span>
          <span className="font-mono font-semibold text-[11px]">
            {cfg?.autonomyLevel || "draft_and_ask"}
          </span>
        </div>

        <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2">
          <span className="text-slate-500 shrink-0">Last Cycle</span>
          <span className="font-mono text-[11px] truncate text-right">
            {latestRun ? `${latestRun.status} · ${latestRun.createdAt.slice(11, 19)}` : "No runs yet"}
          </span>
        </div>
      </div>

      {latestRun && (
        <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono truncate">
          Latest: {latestRun.summary}
        </div>
      )}
    </section>
  );
}
