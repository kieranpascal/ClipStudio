import { Lock } from "lucide-react";
import { Suspense, lazy, useEffect } from "react";
import { useAuthMe, useAuthStatus } from "./api/auth";
import { ActivityDrawer } from "./components/chrome/ActivityDrawer";
import { CommandBar } from "./components/chrome/CommandBar";
import { CopilotDrawer } from "./components/chrome/CopilotDrawer";
import { DualRailSidebar } from "./components/chrome/DualRailSidebar";
import { ToastViewport } from "./components/chrome/ToastViewport";
import { TopBar } from "./components/chrome/TopBar";
import {
  BroadcastWorkspaceSkeleton,
  WorkspaceErrorBoundary,
} from "./components/chrome/WorkspaceErrorBoundary";
import { AuthModal } from "./components/modals/AuthModal";
import { SecretsVaultModal } from "./components/modals/SecretsVaultModal";
import { SettingsHotkeysModal } from "./components/modals/SettingsHotkeysModal";
import { ShortcutsCheatSheetModal } from "./components/modals/ShortcutsCheatSheetModal";
import { WORKSPACES } from "./config/workspaces";
import { useAuthStore } from "./stores/authStore";
import { useCopilotStore } from "./stores/copilotStore";
import { useUiStore } from "./stores/uiStore";

const DashboardWorkspace = lazy(() =>
  import("./workspaces/dashboard").then((m) => ({ default: m.DashboardWorkspace }))
);
const ResearchWorkspace = lazy(() =>
  import("./workspaces/research").then((m) => ({ default: m.ResearchWorkspace }))
);
const StudioWorkspace = lazy(() =>
  import("./workspaces/studio").then((m) => ({ default: m.StudioWorkspace }))
);
const MediaLabWorkspace = lazy(() =>
  import("./workspaces/media-lab").then((m) => ({ default: m.MediaLabWorkspace }))
);
const AffiliatesWorkspace = lazy(() =>
  import("./workspaces/affiliates").then((m) => ({ default: m.AffiliatesWorkspace }))
);
const ExperimentsWorkspace = lazy(() =>
  import("./workspaces/experiments").then((m) => ({ default: m.ExperimentsWorkspace }))
);
const PublishWorkspace = lazy(() =>
  import("./workspaces/publish").then((m) => ({ default: m.PublishWorkspace }))
);
const BrainWorkspace = lazy(() =>
  import("./workspaces/brain").then((m) => ({ default: m.BrainWorkspace }))
);
const SystemWorkspace = lazy(() =>
  import("./workspaces/system").then((m) => ({ default: m.SystemWorkspace }))
);

function WorkspaceRouter() {
  const activeWorkspace = useUiStore((s) => s.activeWorkspace);
  const setActiveWorkspace = useUiStore((s) => s.setActiveWorkspace);
  return (
    <WorkspaceErrorBoundary
      workspaceKey={activeWorkspace}
      onReturnDashboard={() => setActiveWorkspace("dashboard")}
    >
      <Suspense fallback={<BroadcastWorkspaceSkeleton />}>
        {activeWorkspace === "dashboard" && <DashboardWorkspace />}
        {activeWorkspace === "research" && <ResearchWorkspace />}
        {activeWorkspace === "studio" && <StudioWorkspace />}
        {activeWorkspace === "media-lab" && <MediaLabWorkspace />}
        {activeWorkspace === "affiliates" && <AffiliatesWorkspace />}
        {activeWorkspace === "experiments" && <ExperimentsWorkspace />}
        {activeWorkspace === "publish" && <PublishWorkspace />}
        {activeWorkspace === "brain" && <BrainWorkspace />}
        {activeWorkspace === "system" && <SystemWorkspace />}
      </Suspense>
    </WorkspaceErrorBoundary>
  );
}

export function App() {
  const {
    theme,
    setTheme,
    setUiMode,
    setDashboardLens,
    setDashboardDensity,
    setCommandBarOpen,
    setAuthModalOpen,
    setShortcutsModalOpen,
    setActiveWorkspace,
  } = useUiStore();
  const { toggleOpen: toggleCopilot } = useCopilotStore();
  const { user, checked, setAuthSnapshot, clearAuth } = useAuthStore();

  const statusQuery = useAuthStatus();
  const meQuery = useAuthMe(Boolean(statusQuery.data?.hasCookieOrToken));

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") root.classList.add("dark");
    else root.classList.remove("dark");
  }, [theme]);

  useEffect(() => {
    if (!statusQuery.data) return;
    if (!statusQuery.data.hasCookieOrToken) {
      clearAuth(statusQuery.data.initialized);
      return;
    }
    if (meQuery.data) {
      const prefs = meQuery.data.user.preferences;
      setAuthSnapshot({
        initialized: statusQuery.data.initialized,
        user: meQuery.data.user,
        scope: meQuery.data.scope,
      });
      setDashboardLens(prefs.defaultDashboardLens || prefs.defaultLens || "command");
      setDashboardDensity(prefs.dashboardDensity || "comfortable");
      setUiMode(prefs.uiMode || "simple");
      setTheme(prefs.theme || "dark");
    } else if (meQuery.isError) {
      clearAuth(statusQuery.data.initialized);
    }
  }, [
    statusQuery.data,
    meQuery.data,
    meQuery.isError,
    clearAuth,
    setAuthSnapshot,
    setDashboardLens,
    setDashboardDensity,
    setUiMode,
    setTheme,
  ]);

  useEffect(() => {
    if (checked && !user) {
      setAuthModalOpen(true);
    }
  }, [checked, user, setAuthModalOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandBarOpen(true);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        toggleCopilot();
        return;
      }
      const target = e.target as HTMLElement | null;
      const isEditable =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        Boolean(target?.isContentEditable);

      if (!isEditable && e.key === "?" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setShortcutsModalOpen(!useUiStore.getState().shortcutsModalOpen);
        return;
      }
      if (!isEditable && e.altKey && !e.ctrlKey && !e.metaKey && /^[1-9]$/.test(e.key)) {
        const ws = WORKSPACES.find((w) => w.order === Number(e.key));
        if (ws) {
          e.preventDefault();
          if (!ws.inSimpleMode) setUiMode("pro");
          setActiveWorkspace(ws.id);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setActiveWorkspace, setCommandBarOpen, setShortcutsModalOpen, setUiMode, toggleCopilot]);

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#F3F5F8] dark:bg-[#0E1117] text-[#0B1120] dark:text-[#F8FAFC]">
      <DualRailSidebar />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar />
        <div className="flex-1 min-h-0 flex">
          <main className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden">
            {checked && !user ? (
              <div className="h-full flex items-center justify-center p-6">
                <div className="max-w-md w-full p-6 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4 text-center">
                  <div className="w-10 h-10 mx-auto rounded-xs bg-[#E1392B]/15 text-[#E1392B] flex items-center justify-center">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h1 className="font-display text-lg font-bold">ClipStudio V2 Studio Lock</h1>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      All `/api/*` endpoints are protected by persistent SQLite sessions. Sign in or initialize the owner account to unlock your studio.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="h-9 px-4 rounded-xs bg-[#E1392B] text-white text-xs font-semibold hover:bg-[#c83024]"
                  >
                    Open Sign-In / Owner Setup
                  </button>
                </div>
              </div>
            ) : (
              <WorkspaceRouter />
            )}
          </main>
          <CopilotDrawer />
        </div>
      </div>

      <CommandBar />
      <ActivityDrawer />
      <AuthModal />
      <SecretsVaultModal />
      <SettingsHotkeysModal />
      <ShortcutsCheatSheetModal />
      <ToastViewport />
    </div>
  );
}

export default App;
