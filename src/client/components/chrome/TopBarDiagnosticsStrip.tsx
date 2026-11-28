import {
  Activity,
  Bell,
  Check,
  Cpu,
  Database,
  Mail,
  ShieldAlert,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useResolveApprovalMutation } from "../../api/brain";
import { useSystemDiagnosticsQuery } from "../../api/systemPhase9a";
import { useDialogA11y } from "../../hooks/useDialogA11y";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function TopBarDiagnosticsStrip() {
  const { user } = useAuthStore();
  const { toastHistory, setActivityDrawerOpen, pushToast } = useUiStore();
  const diagQuery = useSystemDiagnosticsQuery(Boolean(user));
  const resolveMut = useResolveApprovalMutation();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const diag = diagQuery.data;
  const pending = diag?.pendingApprovals || [];
  const totalJobs = (diag?.activeJobsCount || 0) + (diag?.queuedJobsCount || 0);

  useDialogA11y(popoverOpen, () => setPopoverOpen(false));

  useEffect(() => {
    if (!popoverOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    window.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("mousedown", onClickOutside);
    };
  }, [popoverOpen]);

  if (!user) return null;

  return (
    <div className="flex items-center gap-1.5 min-w-0" role="status" aria-live="polite">
      {/* Live Diagnostics Strip (responsive on 1280+) */}
      {diag && (
        <div className="hidden xl:flex items-center gap-1.5 px-2 h-8 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[10px] tabular-nums">
          <span
            className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300"
            title={`SQLite WAL=${diag.sqliteWalMode} (${diag.dbPath})`}
          >
            <Database className="w-3 h-3 text-emerald-700 dark:text-[#10B981]" />
            <span>{diag.sqliteWalMode ? "WAL" : "DB"} {formatBytes(diag.dbSizeBytes)}</span>
          </span>

          <span className="text-slate-300 dark:text-slate-700">·</span>

          <span
            className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300"
            title={`FFmpeg encoder: ${diag.activeEncoder}`}
          >
            <Cpu className="w-3 h-3 text-sky-500" />
            <span>{diag.activeEncoder}</span>
          </span>

          <span className="text-slate-300 dark:text-slate-700">·</span>

          <span
            className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300"
            title={`LM Studio: ${diag.lmStudioEndpoint}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                diag.lmStudioReachable ? "bg-[#10B981]" : "bg-slate-400"
              }`}
            />
            <span>LM</span>
          </span>

          <span className="text-slate-300 dark:text-slate-700">·</span>

          <span
            className={`px-1.5 py-0.2 rounded-[2px] font-bold inline-flex items-center gap-1 ${
              diag.emailTransportMode === "LIVE"
                ? "bg-[#F59E0B]/20 text-amber-700 dark:text-[#F59E0B]"
                : "bg-[#10B981]/15 text-emerald-700 dark:text-[#10B981]"
            }`}
            title={`Email transport: ${diag.emailProvider} (${diag.emailTransportMode})`}
          >
            <Mail className="w-2.5 h-2.5" />
            <span>{diag.emailTransportMode}</span>
          </span>

          {totalJobs > 0 && (
            <>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="inline-flex items-center gap-1 text-[#E1392B] font-semibold">
                <Activity className="w-3 h-3 animate-pulse" />
                <span>{totalJobs}Q</span>
              </span>
            </>
          )}
        </div>
      )}

      {/* Pending ASK Approvals Quick-Resolve Popover */}
      <div className="relative" ref={popoverRef}>
        <button
          type="button"
          onClick={() => setPopoverOpen((v) => !v)}
          aria-label={`Pending ASK approvals (${pending.length})`}
          aria-expanded={popoverOpen}
          className={`h-8 px-2 rounded-xs border text-[11px] font-mono font-semibold inline-flex items-center gap-1 transition-colors ${
            pending.length > 0
              ? "border-[#F59E0B]/60 bg-[#F59E0B]/15 text-amber-800 dark:text-[#F59E0B]"
              : "border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-slate-500"
          }`}
          title="Quick-resolve Pending ASK Approval Gates"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span className="tabular-nums">{pending.length} ASK</span>
        </button>

        {popoverOpen && (
          <div
            role="dialog"
            aria-label="Pending ASK Approvals"
            className="absolute right-0 mt-1.5 w-80 max-w-[90vw] rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] shadow-2xl z-50 overflow-hidden"
          >
            <div className="px-3 py-2 border-b border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase text-amber-700 dark:text-[#F59E0B]">
                Pending ASK Gates ({pending.length})
              </span>
              <button
                type="button"
                onClick={() => setPopoverOpen(false)}
                aria-label="Close approvals popover"
                className="p-0.5 text-slate-400 hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#252C3B]">
              {pending.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  All ASK gates are resolved.
                </div>
              ) : (
                pending.map((gate) => (
                  <div key={gate.id} className="p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="font-bold text-[#E1392B] truncate">{gate.toolName}</span>
                      <span className="text-slate-400 shrink-0">${gate.estCostUsd.toFixed(2)}</span>
                    </div>
                    <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                      {gate.previewSummary}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={resolveMut.isPending}
                        onClick={async () => {
                          await resolveMut.mutateAsync({ gateId: gate.id, action: "approve" });
                          pushToast({
                            title: `Approved ${gate.toolName}`,
                            detail: gate.previewSummary,
                            tone: "emerald",
                          });
                        }}
                        className="h-7 px-2.5 rounded-xs bg-[#10B981] text-[#080A0F] font-semibold text-[11px] inline-flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={resolveMut.isPending}
                        onClick={async () => {
                          await resolveMut.mutateAsync({ gateId: gate.id, action: "reject" });
                          pushToast({
                            title: `Rejected ${gate.toolName}`,
                            tone: "amber",
                          });
                        }}
                        className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-semibold inline-flex items-center gap-1 hover:text-[#E1392B]"
                      >
                        <X className="w-3 h-3" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Activity & Toast History Drawer Trigger */}
      <button
        type="button"
        onClick={() => setActivityDrawerOpen(true)}
        aria-label="Open activity and notification history"
        className="relative h-8 w-8 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-slate-600 dark:text-slate-300 flex items-center justify-center hover:text-[#0B1120] dark:hover:text-white"
        title="Activity & Toast History"
      >
        <Bell className="w-3.5 h-3.5" />
        {toastHistory.length > 0 && (
          <span className="absolute -top-1 -right-1 px-1 min-w-[14px] h-3.5 rounded-full bg-[#E1392B] text-white font-mono text-[9px] font-bold flex items-center justify-center tabular-nums">
            {toastHistory.length}
          </span>
        )}
      </button>
    </div>
  );
}
