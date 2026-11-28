import { ArrowRight, Command, Loader2, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { DashboardLens } from "../../../shared/types";
import { useSystemSearchQuery } from "../../api/systemPhase9a";
import { useCreateSnapshotMutation } from "../../api/systemPhase8";
import { WORKSPACES } from "../../config/workspaces";
import { useAuthStore } from "../../stores/authStore";
import { useCopilotStore } from "../../stores/copilotStore";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";
import { useDialogA11y } from "../../hooks/useDialogA11y";

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  shortcut?: string;
  run: () => void;
}

const DASHBOARD_LENSES: Array<{ id: DashboardLens; label: string; desc: string }> = [
  { id: "command", label: "Command Lens", desc: "KPI strip, Action Inbox & Today's Pulse" },
  { id: "pipeline", label: "Pipeline Lens", desc: "Cards / Board / Table / Calendar production view" },
  { id: "money", label: "Money & Affiliates Lens", desc: "Evergreen LTV vs Quick-Trend & Bounties" },
  { id: "split-test", label: "Split-Test Lab Lens", desc: "Running A/B tests & Thompson Sampling bandits" },
  { id: "ai-brain", label: "AI Brain Lens", desc: "SelfMem rules, active missions & LM Studio health" },
];

export function CommandBar() {
  const {
    commandBarOpen,
    setCommandBarOpen,
    setActiveWorkspace,
    setDashboardLens,
    uiMode,
    setUiMode,
    toggleTheme,
    setVaultModalOpen,
    setAuthModalOpen,
    setSettingsModalOpen,
    setActivityDrawerOpen,
    setShortcutsModalOpen,
    setSelectedEntity,
    pushToast,
  } = useUiStore();
  const { toggleOpen: toggleCopilot } = useCopilotStore();
  const { setSelectedClipId, setActiveSubView: setStudioSubView } = useStudioStore();
  const { user } = useAuthStore();
  const snapshotMut = useCreateSnapshotMutation();

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(query), 160);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (!commandBarOpen) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [commandBarOpen]);

  const searchQuery = useSystemSearchQuery(debouncedQuery, commandBarOpen && Boolean(user));

  const items = useMemo<PaletteItem[]>(() => {
    const actions: PaletteItem[] = [
      {
        id: "act_new_clip",
        group: "Quick Action",
        title: "New Clip in Studio Media Bin",
        subtitle: "Jump to Content Studio -> Media Bin to create or QA a short",
        run: () => {
          setStudioSubView("media-bin");
          setActiveWorkspace("studio", "media-bin");
        },
      },
      {
        id: "act_new_offer",
        group: "Quick Action",
        title: "New Affiliate Offer",
        subtitle: "Open Affiliates & Funnels -> Dual-Track Offer Vault",
        run: () => setActiveWorkspace("affiliates", "vault"),
      },
      {
        id: "act_new_experiment",
        group: "Quick Action",
        title: "New Split-Test Experiment",
        subtitle: "Open Split-Test & ROI Lab to launch A/B or Thompson Bandit",
        run: () => setActiveWorkspace("experiments"),
      },
      {
        id: "act_start_mission",
        group: "Quick Action",
        title: "Start 12-Stage Autonomous Mission",
        subtitle: "Open AI Brain -> 12-Stage Missions launcher",
        run: () => {
          setUiMode("pro");
          setActiveWorkspace("brain", "missions");
        },
      },
      {
        id: "act_snapshot",
        group: "Quick Action",
        title: "Create Local SQLite Snapshot (VACUUM INTO)",
        subtitle: "Run an atomic backup snapshot immediately into data/backups/",
        run: () => {
          snapshotMut.mutate("Command Palette instant snapshot", {
            onSuccess: (res) =>
              pushToast({
                title: "SQLite Snapshot Created",
                detail: `${res.manifest.filePath} (${Math.round(res.manifest.sizeBytes / 1024)} KB)`,
                tone: "emerald",
              }),
          });
        },
      },
      {
        id: "act_toggle_mode",
        group: "Controls",
        title: `Switch to ${uiMode === "simple" ? "Pro Studio" : "Simple"} Mode`,
        subtitle: "Toggle between streamlined 5-workspace view and full 9-workspace Pro Studio",
        run: () => setUiMode(uiMode === "simple" ? "pro" : "simple"),
      },
      {
        id: "act_theme",
        group: "Controls",
        title: "Toggle Dark / Light Broadcast Theme",
        subtitle: "Switch between #080A0F Broadcast Dark and Light parity",
        run: () => toggleTheme(),
      },
      {
        id: "act_copilot",
        group: "Controls",
        title: "Toggle AI Copilot Drawer",
        subtitle: "Open or collapse the persistent 380px Copilot sidecar",
        shortcut: "⌘J",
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
        id: "act_activity",
        group: "Controls",
        title: "Open Activity & Notification History",
        subtitle: "Review last 25 session toasts and immutable SQLite audit logs",
        run: () => setActivityDrawerOpen(true),
      },
      {
        id: "act_shortcuts",
        group: "Controls",
        title: "Open Keyboard Shortcuts Cheat Sheet",
        subtitle: "View global, workspace (Alt+1..9), and Cut Studio NLE shortcuts",
        shortcut: "?",
        run: () => setShortcutsModalOpen(true),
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
    ];

    const workspaceItems: PaletteItem[] = WORKSPACES.map((w) => ({
      id: `ws_${w.id}`,
      group: "Workspace",
      title: `0${w.order} · ${w.label}`,
      subtitle: w.description,
      shortcut: `Alt+${w.order}`,
      run: () => {
        if (!w.inSimpleMode) setUiMode("pro");
        setActiveWorkspace(w.id);
      },
    }));

    const lensItems: PaletteItem[] = DASHBOARD_LENSES.map((l) => ({
      id: `lens_${l.id}`,
      group: "Dashboard Lens",
      title: l.label,
      subtitle: l.desc,
      run: () => {
        setDashboardLens(l.id);
        setActiveWorkspace("dashboard");
      },
    }));

    const q = query.trim().toLowerCase();
    const staticFiltered = [...actions, ...workspaceItems, ...lensItems].filter(
      (i) =>
        !q ||
        i.title.toLowerCase().includes(q) ||
        i.subtitle.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q)
    );

    const entityItems: PaletteItem[] = (searchQuery.data?.items || [])
      .filter(
        (hit) =>
          !q ||
          hit.title.toLowerCase().includes(q) ||
          hit.subtitle.toLowerCase().includes(q) ||
          hit.badge.toLowerCase().includes(q)
      )
      .map((hit) => ({
      id: `ent_${hit.entityType}_${hit.id}`,
      group: hit.badge,
      title: hit.title,
      subtitle: hit.subtitle,
      run: () => {
        setSelectedEntity({ id: hit.id, type: hit.entityType, label: hit.title });
        if (hit.entityType === "clip") {
          setSelectedClipId(hit.id);
          setStudioSubView("cut-studio");
        }
        if (hit.targetWorkspace === "brain" || hit.targetWorkspace === "system" || hit.targetWorkspace === "publish" || hit.targetWorkspace === "media-lab") {
          setUiMode("pro");
        }
        setActiveWorkspace(hit.targetWorkspace, hit.targetSubView ?? null);
      },
    }));

    return q ? [...entityItems, ...staticFiltered] : [...staticFiltered, ...entityItems];
  }, [
    query,
    searchQuery.data?.items,
    setActiveWorkspace,
    setActivityDrawerOpen,
    setAuthModalOpen,
    setDashboardLens,
    setSelectedClipId,
    setSelectedEntity,
    setSettingsModalOpen,
    setShortcutsModalOpen,
    setStudioSubView,
    setUiMode,
    setVaultModalOpen,
    snapshotMut,
    toggleCopilot,
    toggleTheme,
    uiMode,
    pushToast,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length, debouncedQuery]);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-idx="${activeIndex}"]`);
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex]);

  useDialogA11y(commandBarOpen, () => setCommandBarOpen(false));

  if (!commandBarOpen) return null;

  const executeItem = (item: PaletteItem | undefined) => {
    if (!item) return;
    item.run();
    setCommandBarOpen(false);
    setQuery("");
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-start justify-center pt-16 px-4"
      onClick={() => setCommandBarOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global Command Palette"
        className="w-full max-w-2xl rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((idx) => (items.length ? (idx + 1) % items.length : 0));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((idx) => (items.length ? (idx - 1 + items.length) % items.length : 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            executeItem(items[activeIndex]);
          } else if (e.key === "Escape") {
            e.preventDefault();
            setCommandBarOpen(false);
          }
        }}
      >
        <div className="px-3.5 py-2.5 border-b border-[#CDD5E0] dark:border-[#252C3B] flex items-center gap-2.5">
          {searchQuery.isFetching ? (
            <Loader2 className="w-4 h-4 text-[#E1392B] animate-spin shrink-0" />
          ) : (
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
          )}
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clips, offers, /go links, /lp pages, missions, SelfMem rules, or commands..."
            aria-label="Global entity and command search"
            className="flex-1 bg-transparent text-sm text-[#0B1120] dark:text-[#F8FAFC] placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandBarOpen(false)}
            aria-label="Close command palette"
            className="p-1 text-slate-400 hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div ref={listRef} className="max-h-96 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#1C222F]">
          {items.map((item, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={item.id}
                data-idx={idx}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => executeItem(item)}
                className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 transition-colors ${
                  isSelected
                    ? "bg-[#E1392B]/10 dark:bg-[#1B212D]"
                    : "hover:bg-[#F3F5F8] dark:hover:bg-[#1B212D]"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.2 rounded-[2px] bg-[#E1392B]/15 font-mono text-[10px] uppercase text-[#E1392B] font-semibold shrink-0">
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
                <div className="flex items-center gap-2 shrink-0">
                  {item.shortcut && (
                    <kbd className="px-1.5 py-0.5 rounded-[2px] border border-[#CDD5E0] dark:border-[#252C3B] font-mono text-[10px] text-slate-500">
                      {item.shortcut}
                    </kbd>
                  )}
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </div>
              </button>
            );
          })}
          {items.length === 0 && (
            <div className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching command or SQLite entity for &quot;{query}&quot;
            </div>
          )}
        </div>

        <div className="px-3.5 py-2 border-t border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Command className="w-3 h-3" /> SQLite Entity + Action Launcher
          </span>
          <span>↑↓ navigate · ↵ execute · ESC close</span>
        </div>
      </div>
    </div>
  );
}
