import { Lock } from "lucide-react";
import { useEffect } from "react";
import { useAuthMe, useAuthStatus } from "./api/auth";
import { CommandBar } from "./components/chrome/CommandBar";
import { CopilotDrawer } from "./components/chrome/CopilotDrawer";
import { DualRailSidebar } from "./components/chrome/DualRailSidebar";
import { ToastViewport } from "./components/chrome/ToastViewport";
import { TopBar } from "./components/chrome/TopBar";
import { AuthModal } from "./components/modals/AuthModal";
import { SecretsVaultModal } from "./components/modals/SecretsVaultModal";
import { SettingsHotkeysModal } from "./components/modals/SettingsHotkeysModal";
import { useAuthStore } from "./stores/authStore";
import { useCopilotStore } from "./stores/copilotStore";
import { useUiStore } from "./stores/uiStore";
import { AffiliatesWorkspace } from "./workspaces/affiliates";
import { BrainWorkspace } from "./workspaces/brain";
import { DashboardWorkspace } from "./workspaces/dashboard";
import { ExperimentsWorkspace } from "./workspaces/experiments";
import { MediaLabWorkspace } from "./workspaces/media-lab";
import { PublishWorkspace } from "./workspaces/publish";
import { ResearchWorkspace } from "./workspaces/research";
import { StudioWorkspace } from "./workspaces/studio";
import { SystemWorkspace } from "./workspaces/system";

function WorkspaceRouter() {
  const activeWorkspace = useUiStore((s) => s.activeWorkspace);
  switch (activeWorkspace) {
    case "dashboard":
      return <DashboardWorkspace />;
    case "research":
      return <ResearchWorkspace />;
    case "studio":
      return <StudioWorkspace />;
    case "media-lab":
      return <MediaLabWorkspace />;
    case "affiliates":
      return <AffiliatesWorkspace />;
    case "experiments":
      return <ExperimentsWorkspace />;
    case "publish":
      return <PublishWorkspace />;
    case "brain":
      return <BrainWorkspace />;
    case "system":
      return <SystemWorkspace />;
  }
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
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandBarOpen(true);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        toggleCopilot();
      } else if (e.key === "Escape") {
        setCommandBarOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setCommandBarOpen, toggleCopilot]);

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#F3F5F8] dark:bg-[#0E1117] text-[#0B1120] dark:text-[#F8FAFC]">
      <DualRailSidebar />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar />
        <div className="flex-1 min-h-0 flex">
          <main className="flex-1 min-w-0 overflow-y-auto">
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
      <AuthModal />
      <SecretsVaultModal />
      <SettingsHotkeysModal />
      <ToastViewport />
    </div>
  );
}

export default App;
