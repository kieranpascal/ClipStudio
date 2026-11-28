import {
  Activity,
  Brain,
  FlaskConical,
  LayoutDashboard,
  Link2,
  Radar,
  Scissors,
  Send,
  Settings,
  Sparkles,
} from "lucide-react";
import type { ComponentType } from "react";
import type { WorkspaceId } from "../../../shared/types";
import { useUpdatePreferencesMutation } from "../../api/auth";
import { WORKSPACES } from "../../config/workspaces";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";

const WORKSPACE_ICONS: Record<WorkspaceId, ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  research: Radar,
  studio: Scissors,
  "media-lab": Sparkles,
  affiliates: Link2,
  experiments: FlaskConical,
  publish: Send,
  brain: Brain,
  system: Settings,
};

export function DualRailSidebar() {
  const { activeWorkspace, setActiveWorkspace, uiMode, setUiMode } = useUiStore();
  const { user } = useAuthStore();
  const updatePrefs = useUpdatePreferencesMutation();
  const visibleWorkspaces =
    uiMode === "simple" ? WORKSPACES.filter((w) => w.inSimpleMode) : WORKSPACES;

  const handleSetUiMode = (nextMode: "simple" | "pro") => {
    setUiMode(nextMode);
    if (nextMode === "simple" && !WORKSPACES.find((w) => w.id === activeWorkspace)?.inSimpleMode) {
      setActiveWorkspace("dashboard");
    }
    if (user) {
      updatePrefs.mutate({ uiMode: nextMode });
    }
  };

  return (
    <aside className="hidden md:flex shrink-0 border-r border-[#CDD5E0] dark:border-[#252C3B] bg-[#E6EAF0] dark:bg-[#080A0F]">
      {/* Left Tally Icon Rail */}
      <div className="w-12 flex flex-col items-center py-3 gap-1.5 border-r border-[#CDD5E0] dark:border-[#1C222F]">
        <div
          className="w-8 h-8 rounded-xs bg-[#E1392B] text-white flex items-center justify-center font-display font-extrabold text-sm tracking-tight mb-2"
          title="ClipStudio V2"
        >
          CS
        </div>

        {visibleWorkspaces.map((ws) => {
          const Icon = WORKSPACE_ICONS[ws.id];
          const active = activeWorkspace === ws.id;
          return (
            <button
              key={ws.id}
              type="button"
              onClick={() => setActiveWorkspace(ws.id)}
              title={ws.label}
              aria-label={`Open ${ws.label} workspace`}
              aria-current={active ? "page" : undefined}
              className={`relative w-9 h-9 rounded-xs flex items-center justify-center transition-colors ${
                active
                  ? "bg-white dark:bg-[#151922] text-[#E1392B] shadow-xs"
                  : "text-slate-500 dark:text-slate-400 hover:text-[#0B1120] dark:hover:text-slate-100 hover:bg-white/60 dark:hover:bg-[#151922]/60"
              }`}
            >
              {active && (
                <span
                  className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] bg-[#E1392B] rounded-r"
                  aria-hidden="true"
                />
              )}
              <Icon className="w-4 h-4" />
            </button>
          );
        })}

        <div className="mt-auto pt-3 flex flex-col items-center gap-1.5">
          <span
            className="w-2 h-2 rounded-full bg-[#10B981]"
            title="SQLite WAL Online"
          />
          <Activity className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
        </div>
      </div>

      {/* Right Workspace Label Rail */}
      <div className="w-56 flex flex-col bg-[#EDF0F5] dark:bg-[#0E1117]">
        <div className="h-12 px-3.5 border-b border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between">
          <div>
            <div className="font-display text-sm font-bold text-[#0B1120] dark:text-[#F8FAFC] leading-none">
              ClipStudio <span className="text-[#E1392B]">V2</span>
            </div>
            <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
              LOCAL-FIRST NLE + BRAIN
            </div>
          </div>
        </div>

        <div className="px-2.5 pt-3 pb-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1.5 mb-1.5">
            Workspaces ({visibleWorkspaces.length}/9)
          </div>
          <nav className="space-y-0.5">
            {visibleWorkspaces.map((ws) => {
              const Icon = WORKSPACE_ICONS[ws.id];
              const active = activeWorkspace === ws.id;
              return (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => setActiveWorkspace(ws.id)}
                  className={`w-full px-2.5 py-2 rounded-xs flex items-center justify-between gap-2 text-left transition-colors ${
                    active
                      ? "bg-white dark:bg-[#151922] text-[#0B1120] dark:text-[#F8FAFC] border border-[#CDD5E0] dark:border-[#252C3B]"
                      : "text-slate-600 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-[#151922]/60 hover:text-[#0B1120] dark:hover:text-slate-100 border border-transparent"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? "text-[#E1392B]" : "text-slate-400 dark:text-slate-500"
                      }`}
                    />
                    <span className="text-xs font-semibold truncate">{ws.label}</span>
                  </span>
                  <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                    0{ws.order}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Simple / Pro Studio Toggle */}
        <div className="mt-auto p-3 border-t border-[#CDD5E0] dark:border-[#252C3B] bg-[#E6EAF0]/60 dark:bg-[#080A0F]">
          <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            Studio Mode
          </div>
          <div className="grid grid-cols-2 p-0.5 rounded-xs bg-[#D8DEE9] dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B]">
            <button
              type="button"
              onClick={() => handleSetUiMode("simple")}
              className={`py-1 text-[11px] font-semibold rounded-[2px] transition-colors ${
                uiMode === "simple"
                  ? "bg-white dark:bg-[#1B212D] text-[#0B1120] dark:text-[#F8FAFC] shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Simple (5)
            </button>
            <button
              type="button"
              onClick={() => handleSetUiMode("pro")}
              className={`py-1 text-[11px] font-semibold rounded-[2px] transition-colors ${
                uiMode === "pro"
                  ? "bg-white dark:bg-[#1B212D] text-[#0B1120] dark:text-[#F8FAFC] shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Pro Studio (9)
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
