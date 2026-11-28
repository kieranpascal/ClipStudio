import { Compass, FileText, Layers } from "lucide-react";
import { useState } from "react";
import type { ExperimentWithMetrics } from "../../../shared/types";
import { useContextualBanditSlicesQuery } from "../../api/apexQuantFleet";
import { useLeadMagnetAnalyticsQuery } from "../../api/conversionApex";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";

export function ContextualBanditSlicesPanel({
  experiments,
}: {
  experiments: ExperimentWithMetrics[];
}) {
  const banditExps = experiments.filter((e) => e.strategy === "thompson_bandit");
  const [selectedId, setSelectedId] = useState("");
  const activeId = selectedId || banditExps[0]?.id || experiments[0]?.id || "";
  const slicesQuery = useContextualBanditSlicesQuery(activeId);
  const lmQuery = useLeadMagnetAnalyticsQuery();
  const report = slicesQuery.data;
  const lmData = lmQuery.data;

  return (
    <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
      <StudioSectionHeader
        zone="telemetry"
        title="Contextual Multi-Armed Bandit Segments (Platform × Geo × Device)"
        detail={`Hierarchical Thompson Sampling · switches from global fallback to slice posterior at >= ${report?.sliceThresholdExposures ?? 10} exposures`}
        rightSlot={
          experiments.length > 0 && (
            <select
              aria-label="Inspect contextual slices for experiment"
              value={activeId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs"
            >
              {experiments.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          )
        }
      />

      {!report || report.segments.length === 0 ? (
        <div className="p-6 rounded-xs border border-dashed border-[#CDD5E0] dark:border-[#252C3B] text-center text-xs text-slate-500 font-mono">
          <Compass className="w-5 h-5 mx-auto mb-1 text-[#10B981]" />
          No contextual slices recorded yet for this experiment. Route /go/:slug traffic with platform/geo headers or record contextual outcomes to populate segments.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {report.segments.map((seg) => (
            <div
              key={seg.contextKey}
              className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-[#10B981] inline-flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5" />
                  {seg.contextKey}
                </span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] ${
                    seg.fallbackState === "active_slice"
                      ? "bg-[#10B981]/15 text-[#10B981]"
                      : "bg-[#F59E0B]/15 text-[#F59E0B]"
                  }`}
                >
                  {seg.fallbackState}
                </span>
              </div>
              <div className="font-mono text-[11px] flex justify-between text-slate-400">
                <span>{seg.totalExposures} exp · {seg.totalConversions} conv</span>
                <span>Lift {seg.liftPctVsBaseline >= 0 ? "+" : ""}{seg.liftPctVsBaseline}%</span>
              </div>
              {seg.winningArmLabel && (
                <div className="text-[11px]">
                  Winner: <span className="font-semibold">{seg.winningArmLabel}</span>
                </div>
              )}
              <div className="space-y-1 pt-1 border-t border-[#DCE2EC] dark:border-[#252C3B]">
                {seg.arms.map((arm) => (
                  <div key={arm.id} className="flex justify-between font-mono text-[10px] tabular-nums">
                    <span className="truncate">{arm.armLabel}</span>
                    <span>
                      {arm.exposures}e / {arm.conversions}c ({arm.conversionRatePct}%) · P {arm.winProbabilityPct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {lmData && lmData.items.length > 0 && (
        <div className="pt-3 border-t border-[#DCE2EC] dark:border-[#252C3B] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono font-bold text-[#10B981] inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>Lead Magnet (/lm) → /go Split-Test &amp; Conversion Lift</span>
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              {lmData.summary.totalViews} views · {lmData.summary.totalCtaClicks} CTA clicks ({lmData.summary.avgCtaCtrPct}%) · +{lmData.summary.lmToGoLiftPct}% vs Bio
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
            {lmData.items.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] font-mono text-[11px] space-y-1"
              >
                <div className="font-semibold text-slate-200 truncate">/lm/{item.slug} · {item.title}</div>
                <div className="text-slate-400">
                  {item.views} views → {item.ctaClicks} CTA ({item.ctaCtrPct}%) → {item.goClicks} /go clicks
                </div>
                <div className="text-[#10B981]">
                  Var A {item.variantACtrPct}% vs Var B {item.variantBCtrPct}% (Lift {item.variantBLiftPct >= 0 ? "+" : ""}{item.variantBLiftPct}%)
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
