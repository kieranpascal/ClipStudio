import { Bot, ShieldAlert, Sparkles, X } from "lucide-react";
import { getWorkspaceMeta } from "../../config/workspaces";
import { useCopilotStore } from "../../stores/copilotStore";
import { useUiStore } from "../../stores/uiStore";

export function CopilotDrawer() {
  const { open, setOpen, mode, setMode, draftPrompt, setDraftPrompt } =
    useCopilotStore();
  const { activeWorkspace, dashboardLens } = useUiStore();
  const ws = getWorkspaceMeta(activeWorkspace);

  if (!open) return null;

  return (
    <aside className="w-[380px] max-w-full shrink-0 border-l border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-col">
      {/* Header */}
      <div className="h-12 px-4 border-b border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="w-4 h-4 text-[#E1392B] shrink-0" />
          <span className="font-display text-sm font-bold text-[#0B1120] dark:text-[#F8FAFC] truncate">
            AI Director Copilot
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close Copilot drawer"
          className="p-1 rounded-xs text-slate-500 hover:text-[#0B1120] dark:hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mode Switch + Context Pill */}
      <div className="p-3 border-b border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
          <span className="px-2 py-0.5 rounded-xs bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B] text-slate-600 dark:text-slate-300 truncate">
            Context: {ws.shortLabel}
            {activeWorkspace === "dashboard" ? ` · ${dashboardLens}` : ""}
          </span>
          <span className="text-[#10B981] font-semibold">ASK/AUTO Ready</span>
        </div>

        <div className="grid grid-cols-2 p-0.5 rounded-xs bg-[#E2E7F0] dark:bg-[#080A0F] border border-[#CDD5E0] dark:border-[#252C3B]">
          <button
            type="button"
            onClick={() => setMode("guide")}
            className={`py-1.5 text-xs font-semibold rounded-[2px] transition-colors ${
              mode === "guide"
                ? "bg-white dark:bg-[#151922] text-[#0B1120] dark:text-[#F8FAFC] shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Guide Me
          </button>
          <button
            type="button"
            onClick={() => setMode("auto")}
            className={`py-1.5 text-xs font-semibold rounded-[2px] transition-colors ${
              mode === "auto"
                ? "bg-[#E1392B] text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Just Do It
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0B1120] dark:text-[#F8FAFC]">
            <Sparkles className="w-3.5 h-3.5 text-[#E1392B]" />
            <span>Phase 1 Shell Mounted</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            This persistent 380px drawer stays mounted across all 9 workspaces (`Cmd+J`). In Phase 2, it connects to the 5-tier Compute Router, the 24-tool Registry, and inline `ASK` approval cards.
          </p>
        </div>

        <div className="p-3 rounded-xs border border-amber-500/30 bg-amber-500/5 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold text-[#F59E0B]">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>DEFAULT GATE POLICY</span>
          </div>
          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            `AUTO`: Research sweeps, Format DNA, drafts, TTS, local backups. `ASK`: Live publishing, broadcast email, live `/lp` edits, paid cloud media, and Playbook promotions.
          </p>
        </div>
      </div>

      {/* Input Footer */}
      <div className="p-3 border-t border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
        <textarea
          rows={2}
          value={draftPrompt}
          onChange={(e) => setDraftPrompt(e.target.value)}
          placeholder="Copilot tool execution unlocks in Phase 2..."
          className="w-full p-2 text-xs rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-[#0B1120] dark:text-[#F8FAFC] placeholder:text-slate-400 resize-none"
        />
        <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-500">
          <span>Mode: {mode === "guide" ? "Step-by-Step" : "Autonomous"}</span>
          <span>Phase 2 Target</span>
        </div>
      </div>
    </aside>
  );
}
