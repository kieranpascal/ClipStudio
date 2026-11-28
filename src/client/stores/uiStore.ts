import { create } from "zustand";
import type {
  DashboardDensity,
  DashboardLens,
  DataMode,
  StudioUiMode,
  ThemeMode,
  WorkspaceId,
} from "../../shared/types";

export interface SelectedEntityContext {
  id: string;
  type: string;
  label?: string;
}

export interface ToastItem {
  id: string;
  title: string;
  detail?: string;
  tone: "emerald" | "crimson" | "amber" | "default";
}

export interface ToastHistoryItem extends ToastItem {
  createdAt: string;
}

export interface PendingMissionDraft {
  prompt: string;
  nicheFocus: string;
  sourceLabel: string;
  targetOfferId?: string;
}

interface UiState {
  activeWorkspace: WorkspaceId;
  activeSubView: string | null;
  dashboardLens: DashboardLens;
  dashboardDensity: DashboardDensity;
  uiMode: StudioUiMode;
  dataMode: DataMode;
  theme: ThemeMode;
  selectedEntity: SelectedEntityContext | null;
  toasts: ToastItem[];
  toastHistory: ToastHistoryItem[];
  commandBarOpen: boolean;
  authModalOpen: boolean;
  vaultModalOpen: boolean;
  settingsModalOpen: boolean;
  activityDrawerOpen: boolean;
  shortcutsModalOpen: boolean;
  pendingMissionDraft: PendingMissionDraft | null;
  setActiveWorkspace: (workspace: WorkspaceId, subView?: string | null) => void;
  setActiveSubView: (subView: string | null) => void;
  setDashboardLens: (lens: DashboardLens) => void;
  setDashboardDensity: (density: DashboardDensity) => void;
  setUiMode: (mode: StudioUiMode) => void;
  setDataMode: (mode: DataMode) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setSelectedEntity: (entity: SelectedEntityContext | null) => void;
  pushToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;
  clearToastHistory: () => void;
  setCommandBarOpen: (open: boolean) => void;
  setAuthModalOpen: (open: boolean) => void;
  setVaultModalOpen: (open: boolean) => void;
  setSettingsModalOpen: (open: boolean) => void;
  setActivityDrawerOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setPendingMissionDraft: (draft: PendingMissionDraft | null) => void;
  launchMissionFromContext: (draft: PendingMissionDraft) => void;
}

export const useUiStore = create<UiState>((set) => ({
  activeWorkspace: "dashboard",
  activeSubView: null,
  dashboardLens: "command",
  dashboardDensity: "comfortable",
  uiMode: "simple",
  dataMode: "live",
  theme: "dark",
  selectedEntity: null,
  toasts: [],
  toastHistory: [],
  commandBarOpen: false,
  authModalOpen: false,
  vaultModalOpen: false,
  settingsModalOpen: false,
  activityDrawerOpen: false,
  shortcutsModalOpen: false,
  pendingMissionDraft: null,
  setActiveWorkspace: (workspace, subView = null) =>
    set({ activeWorkspace: workspace, activeSubView: subView }),
  setActiveSubView: (subView) => set({ activeSubView: subView }),
  setDashboardLens: (dashboardLens) => set({ dashboardLens }),
  setDashboardDensity: (dashboardDensity) => set({ dashboardDensity }),
  setUiMode: (uiMode) => set({ uiMode }),
  setDataMode: (dataMode) => set({ dataMode }),
  setTheme: (theme) => set({ theme }),
  toggleTheme: () =>
    set((state) => ({ theme: state.theme === "dark" ? "light" : "dark" })),
  setSelectedEntity: (selectedEntity) => set({ selectedEntity }),
  pushToast: (toast) => {
    const id = `toast_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const createdAt = new Date().toISOString();
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { ...toast, id }],
      toastHistory: [{ ...toast, id, createdAt }, ...state.toastHistory].slice(0, 25),
    }));
    if (typeof window !== "undefined") {
      window.setTimeout(() => {
        useUiStore.getState().dismissToast(id);
      }, 5000);
    }
  },
  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
  clearToastHistory: () => set({ toastHistory: [] }),
  setCommandBarOpen: (commandBarOpen) => set({ commandBarOpen }),
  setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),
  setVaultModalOpen: (vaultModalOpen) => set({ vaultModalOpen }),
  setSettingsModalOpen: (settingsModalOpen) => set({ settingsModalOpen }),
  setActivityDrawerOpen: (activityDrawerOpen) => set({ activityDrawerOpen }),
  setShortcutsModalOpen: (shortcutsModalOpen) => set({ shortcutsModalOpen }),
  setPendingMissionDraft: (pendingMissionDraft) => set({ pendingMissionDraft }),
  launchMissionFromContext: (draft) =>
    set({
      pendingMissionDraft: draft,
      uiMode: "pro",
      activeWorkspace: "brain",
      activeSubView: "missions",
    }),
}));
