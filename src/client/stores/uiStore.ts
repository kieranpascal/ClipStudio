import { create } from "zustand";
import type {
  DashboardLens,
  DataMode,
  StudioUiMode,
  ThemeMode,
  WorkspaceId,
} from "../../shared/types";

interface UiState {
  activeWorkspace: WorkspaceId;
  activeSubView: string | null;
  dashboardLens: DashboardLens;
  uiMode: StudioUiMode;
  dataMode: DataMode;
  theme: ThemeMode;
  commandBarOpen: boolean;
  authModalOpen: boolean;
  vaultModalOpen: boolean;
  settingsModalOpen: boolean;
  setActiveWorkspace: (workspace: WorkspaceId, subView?: string | null) => void;
  setActiveSubView: (subView: string | null) => void;
  setDashboardLens: (lens: DashboardLens) => void;
  setUiMode: (mode: StudioUiMode) => void;
  setDataMode: (mode: DataMode) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setCommandBarOpen: (open: boolean) => void;
  setAuthModalOpen: (open: boolean) => void;
  setVaultModalOpen: (open: boolean) => void;
  setSettingsModalOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  activeWorkspace: "dashboard",
  activeSubView: null,
  dashboardLens: "command",
  uiMode: "simple",
  dataMode: "live",
  theme: "dark",
  commandBarOpen: false,
  authModalOpen: false,
  vaultModalOpen: false,
  settingsModalOpen: false,
  setActiveWorkspace: (workspace, subView = null) =>
    set({ activeWorkspace: workspace, activeSubView: subView }),
  setActiveSubView: (subView) => set({ activeSubView: subView }),
  setDashboardLens: (dashboardLens) => set({ dashboardLens }),
  setUiMode: (uiMode) => set({ uiMode }),
  setDataMode: (dataMode) => set({ dataMode }),
  setTheme: (theme) => set({ theme }),
  toggleTheme: () =>
    set((state) => ({ theme: state.theme === "dark" ? "light" : "dark" })),
  setCommandBarOpen: (commandBarOpen) => set({ commandBarOpen }),
  setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),
  setVaultModalOpen: (vaultModalOpen) => set({ vaultModalOpen }),
  setSettingsModalOpen: (settingsModalOpen) => set({ settingsModalOpen }),
}));
