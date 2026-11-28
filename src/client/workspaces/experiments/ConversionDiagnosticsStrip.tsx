import { AlertTriangle, ArrowRight, CheckCircle2, Wrench } from "lucide-react";
import { useConversionFunnelDiagnosticsQuery } from "../../api/conversionApex";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function ConversionDiagnosticsStrip() {
  const { setActiveWorkspace, setUiMode } = useUiStore();
  const diagQuery = useConversionFunnelDiagnosticsQuery();
  const diag = diagQuery.data;

  if (!diag) return null;

  return (
    <section className="mx-5 mt-4 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
      <StudioSectionHeader
        zone="telemetry"
        title="End-to-End Conversion Funnel Diagnostics (DM → /lm → /lp → Opt-In → /go → Upsell → Revenue)"
        detail={`DM Variants: ${diag.dmVariantSummary.activeVariants} active (Top CTR ${diag.dmVariantSummary.topVariantCtrPct}%) · /lm Avg CTA CTR ${diag.leadMagnetSummary.avgCtaCtrPct}% · Watchdog Leaks: ${diag.watchdogLeaksCount}`}
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2">
        {diag.stages.map((st) => (
          <div
            key={st.stageKey}
            className={`p-2.5 rounded-xs border text-xs space-y-1 ${
              st.healthStatus === "leak"
                ? "border-[#E1392B]/50 bg-[#E1392B]/5"
                : st.healthStatus === "healthy"
                  ? "border-[#10B981]/35 bg-[#F8FAFC] dark:bg-[#0E1117]"
                  : "border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            }`}
          >
            <div className="font-mono text-[10px] text-slate-500 truncate">{st.label}</div>
            <div className="font-mono text-base font-bold tabular-nums">
              {st.revenueUsd !== undefined ? `$${st.revenueUsd.toFixed(2)}` : st.count}
            </div>
            <div className="font-mono text-[10px] flex justify-between tabular-nums">
              <span className="text-[#10B981]">{st.conversionRatePct}% conv</span>
              <span className="text-slate-400">-{st.dropOffPct}%</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {diag.fixes.map((fix) => (
          <button
            key={fix.id}
            type="button"
            onClick={() => {
              setUiMode("pro");
              setActiveWorkspace(fix.targetWorkspace, fix.targetSubView);
            }}
            className={`h-7 px-2.5 rounded-xs border text-[11px] font-semibold inline-flex items-center gap-1.5 ${
              fix.severity === "crimson"
                ? "border-[#E1392B] bg-[#E1392B]/10 text-[#E1392B]"
                : fix.severity === "amber"
                  ? "border-[#F59E0B]/60 bg-[#F59E0B]/10 text-[#F59E0B]"
                  : "border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981]"
            }`}
          >
            {fix.severity === "crimson" ? (
              <AlertTriangle className="w-3 h-3" />
            ) : fix.severity === "emerald" ? (
              <CheckCircle2 className="w-3 h-3" />
            ) : (
              <Wrench className="w-3 h-3" />
            )}
            <span>{fix.label}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        ))}
      </div>
    </section>
  );
}
