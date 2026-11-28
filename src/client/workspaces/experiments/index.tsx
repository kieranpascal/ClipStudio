import { AlertTriangle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useExperimentsQuery } from "../../api/experiments";
import {
  StudioKpiStrip,
  StudioPageHeader,
  StudioSubNavBar,
} from "../../components/chrome/StudioChrome";
import { ReadyWinnersBanner } from "../../components/chrome/ReadyWinnersBanner";
import { useUiStore } from "../../stores/uiStore";
import { ActiveTestsSubView } from "./ActiveTestsSubView";
import { AttributionSankeySubView } from "./AttributionSankeySubView";
import { ConversionDiagnosticsStrip } from "./ConversionDiagnosticsStrip";
import { ConversionHeatmapSubView } from "./ConversionHeatmapSubView";
import { SponsorHealthSubView } from "./SponsorHealthSubView";
import { VelocityForecastSubView } from "./VelocityForecastSubView";

type ExperimentsSubViewId = "tests" | "sankey" | "velocity" | "heatmap" | "sponsors";

export function ExperimentsWorkspace() {
  const { activeSubView: storeSubView, dataMode, setDataMode } = useUiStore();
  const [subView, setSubView] = useState<ExperimentsSubViewId>("tests");
  useEffect(() => {
    if (
      storeSubView === "tests" ||
      storeSubView === "sankey" ||
      storeSubView === "velocity" ||
      storeSubView === "heatmap" ||
      storeSubView === "sponsors"
    ) {
      setSubView(storeSubView);
    }
  }, [storeSubView]);
  const [scopeFilter, setScopeFilter] = useState<string>("all");
  const [days, setDays] = useState<number>(30);

  const expQuery = useExperimentsQuery();
  const experiments = expQuery.data?.experiments || [];
  const summary = expQuery.data?.summary;

  return (
    <div className="min-h-full flex flex-col">
      <StudioPageHeader
        section="06 · Split-Test & ROI Lab"
        title="Hybrid Split-Tests, Thompson Bandits & Attribution Lab"
        subtitle="Classic A/B Z-Tests + Thompson Sampling Multi-Armed Bandits, real SQLite Attribution Sankey, 30d MA Velocity & 90d Forecast, 24x7 Heatmap & Sponsor Health."
        metaItems={[
          { label: `${summary?.running ?? 0} RUNNING`, emphasis: "crimson" },
          { label: `${summary?.completed ?? 0} COMPLETED`, emphasis: "emerald" },
          { label: dataMode === "live" ? "LIVE SQLITE" : "FORECAST SIM", emphasis: dataMode === "live" ? "emerald" : "default" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-0.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-xs">
              {(["live", "forecast"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDataMode(m)}
                  className={`px-2.5 py-1 rounded-xs font-mono text-[11px] font-semibold ${
                    dataMode === m
                      ? m === "live"
                        ? "bg-[#10B981] text-[#0B0E14]"
                        : "bg-[#F59E0B] text-[#0B0E14]"
                      : "text-slate-500"
                  }`}
                >
                  {m === "live" ? "Live Data" : "Forecast Simulation"}
                </button>
              ))}
            </div>

            <select
              aria-label="Analytics lookback window"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-mono text-xs"
            >
              <option value={14}>14 Days</option>
              <option value={30}>30 Days</option>
              <option value={90}>90 Days</option>
            </select>
          </div>
        }
      />

      {dataMode === "forecast" && (
        <div className="mx-5 mt-3 px-3.5 py-2 rounded-xs border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-xs text-[#F59E0B] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            <strong>Forecast Simulation Active:</strong> Modeled 90-day curves and pipeline projections supplement your real SQLite baseline. Switch to <strong>Live Data</strong> for zero-simulation telemetry.
          </span>
        </div>
      )}

      <StudioKpiStrip
        items={[
          {
            id: "active-tests",
            label: "Active Experiments",
            value: String(summary?.running ?? 0),
            subtext: `${experiments.length} total · Thompson Bandits & A/B`,
            tone: "crimson",
          },
          {
            id: "completed-tests",
            label: "Winners Locked",
            value: String(summary?.completed ?? 0),
            subtext: `${summary?.promoted ?? 0} promoted to SelfMem Playbook`,
            tone: "emerald",
          },
          {
            id: "total-exposures",
            label: "Tracked Exposures",
            value: experiments
              .reduce((s, e) => s + e.totalExposures, 0)
              .toLocaleString(),
            subtext: `${experiments.reduce((s, e) => s + e.totalConversions, 0)} conversions across arms`,
            tone: "default",
          },
          {
            id: "arm-revenue",
            label: "Experiment Revenue",
            value: `$${experiments.reduce((s, e) => s + e.totalRevenueUsd, 0).toFixed(2)}`,
            subtext: "Direct arm-attributed USD in SQLite",
            tone: "emerald",
          },
        ]}
      />

      <StudioSubNavBar<ExperimentsSubViewId>
        value={subView}
        onChange={setSubView}
        tabs={[
          { id: "tests", label: "Active Tests & Bandits", count: summary?.running ?? 0 },
          { id: "sankey", label: "Attribution Sankey" },
          { id: "velocity", label: "Velocity & 90d Forecast" },
          { id: "heatmap", label: "24x7 Heatmap" },
          { id: "sponsors", label: "Sponsor Health & Clip ROI" },
        ]}
      />

      <ReadyWinnersBanner />

      <div className="flex-1">
        {expQuery.isLoading && subView === "tests" ? (
          <div className="p-12 flex items-center justify-center gap-2 text-xs font-mono text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#E1392B]" />
            <span>Loading Split-Test &amp; ROI Lab...</span>
          </div>
        ) : (
          <>
            {subView === "tests" && (
              <>
                <ConversionDiagnosticsStrip />
                <ActiveTestsSubView
                  experiments={experiments}
                  scopeFilter={scopeFilter}
                  onScopeFilterChange={setScopeFilter}
                />
              </>
            )}
            {subView === "sankey" && <AttributionSankeySubView mode={dataMode} days={days} />}
            {subView === "velocity" && <VelocityForecastSubView mode={dataMode} days={days} />}
            {subView === "heatmap" && <ConversionHeatmapSubView mode={dataMode} days={days} />}
            {subView === "sponsors" && <SponsorHealthSubView mode={dataMode} />}
          </>
        )}
      </div>
    </div>
  );
}
