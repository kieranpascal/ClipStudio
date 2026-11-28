import {
  Activity,
  AlertTriangle,
  Check,
  Flame,
  ShieldAlert,
  TrendingUp,
  X,
} from "lucide-react";
import type { DashboardSummaryResponse } from "../../../shared/types";
import { useResolveApprovalMutation } from "../../api/brain";
import {
  StudioKpiStrip,
  StudioSectionHeader,
} from "../../components/chrome/StudioChrome";
import { useCopilotStore } from "../../stores/copilotStore";
import { useUiStore } from "../../stores/uiStore";
import { DaemonStatusCard } from "./DaemonStatusCard";
import { MorningBriefingCard } from "./MorningBriefingCard";

interface ExecutiveCommandLensProps {
  data: DashboardSummaryResponse;
  compact: boolean;
}

export function ExecutiveCommandLens({ data, compact }: ExecutiveCommandLensProps) {
  const { setActiveWorkspace, setSelectedEntity } = useUiStore();
  const { setOpen: setCopilotOpen, updateApprovalGateInMessages } = useCopilotStore();
  const resolveMutation = useResolveApprovalMutation();

  const { kpis, actionInbox, todaysPulse } = data.command;
  const pad = compact ? "p-3" : "p-4";

  const handleResolveGate = (gateId: string, action: "approve" | "reject") => {
    resolveMutation.mutate(
      { gateId, action },
      {
        onSuccess: (res) => {
          updateApprovalGateInMessages(res.gate);
        },
      }
    );
  };

  return (
    <div className="flex-1 flex flex-col">
      <StudioKpiStrip items={kpis} />

      <div className={`${compact ? "p-3.5 space-y-3.5" : "p-5 space-y-5"} flex-1`}>
        <MorningBriefingCard compact={compact} />
        <DaemonStatusCard compact={compact} />
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          {/* Action Inbox: ASK Gates + ROI Surges + Rival Triggers + Sponsor Burn */}
          <section
            className={`xl:col-span-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] ${pad} space-y-3`}
          >
            <StudioSectionHeader
              zone="action"
              title="Unified Action Inbox"
              detail={`${actionInbox.pendingApprovals.length} pending ASK gates · ${actionInbox.roiSurges.length} surges · ${actionInbox.rivalTriggers.length} rival triggers`}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setCopilotOpen(true)}
                  className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[11px] font-semibold hover:border-[#E1392B]"
                >
                  Open Copilot (⌘J)
                </button>
              }
            />

            {/* Pending ASK Gates */}
            {actionInbox.pendingApprovals.length > 0 && (
              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#F59E0B] font-semibold flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>ASK Approval Gates Awaiting Human Sign-Off</span>
                </div>
                {actionInbox.pendingApprovals.map((gate) => (
                  <div
                    key={gate.id}
                    className="p-3 rounded-xs border border-[#F59E0B]/40 bg-amber-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#0B1120] dark:text-[#F8FAFC]">
                          {gate.toolName}
                        </span>
                        <span className="px-1.5 py-0.5 rounded-[2px] bg-[#E1392B]/15 text-[#E1392B] font-mono text-[10px] font-semibold">
                          ASK · ${gate.estCostUsd.toFixed(2)} est
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                        {gate.previewSummary}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={resolveMutation.isPending}
                        onClick={() => handleResolveGate(gate.id, "approve")}
                        className="h-7 px-2.5 rounded-xs bg-[#10B981] text-[#080A0F] text-[11px] font-bold hover:opacity-90 inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <Check className="w-3 h-3" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={resolveMutation.isPending}
                        onClick={() => handleResolveGate(gate.id, "reject")}
                        className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-[#E1392B] hover:text-[#E1392B] inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <X className="w-3 h-3" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ROI Surges, Rival Triggers & Sponsor Burn */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {actionInbox.roiSurges.map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => {
                    if (alert.entityId && alert.entityType) {
                      setSelectedEntity({
                        id: alert.entityId,
                        type: alert.entityType,
                        label: alert.title,
                      });
                    }
                  }}
                  className="p-2.5 rounded-xs border border-emerald-500/30 bg-emerald-500/5 text-left hover:border-[#10B981] transition-colors space-y-1"
                >
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#10B981]">
                    <TrendingUp className="w-3.5 h-3.5" />
                    <span>+15% ROI / OUTLIER SURGE</span>
                  </div>
                  <div className="text-xs font-semibold text-[#0B1120] dark:text-[#F8FAFC] truncate">
                    {alert.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {alert.detail}
                  </div>
                </button>
              ))}

              {actionInbox.rivalTriggers.map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => setActiveWorkspace("research")}
                  className="p-2.5 rounded-xs border border-amber-500/30 bg-amber-500/5 text-left hover:border-[#F59E0B] transition-colors space-y-1"
                >
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#F59E0B]">
                    <Flame className="w-3.5 h-3.5" />
                    <span>RIVAL TRIGGER</span>
                  </div>
                  <div className="text-xs font-semibold text-[#0B1120] dark:text-[#F8FAFC] truncate">
                    {alert.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {alert.detail}
                  </div>
                </button>
              ))}

              {actionInbox.sponsorBurnAlerts.map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => setActiveWorkspace("affiliates")}
                  className="p-2.5 rounded-xs border border-[#E1392B]/35 bg-[#E1392B]/5 text-left hover:border-[#E1392B] transition-colors space-y-1"
                >
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#E1392B]">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>SPONSOR BURN ALERT</span>
                  </div>
                  <div className="text-xs font-semibold text-[#0B1120] dark:text-[#F8FAFC] truncate">
                    {alert.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {alert.detail}
                  </div>
                </button>
              ))}
            </div>

            {actionInbox.pendingApprovals.length === 0 &&
              actionInbox.roiSurges.length === 0 &&
              actionInbox.rivalTriggers.length === 0 &&
              actionInbox.sponsorBurnAlerts.length === 0 && (
                <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Action Inbox clear — no pending ASK approvals, rival triggers, or sponsor burn alerts.
                </div>
              )}
          </section>

          {/* Today's Content & Funnel Pulse */}
          <section
            className={`rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] ${pad} space-y-3`}
          >
            <StudioSectionHeader
              zone="telemetry"
              title="Today's Content & Funnel Pulse"
              detail={data.isSimulatedForecast ? "Forecast Overlay" : "SQLite Live"}
            />

            <div className="space-y-2 text-xs">
              {[
                { label: "Clips Updated Today", val: todaysPulse.clipsUpdatedToday, tone: "text-[#0B1120] dark:text-[#F8FAFC]" },
                { label: "Ready / Scheduled / Live", val: `${todaysPulse.readyCount} / ${todaysPulse.scheduledCount} / ${todaysPulse.publishedCount}`, tone: "text-[#10B981]" },
                { label: "Drafts In Queue", val: todaysPulse.draftsCount, tone: "text-slate-500" },
                { label: "Active Research Signals", val: todaysPulse.activeSignals, tone: "text-sky-500" },
                { label: "/go Link Clicks", val: todaysPulse.linkClicks, tone: "text-[#0B1120] dark:text-[#F8FAFC]" },
                { label: "/lp Bridge Views", val: todaysPulse.lpViews, tone: "text-[#0B1120] dark:text-[#F8FAFC]" },
                { label: "Captured Opt-Ins", val: todaysPulse.optins, tone: "text-[#10B981]" },
                { label: "Email Deliveries Logged", val: todaysPulse.emailDeliveries, tone: "text-slate-500" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="px-2.5 py-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2"
                >
                  <span className="text-slate-600 dark:text-slate-400">{row.label}</span>
                  <span className={`font-mono font-bold tabular-nums ${row.tone}`}>
                    {row.val}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-1 flex items-center gap-1.5 text-[11px] font-mono text-slate-500">
              <Activity className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Snapshot: {data.generatedAt.slice(11, 19)} UTC</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
