import { ArrowRight, Command, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { WORKSPACES } from "../../config/workspaces";
import { useCopilotStore } from "../../stores/copilotStore";
import { useUiStore } from "../../stores/uiStore";

export function CommandBar() {
  const {
    commandBarOpen,
    setCommandBarOpen,
    setActiveWorkspace,
    setUiMode,
    toggleTheme,
    setVaultModalOpen,
    setAuthModalOpen,
    setSettingsModalOpen,
  } = useUiStore();
  const { toggleOpen: toggleCopilot } = useCopilotStore();
  const [query, setQuery] = useState("");

  const items = useMemo(() => {
    const base = [
      ...WORKSPACES.map((w) => ({
        id: `ws_${w.id}`,
        group: "Workspaces",
        title: `Open 0${w.order} · ${w.label}`,
        subtitle: w.description,
        run: () => {
          if (!w.inSimpleMode) setUiMode("pro");
          setActiveWorkspace(w.id);
        },
      })),
      {
        id: "act_copilot",
        group: "Controls",
        title: "Toggle AI Copilot Drawer (Cmd+J)",
        subtitle: "Open or collapse the persistent 380px Copilot sidecar",
        run: () => toggleCopilot(),
      },
      {
        id: "act_vault",
        group: "Controls",
        title: "Open AES-256-GCM Secrets Vault",
        subtitle: "Manage GEMINI_API_KEY, RESEND_API_KEY, R2 and webhook secrets",
        run: () => setVaultModalOpen(true),
      },
      {
        id: "act_account",
        group: "Controls",
        title: "Open Account & Scoped Bearer Tokens",
        subtitle: "Manage owner session or mint MCP/worker API tokens",
        run: () => setAuthModalOpen(true),
      },
      {
        id: "act_settings",
        group: "Controls",
        title: "Open Settings & Hotkeys",
        subtitle: "Inspect imported V1 hotkeys, SQLite WAL status, and job queue",
        run: () => setSettingsModalOpen(true),
      },
      {
        id: "act_theme",
        group: "Controls",
        title: "Toggle Dark / Light Broadcast Theme",
        subtitle: "Switch between #080A0F Broadcast Dark and Light parity",
        run: () => toggleTheme(),
      },
    ];

    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.subtitle.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q)
    );
  }, [
    query,
    setActiveWorkspace,
    setAuthModalOpen,
    setSettingsModalOpen,
    setUiMode,
    setVaultModalOpen,
    toggleCopilot,
    toggleTheme,
  ]);

  if (!commandBarOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-start justify-center pt-20 px-4"
      onClick={() => setCommandBarOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-3.5 py-2.5 border-b border-[#CDD5E0] dark:border-[#252C3B] flex items-center gap-2.5">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to workspace, vault, copilot, or settings..."
            className="flex-1 bg-transparent text-sm text-[#0B1120] dark:text-[#F8FAFC] placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandBarOpen(false)}
            className="p-1 text-slate-400 hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#1C222F]">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.run();
                setCommandBarOpen(false);
                setQuery("");
              }}
              className="w-full px-4 py-2.5 text-left hover:bg-[#F3F5F8] dark:hover:bg-[#1B212D] flex items-center justify-between gap-3 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] uppercase text-[#E1392B] font-semibold">
                    {item.group}
                  </span>
                  <span className="text-xs font-semibold text-[#0B1120] dark:text-[#F8FAFC] truncate">
                    {item.title}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {item.subtitle}
                </div>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
          ))}
          {items.length === 0 && (
            <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching command for "{query}"
            </div>
          )}
        </div>

        <div className="px-3.5 py-2 border-t border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] flex items-center justify-between text-[11px] font-mono text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Command className="w-3 h-3" /> Command Launcher
          </span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
