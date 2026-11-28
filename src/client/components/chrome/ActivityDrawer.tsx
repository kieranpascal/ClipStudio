import { Activity, Bell, CheckCircle2, Info, ShieldAlert, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useSystemAudit } from "../../api/system";
import { useDialogA11y } from "../../hooks/useDialogA11y";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";

export function ActivityDrawer() {
  const {
    activityDrawerOpen,
    setActivityDrawerOpen,
    toastHistory,
    clearToastHistory,
    setActiveWorkspace,
    setUiMode,
  } = useUiStore();
  const { user } = useAuthStore();
  const [tab, setTab] = useState<"toasts" | "audit">("toasts");

  const auditQuery = useSystemAudit(activityDrawerOpen && Boolean(user));
  const auditLogs = auditQuery.data?.logs || [];

  useDialogA11y(activityDrawerOpen, () => setActivityDrawerOpen(false));

  if (!activityDrawerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex justify-end"
      onClick={() => setActivityDrawerOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Activity and Notification History"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-white dark:bg-[#151922] border-l border-[#CDD5E0] dark:border-[#252C3B] flex flex-col shadow-2xl"
      >
        <div className="h-12 px-4 border-b border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#E1392B]" />
            <h2 className="font-display text-sm font-bold text-[#0B1120] dark:text-[#F8FAFC]">
              Activity &amp; Notification History
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setActivityDrawerOpen(false)}
            aria-label="Close activity drawer"
            className="p-1 rounded-xs text-slate-500 hover:text-[#0B1120] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2 border-b border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] flex items-center justify-between gap-2">
          <div className="inline-flex rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setTab("toasts")}
              className={`px-2.5 py-1 rounded-[2px] font-semibold ${
                tab === "toasts" ? "bg-[#E1392B] text-white" : "text-slate-500"
              }`}
            >
              Session Toasts ({toastHistory.length}/25)
            </button>
            <button
              type="button"
              onClick={() => setTab("audit")}
              className={`px-2.5 py-1 rounded-[2px] font-semibold ${
                tab === "audit" ? "bg-[#E1392B] text-white" : "text-slate-500"
              }`}
            >
              Audit Ledger ({auditLogs.length})
            </button>
          </div>

          {tab === "toasts" && toastHistory.length > 0 && (
            <button
              type="button"
              onClick={clearToastHistory}
              className="text-[11px] font-mono text-slate-500 hover:text-[#E1392B] inline-flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {tab === "toasts" ? (
            toastHistory.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 space-y-1">
                <Bell className="w-5 h-5 mx-auto opacity-50" />
                <div>No notifications recorded in this session yet.</div>
              </div>
            ) : (
              toastHistory.map((item) => {
                const Icon =
                  item.tone === "emerald"
                    ? CheckCircle2
                    : item.tone === "crimson" || item.tone === "amber"
                      ? ShieldAlert
                      : Info;
                const color =
                  item.tone === "emerald"
                    ? "text-emerald-700 dark:text-[#10B981]"
                    : item.tone === "crimson"
                      ? "text-[#E1392B]"
                      : item.tone === "amber"
                        ? "text-amber-700 dark:text-[#F59E0B]"
                        : "text-sky-500";
                return (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-start gap-2.5"
                  >
                    <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${color}`} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-[#0B1120] dark:text-[#F8FAFC] break-words">
                        {item.title}
                      </div>
                      {item.detail && (
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 break-words">
                          {item.detail}
                        </div>
                      )}
                      <div className="font-mono text-[10px] text-slate-400 mt-1 tabular-nums">
                        {new Date(item.createdAt).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                );
              })
            )
          ) : auditLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No audit log entries yet.
            </div>
          ) : (
            auditLogs.slice(0, 30).map((log) => (
              <div
                key={log.id}
                className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="font-bold text-[#E1392B] uppercase">
                    {log.actor} · {log.action}
                  </span>
                  <span
                    className={
                      log.status === "failed"
                        ? "text-[#E1392B]"
                        : log.status === "awaiting_approval"
                          ? "text-amber-700 dark:text-[#F59E0B]"
                          : "text-emerald-700 dark:text-[#10B981]"
                    }
                  >
                    {log.status}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono truncate">
                  {log.entityType}:{log.entityId}
                </div>
                <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                  {new Date(log.createdAt).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] flex items-center justify-between">
          <span className="font-mono text-[10px] text-slate-500">IMMUTABLE SQLITE LEDGER</span>
          <button
            type="button"
            onClick={() => {
              setUiMode("pro");
              setActiveWorkspace("system", "security");
              setActivityDrawerOpen(false);
            }}
            className="text-[11px] font-semibold text-[#E1392B] hover:underline"
          >
            Open Security &amp; Audit →
          </button>
        </div>
      </div>
    </div>
  );
}
