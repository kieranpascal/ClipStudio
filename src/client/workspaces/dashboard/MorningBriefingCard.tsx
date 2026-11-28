import { Briefcase, Clock, Loader2, RefreshCw, TrendingUp } from "lucide-react";
import { useMorningBriefingQuery } from "../../api/apexIntel";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";

const TAG_STYLE: Record<string, string> = {
  scale_up: "bg-emerald-500/15 text-emerald-700 dark:text-[#10B981] border-emerald-500/30",
  hold: "bg-amber-500/15 text-amber-700 dark:text-[#F59E0B] border-amber-500/30",
  cut_dead_weight: "bg-[#E1392B]/15 text-[#E1392B] border-[#E1392B]/30",
};

const TAG_LABEL: Record<string, string> = {
  scale_up: "SCALE UP",
  hold: "HOLD",
  cut_dead_weight: "CUT DEAD WEIGHT",
};

export function MorningBriefingCard({ compact }: { compact: boolean }) {
  const briefingQuery = useMorningBriefingQuery();
  const data = briefingQuery.data;
  const pad = compact ? "p-3" : "p-4";

  return (
    <section
      className={`rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] ${pad} space-y-3`}
    >
      <StudioSectionHeader
        zone="telemetry"
        title="60-Second Morning CEO Briefing & Portfolio Capital Allocator"
        detail={
          data
            ? `${data.pendingAskApprovalsCount} ASK gates · ${data.watchdogAlertsCount} watchdog alerts · Top ${data.topEvPlays.length} EV plays`
            : "Synthesizing SQLite executive state..."
        }
        rightSlot={
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-xs bg-[#10B981]/10 text-emerald-700 dark:text-[#10B981] font-mono text-[10px] font-semibold inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>{data?.readTimeSec ?? 60}s BRIEF</span>
            </span>
            <button
              type="button"
              onClick={() => void briefingQuery.refetch()}
              disabled={briefingQuery.isFetching}
              className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[#E1392B]"
            >
              {briefingQuery.isFetching ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      {data ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 text-xs">
          {/* Executive Summary + Action Bullets */}
          <div className="xl:col-span-5 p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#E1392B]">
              <Briefcase className="w-3.5 h-3.5" />
              <span>CEO EXECUTIVE BRIEF</span>
            </div>
            <p className="font-semibold text-[#0B1120] dark:text-[#F8FAFC] leading-snug">
              {data.headline}
            </p>
            <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
              {data.actionBullets.map((b, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="font-mono text-[#10B981] font-bold">›</span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            <div className="pt-1 font-mono text-[10px] text-slate-500 truncate">
              Daemon: {data.daemonSummary}
            </div>
          </div>

          {/* Portfolio Capital Allocation Matrix */}
          <div className="xl:col-span-7 p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2 overflow-x-auto">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold text-emerald-700 dark:text-[#10B981] inline-flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>PORTFOLIO CAPITAL ALLOCATOR ($/PRODUCTION HOUR · SQLITE REAL)</span>
              </span>
            </div>

            <div className="space-y-1.5">
              {data.portfolioAllocations.slice(0, 5).map((row) => (
                <div
                  key={row.niche}
                  className="p-2 rounded-xs border border-[#E2E8F0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold uppercase text-[#0B1120] dark:text-[#F8FAFC]">
                        {row.niche}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-[2px] border font-mono text-[9px] font-bold ${
                          TAG_STYLE[row.allocationTag] || TAG_STYLE.hold
                        }`}
                      >
                        {TAG_LABEL[row.allocationTag] || "HOLD"}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 truncate max-w-md">
                      {row.rationale}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums shrink-0">
                    <span className="text-slate-500">
                      {row.clipsProduced} clips · {row.estProductionHours}h
                    </span>
                    <span className="font-bold text-emerald-700 dark:text-[#10B981]">
                      ${row.netDollarsPerHour.toFixed(2)}/hr
                    </span>
                    <span className="text-slate-400 text-[10px]">
                      (EV ${row.evPotentialPerHourUsd.toFixed(0)}/hr)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="py-4 text-xs font-mono text-slate-500">
          Loading Morning CEO Briefing...
        </div>
      )}
    </section>
  );
}
