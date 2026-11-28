import { Keyboard, X } from "lucide-react";
import { WORKSPACES } from "../../config/workspaces";
import { useDialogA11y } from "../../hooks/useDialogA11y";
import { useUiStore } from "../../stores/uiStore";

const GLOBAL_SHORTCUTS = [
  { key: "Ctrl/Cmd + K", action: "Open Live Entity & Command Palette" },
  { key: "Ctrl/Cmd + J", action: "Toggle 380px AI Copilot Drawer" },
  { key: "?", action: "Toggle Keyboard Shortcuts Cheat Sheet" },
  { key: "Escape", action: "Close active modal, drawer, or popover" },
  { key: "ArrowUp / ArrowDown", action: "Navigate Command Palette results" },
  { key: "Enter", action: "Execute highlighted Command Palette action" },
];

const NLE_SHORTCUTS = [
  { key: "Space", action: "Play / Pause Program Monitor preview" },
  { key: "J / K / L", action: "Shuttle Reverse / Pause / Forward" },
  { key: "I / O", action: "Set Trim In / Trim Out cue points" },
  { key: "C", action: "Split clip segment at current playhead" },
  { key: "Delete / Backspace", action: "Remove active cue marker" },
];

export function ShortcutsCheatSheetModal() {
  const { shortcutsModalOpen, setShortcutsModalOpen } = useUiStore();

  useDialogA11y(shortcutsModalOpen, () => setShortcutsModalOpen(false));

  if (!shortcutsModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={() => setShortcutsModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard Shortcuts Cheat Sheet"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] shadow-2xl overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#E1392B]" />
            <h2 className="font-display text-sm font-bold text-[#0B1120] dark:text-[#F8FAFC]">
              ClipStudio V2 Keyboard Shortcuts Cheat Sheet
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShortcutsModalOpen(false)}
            aria-label="Close keyboard shortcuts modal"
            className="p-1 text-slate-500 hover:text-[#0B1120] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[75vh] overflow-y-auto text-xs">
          <div className="space-y-2">
            <h3 className="font-mono text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Global Navigation &amp; Modals
            </h3>
            <div className="space-y-1.5">
              {GLOBAL_SHORTCUTS.map((s) => (
                <div
                  key={s.key}
                  className="px-2.5 py-1.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2"
                >
                  <span className="text-slate-700 dark:text-slate-300">{s.action}</span>
                  <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B] shrink-0">
                    {s.key}
                  </kbd>
                </div>
              ))}
            </div>

            <h3 className="font-mono text-[10px] uppercase tracking-wider text-slate-500 font-semibold pt-2">
              Cut Studio NLE Transport
            </h3>
            <div className="space-y-1.5">
              {NLE_SHORTCUTS.map((s) => (
                <div
                  key={s.key}
                  className="px-2.5 py-1.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2"
                >
                  <span className="text-slate-700 dark:text-slate-300">{s.action}</span>
                  <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B] shrink-0">
                    {s.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="font-mono text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Direct Workspace Jumps (Alt + 1..9)
            </h3>
            <div className="space-y-1.5">
              {WORKSPACES.map((ws) => (
                <div
                  key={ws.id}
                  className="px-2.5 py-1.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2"
                >
                  <span className="text-slate-700 dark:text-slate-300">
                    0{ws.order} · {ws.label}
                  </span>
                  <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B] shrink-0">
                    Alt + {ws.order}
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
