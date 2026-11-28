import { BookmarkCheck, BookmarkPlus, Columns3, Database, LayoutList, Sparkles } from "lucide-react";
import type { DashboardLens } from "../../../shared/types";
import { useUpdatePreferencesMutation } from "../../api/auth";
import { useDashboardSummary } from "../../api/dashboard";
import { useSeedDemoMutation } from "../../api/system";
import {
  StudioPageHeader,
  StudioSubNavBar,
} from "../../components/chrome/StudioChrome";
import { ReadyWinnersBanner } from "../../components/chrome/ReadyWinnersBanner";
import { useAuthStore } from "../../stores/authStore";
import { useUiStore } from "../../stores/uiStore";
import { AiBrainLens } from "./AiBrainLens";
import { ExecutiveCommandLens } from "./ExecutiveCommandLens";
import { MoneyAffiliatesLens } from "./MoneyAffiliatesLens";
import { ProductionPipelineLens } from "./ProductionPipelineLens";
import { SplitTestLabLens } from "./SplitTestLabLens";

const LENS_TABS: Array<{ id: DashboardLens; label: string }> = [
  { id: "command", label: "Command" },
  { id: "pipeline", label: "Pipeline" },
  { id: "money", label: "Money & Affiliates" },
  { id: "split-test", label: "Split-Test Lab" },
  { id: "ai-brain", label: "AI Brain" },
];

export function DashboardWorkspace() {
  const {
    dashboardLens,
    setDashboardLens,
    dashboardDensity,
    setDashboardDensity,
    dataMode,
    setDataMode,
    setVaultModalOpen,
  } = useUiStore();
  const { user, setAuthSnapshot, initialized, scope } = useAuthStore();
  const isAuthed = Boolean(user);

  const summaryQuery = useDashboardSummary(dataMode, isAuthed);
  const updatePrefs = useUpdatePreferencesMutation();
  const seedDemoMutation = useSeedDemoMutation();
  const data = summaryQuery.data;

  const savedDefaultLens =
    user?.preferences.defaultDashboardLens || user?.preferences.defaultLens || "command";
  const isCurrentDefault = savedDefaultLens === dashboardLens;
  const compact = dashboardDensity === "compact";

  const handleSetDefaultLens = () => {
    if (!user) return;
    updatePrefs.mutate(
      { defaultDashboardLens: dashboardLens, defaultLens: dashboardLens },
      {
        onSuccess: (res) => {
          setAuthSnapshot({ initialized, user: res.user, scope });
        },
      }
    );
  };

  const handleToggleDensity = () => {
    const next = compact ? "comfortable" : "compact";
    setDashboardDensity(next);
    if (user) {
      updatePrefs.mutate(
        { dashboardDensity: next },
        {
          onSuccess: (res) => {
            setAuthSnapshot({ initialized, user: res.user, scope });
          },
        }
      );
    }
  };

  return (
    <div className="min-h-full flex flex-col">
      <StudioPageHeader
        section="01 · Command Dashboard"
        title="5-Lens Studio Command"
        subtitle="Real SQLite telemetry across Command, Production Pipeline, Dual-Track Affiliates, Split-Test Lab, and AI Brain."
        metaItems={[
          {
            label: data?.aiBrain.systemHealth.sqliteWalMode ? "SQLITE WAL: ON" : "SQLITE: CHECKING",
            emphasis: data?.aiBrain.systemHealth.sqliteWalMode ? "emerald" : "default",
          },
          {
            label: dataMode === "live" ? "MODE: LIVE DATA" : "MODE: FORECAST SIM",
            emphasis: dataMode === "live" ? "emerald" : "crimson",
          },
          {
            label: `DEFAULT LENS: ${savedDefaultLens.toUpperCase()}`,
          },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Explicit Live Data | Forecast Simulation pill */}
            <div className="inline-flex items-center p-0.5 rounded-xs bg-[#E6EAF0] dark:bg-[#080A0F] border border-[#CDD5E0] dark:border-[#252C3B]">
              <button
                type="button"
                onClick={() => setDataMode("live")}
                className={`h-7 px-2.5 text-[11px] font-semibold rounded-[2px] ${
                  dataMode === "live"
                    ? "bg-white dark:bg-[#151922] text-[#10B981] shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Live Data
              </button>
              <button
                type="button"
                onClick={() => setDataMode("forecast")}
                className={`h-7 px-2.5 text-[11px] font-semibold rounded-[2px] ${
                  dataMode === "forecast"
                    ? "bg-white dark:bg-[#151922] text-[#F59E0B] shadow-xs"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Forecast Simulation
              </button>
            </div>

            {/* Density Toggle */}
            <button
              type="button"
              onClick={handleToggleDensity}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-slate-400"
              title="Toggle Comfortable / Compact Dashboard Density"
            >
              {compact ? <LayoutList className="w-3.5 h-3.5" /> : <Columns3 className="w-3.5 h-3.5" />}
              <span>{compact ? "Compact" : "Comfortable"}</span>
            </button>

            {/* Set as Default Lens */}
            <button
              type="button"
              disabled={!isAuthed || updatePrefs.isPending || isCurrentDefault}
              onClick={handleSetDefaultLens}
              className={`h-8 px-2.5 rounded-xs border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                isCurrentDefault
                  ? "border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981]"
                  : "border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] hover:border-[#E1392B]"
              }`}
            >
              {isCurrentDefault ? (
                <BookmarkCheck className="w-3.5 h-3.5" />
              ) : (
                <BookmarkPlus className="w-3.5 h-3.5" />
              )}
              <span>{isCurrentDefault ? "Default Lens" : "Set as Default"}</span>
            </button>

            <button
              type="button"
              onClick={() => setVaultModalOpen(true)}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs font-semibold hover:border-slate-400"
            >
              Vault
            </button>

            {data && data.pipeline.clips.length === 0 && user?.role === "owner" && (
              <button
                type="button"
                disabled={seedDemoMutation.isPending}
                onClick={() => seedDemoMutation.mutate()}
                className="h-8 px-2.5 rounded-xs border border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#10B981]/20 disabled:opacity-50"
                title="Load starter demo clips, offers, experiments & SelfMem rules into SQLite"
              >
                <Database className="w-3.5 h-3.5" />
                <span>{seedDemoMutation.isPending ? "Loading..." : "Load Starter Demo Data"}</span>
              </button>
            )}
          </div>
        }
      />

      <StudioSubNavBar
        value={dashboardLens}
        onChange={setDashboardLens}
        tabs={LENS_TABS.map((t) => ({
          ...t,
          count:
            t.id === "command"
              ? data?.command.actionInbox.pendingApprovals.length
              : t.id === "pipeline"
                ? data?.pipeline.clips.length
                : t.id === "split-test"
                  ? data?.splitTest.totalRunning
                  : t.id === "ai-brain"
                    ? data?.aiBrain.playbookSummary.total
                    : undefined,
        }))}
      />

      {data?.isSimulatedForecast && data.forecastDisclaimer && (
        <div className="px-5 py-2 border-b border-amber-500/30 bg-amber-500/10 text-xs text-[#F59E0B] font-medium flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{data.forecastDisclaimer}</span>
        </div>
      )}

      <ReadyWinnersBanner />

      {summaryQuery.isLoading && !data ? (
        <div className="p-8 text-xs font-mono text-slate-500">
          Loading SQLite dashboard telemetry...
        </div>
      ) : data ? (
        <>
          {dashboardLens === "command" && (
            <ExecutiveCommandLens data={data} compact={compact} />
          )}
          {dashboardLens === "pipeline" && (
            <ProductionPipelineLens data={data} compact={compact} />
          )}
          {dashboardLens === "money" && (
            <MoneyAffiliatesLens data={data} compact={compact} />
          )}
          {dashboardLens === "split-test" && (
            <SplitTestLabLens data={data} compact={compact} />
          )}
          {dashboardLens === "ai-brain" && (
            <AiBrainLens data={data} compact={compact} />
          )}
        </>
      ) : (
        <div className="p-8 text-xs text-[#E1392B]">
          Unable to load dashboard summary. Ensure your session is active.
        </div>
      )}
    </div>
  );
}
