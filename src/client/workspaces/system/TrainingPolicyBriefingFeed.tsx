import { ArrowRight, FileText, ShieldAlert } from "lucide-react";
import type { IntelligenceBriefingRecord, PolicyRadarAlertRecord } from "../../../shared/types";
import { useUiStore } from "../../stores/uiStore";

export function TrainingPolicyBriefingFeed({
  alerts,
  latestBriefing,
}: {
  alerts: PolicyRadarAlertRecord[];
  latestBriefing: IntelligenceBriefingRecord | null;
}) {
  const { setActiveWorkspace, setUiMode } = useUiStore();

  return (
    <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#1E2432] grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
      <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-bold text-[#F59E0B] inline-flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>LIVE POLICY RADAR ALERTS ({alerts.length})</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setUiMode("pro");
              setActiveWorkspace("brain", "learning");
            }}
            className="font-mono text-[10px] text-[#E1392B] hover:underline inline-flex items-center gap-1"
          >
            <span>Open Policy Radar</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        {alerts.length === 0 ? (
          <div className="text-[11px] text-slate-500">
            Scan Policy Radar in AI Brain to sync live platform monetization shifts here.
          </div>
        ) : (
          <div className="space-y-1.5">
            {alerts.slice(0, 3).map((a) => (
              <div key={a.id} className="text-[11px] flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-mono text-[10px] text-[#E1392B] mr-1">[{a.platform}]</span>
                  <span className="font-medium">{a.title}</span>
                </div>
                <span className="font-mono text-[10px] text-[#10B981] shrink-0">{a.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-bold text-sky-400 inline-flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" />
            <span>LATEST INTELLIGENCE BRIEFING</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setUiMode("pro");
              setActiveWorkspace("brain", "learning");
            }}
            className="font-mono text-[10px] text-[#E1392B] hover:underline inline-flex items-center gap-1"
          >
            <span>Open Briefings</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        {latestBriefing ? (
          <div className="space-y-1">
            <div className="font-semibold text-[11px]">{latestBriefing.title}</div>
            <div className="font-mono text-[10px] text-[#10B981] truncate">
              {latestBriefing.exportPath}
            </div>
          </div>
        ) : (
          <div className="text-[11px] text-slate-500">
            Generate a Daily/Weekly Intelligence Briefing in AI Brain to sync executive digests here.
          </div>
        )}
      </div>
    </div>
  );
}
