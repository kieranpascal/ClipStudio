import { Keyboard, X } from "lucide-react";
import { useSystemConfig, useSystemStats } from "../../api/system";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";
import { useDialogA11y } from "../../hooks/useDialogA11y";

export function SettingsHotkeysModal() {
  const { settingsModalOpen, setSettingsModalOpen } = useUiStore();
  const { user } = useAuthStore();
  const configQuery = useSystemConfig(settingsModalOpen && Boolean(user));
  const statsQuery = useSystemStats(settingsModalOpen && Boolean(user));

  useDialogA11y(settingsModalOpen, () => setSettingsModalOpen(false));

  if (!settingsModalOpen) return null;

  const hotkeys = (configQuery.data?.config?.hotkeys || {}) as Record<string, string>;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={() => setSettingsModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Studio Hotkeys and Runtime Diagnostics"
        className="w-full max-w-lg rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#E1392B]" />
            <h3 className="font-display text-sm font-bold text-[#0B1120] dark:text-[#F8FAFC]">
              Studio Hotkeys &amp; Runtime Diagnostics
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setSettingsModalOpen(false)}
            aria-label="Close Settings and Hotkeys modal"
            className="p-1 text-slate-400 hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {statsQuery.data && (
            <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs font-mono space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">SQLite Journal Mode:</span>
                <span className="text-[#10B981] font-semibold">
                  {statsQuery.data.sqliteWalMode ? "WAL (Active)" : "Non-WAL"}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">DB Path:</span>
                <span className="text-[#0B1120] dark:text-[#F8FAFC] truncate">
                  {statsQuery.data.dbPath}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Job Scheduler:</span>
                <span className="text-[#0B1120] dark:text-[#F8FAFC]">
                  {statsQuery.data.scheduler.running ? "Running" : "Stopped"} ({statsQuery.data.scheduler.schedules.length} tasks)
                </span>
              </div>
            </div>
          )}

          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-500 mb-2">
              Imported NLE &amp; Global Hotkeys
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-64 overflow-y-auto">
              <div className="px-2.5 py-1.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300">Command Launcher</span>
                <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded-[2px] bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B]">
                  Ctrl/Cmd+K
                </kbd>
              </div>
              <div className="px-2.5 py-1.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300">AI Copilot Drawer</span>
                <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded-[2px] bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B]">
                  Ctrl/Cmd+J
                </kbd>
              </div>
              {Object.entries(hotkeys).map(([action, shortcut]) => (
                <div
                  key={action}
                  className="px-2.5 py-1.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between text-xs"
                >
                  <span className="text-slate-600 dark:text-slate-300 truncate">{action}</span>
                  <kbd className="font-mono text-[11px] px-1.5 py-0.5 rounded-[2px] bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B]">
                    {shortcut}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
