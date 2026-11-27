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

interface UiState {
  activeWorkspace: WorkspaceId;
  activeSubView: string | null;
  dashboardLens: DashboardLens;
  dashboardDensity: DashboardDensity;
  uiMode: StudioUiMode;
  dataMode: DataMode;
  theme: ThemeMode;
  selectedEntity: SelectedEntityContext | null;
  commandBarOpen: boolean;
  authModalOpen: boolean;
  vaultModalOpen: boolean;
  settingsModalOpen: boolean;
  setActiveWorkspace: (workspace: WorkspaceId, subView?: string | null) => void;
  setActiveSubView: (subView: string | null) => void;
  setDashboardLens: (lens: DashboardLens) => void;
  setDashboardDensity: (density: DashboardDensity) => void;
  setUiMode: (mode: StudioUiMode) => void;
  setDataMode: (mode: DataMode) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setSelectedEntity: (entity: SelectedEntityContext | null) => void;
  setCommandBarOpen: (open: boolean) => void;
  setAuthModalOpen: (open: boolean) => void;
  setVaultModalOpen: (open: boolean) => void;
  setSettingsModalOpen: (open: boolean) => void;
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
  commandBarOpen: false,
  authModalOpen: false,
  vaultModalOpen: false,
  settingsModalOpen: false,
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
  setCommandBarOpen: (commandBarOpen) => set({ commandBarOpen }),
  setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),
  setVaultModalOpen: (vaultModalOpen) => set({ vaultModalOpen }),
  setSettingsModalOpen: (settingsModalOpen) => set({ settingsModalOpen }),
}));
