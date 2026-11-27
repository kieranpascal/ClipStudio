import {
  Bot,
  Command,
  KeyRound,
  Moon,
  SlidersHorizontal,
  Sun,
  UserCheck,
} from "lucide-react";
import { useUpdatePreferencesMutation } from "../../api/auth";
import { useBrainApprovals } from "../../api/brain";
import { WORKSPACES, getWorkspaceMeta } from "../../config/workspaces";
import { useAuthStore } from "../../stores/authStore";
import { useCopilotStore } from "../../stores/copilotStore";
import { useUiStore } from "../../stores/uiStore";

export function TopBar() {
  const {
    activeWorkspace,
    setActiveWorkspace,
    uiMode,
    dataMode,
    setDataMode,
    theme,
    toggleTheme,
    setCommandBarOpen,
    setAuthModalOpen,
    setVaultModalOpen,
    setSettingsModalOpen,
  } = useUiStore();
  const { user } = useAuthStore();
  const { open: copilotOpen, toggleOpen: toggleCopilot } = useCopilotStore();
  const updatePrefs = useUpdatePreferencesMutation();
  const approvalsQuery = useBrainApprovals(Boolean(user), "pending");
  const pendingCount = approvalsQuery.data?.approvals.length ?? 0;

  const currentMeta = getWorkspaceMeta(activeWorkspace);
  const visibleWorkspaces =
    uiMode === "simple" ? WORKSPACES.filter((w) => w.inSimpleMode) : WORKSPACES;

  const handleToggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    toggleTheme();
    if (user) {
      updatePrefs.mutate({ theme: nextTheme });
    }
  };

  return (
    <header className="h-12 shrink-0 px-4 border-b border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex items-center justify-between gap-3">
      {/* Left: Breadcrumb + mobile switcher */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="md:hidden">
          <select
            aria-label="Select workspace"
            value={activeWorkspace}
            onChange={(e) => setActiveWorkspace(e.target.value as typeof activeWorkspace)}
            className="h-8 px-2 text-xs font-semibold rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117] border border-[#CDD5E0] dark:border-[#252C3B] text-[#0B1120] dark:text-[#F8FAFC]"
          >
            {visibleWorkspaces.map((w) => (
              <option key={w.id} value={w.id}>
                0{w.order} · {w.label}
              </option>
            ))}
          </select>
        </div>

        <div className="hidden md:flex items-center gap-2 text-xs min-w-0">
          <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
            0{currentMeta.order}
          </span>
          <span className="text-slate-300 dark:text-slate-600">/</span>
          <span className="font-display font-bold text-[#0B1120] dark:text-[#F8FAFC] truncate">
            {currentMeta.label}
          </span>
          <span className="hidden xl:inline-flex items-center px-1.5 py-0.5 rounded-[2px] text-[10px] font-mono bg-[#F3F5F8] dark:bg-[#0E1117] border border-[#CDD5E0] dark:border-[#252C3B] text-slate-500 dark:text-slate-400">
            {uiMode === "simple" ? "SIMPLE" : "PRO STUDIO"}
          </span>
        </div>
      </div>

      {/* Center / Right Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Global Live Data | Forecast Simulation switch */}
        <div
          className="inline-flex items-center p-0.5 rounded-xs bg-[#E6EAF0] dark:bg-[#080A0F] border border-[#CDD5E0] dark:border-[#252C3B]"
          role="group"
          aria-label="Telemetry data mode"
        >
          <button
            type="button"
            onClick={() => setDataMode("live")}
            className={`h-7 px-2.5 text-[11px] font-semibold rounded-[2px] inline-flex items-center gap-1.5 transition-colors ${
              dataMode === "live"
                ? "bg-white dark:bg-[#151922] text-[#0B1120] dark:text-[#F8FAFC] shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                dataMode === "live" ? "bg-[#10B981]" : "bg-slate-400"
              }`}
            />
            <span>Live Data</span>
          </button>
          <button
            type="button"
            onClick={() => setDataMode("forecast")}
            className={`h-7 px-2.5 text-[11px] font-semibold rounded-[2px] inline-flex items-center gap-1.5 transition-colors ${
              dataMode === "forecast"
                ? "bg-white dark:bg-[#151922] text-[#F59E0B] shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <span>Forecast Simulation</span>
          </button>
        </div>

        {/* Cmd+K Command Bar */}
        <button
          type="button"
          onClick={() => setCommandBarOpen(true)}
          className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] hover:border-slate-400 dark:hover:border-slate-500 text-xs text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5"
          title="Command Launcher (Ctrl+K / Cmd+K)"
        >
          <Command className="w-3.5 h-3.5" />
          <span className="hidden sm:inline font-mono text-[11px]">⌘K</span>
        </button>

        {/* Cmd+J Copilot Toggle */}
        <button
          type="button"
          onClick={toggleCopilot}
          className={`h-8 px-2.5 rounded-xs border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
            copilotOpen
              ? "bg-[#E1392B] border-[#E1392B] text-white"
              : "border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-[#0B1120] dark:text-[#F8FAFC] hover:border-[#E1392B]"
          }`}
          title="Toggle AI Copilot Drawer (Ctrl+J / Cmd+J)"
        >
          <Bot className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Copilot</span>
          {pendingCount > 0 && (
            <span className="px-1 py-0.2 rounded-[2px] bg-[#F59E0B] text-[#080A0F] font-mono text-[10px] font-bold tabular-nums">
              {pendingCount}
            </span>
          )}
          <span className="hidden lg:inline font-mono text-[10px] opacity-75">⌘J</span>
        </button>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={handleToggleTheme}
          aria-label="Toggle color theme"
          className="w-8 h-8 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-slate-600 dark:text-slate-300 flex items-center justify-center hover:text-[#0B1120] dark:hover:text-white"
          title={`Switch to ${theme === "dark" ? "Light" : "Dark"} mode`}
        >
          {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        {/* Settings / Hotkeys */}
        <button
          type="button"
          onClick={() => setSettingsModalOpen(true)}
          aria-label="Settings and hotkeys"
          className="w-8 h-8 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-slate-600 dark:text-slate-300 flex items-center justify-center hover:text-[#0B1120] dark:hover:text-white"
          title="Settings & Hotkeys"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>

        {/* Secrets Vault */}
        <button
          type="button"
          onClick={() => setVaultModalOpen(true)}
          className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 hover:border-slate-400"
          title="AES-256-GCM Secrets Vault"
        >
          <KeyRound className="w-3.5 h-3.5 text-[#F59E0B]" />
          <span className="hidden xl:inline">Vault</span>
        </button>

        {/* Account */}
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs font-semibold text-[#0B1120] dark:text-[#F8FAFC] inline-flex items-center gap-1.5 hover:border-slate-400"
          title="Account & Session Tokens"
        >
          <UserCheck className="w-3.5 h-3.5 text-[#10B981]" />
          <span className="hidden md:inline max-w-[110px] truncate">
            {user ? user.displayName : "Sign In"}
          </span>
        </button>
      </div>
    </header>
  );
}
