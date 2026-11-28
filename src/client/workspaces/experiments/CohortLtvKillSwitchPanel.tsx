import { OctagonAlert, PauseCircle, TrendingUp } from "lucide-react";
import type { DataMode, KillSwitchAlert } from "../../../shared/types";
import { useUpdateOfferMutation } from "../../api/affiliates";
import { useCohortLtvQuery } from "../../api/apexQuantFleet";
import { useUpdateExperimentMutation } from "../../api/experiments";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function CohortLtvKillSwitchPanel({ mode }: { mode: DataMode }) {
  const { pushToast } = useUiStore();
  const ltvQuery = useCohortLtvQuery(mode);
  const pauseExpMut = useUpdateExperimentMutation();
  const pauseOfferMut = useUpdateOfferMutation();

  const data = ltvQuery.data;

  async function handlePauseAlert(alert: KillSwitchAlert) {
    if (alert.targetType === "experiment") {
      await pauseExpMut.mutateAsync({ id: alert.targetId, patch: { status: "paused" } });
    } else if (alert.targetType === "offer") {
      await pauseOfferMut.mutateAsync({ id: alert.targetId, patch: { status: "paused" } });
    }
    void ltvQuery.refetch();
    pushToast({ title: "Kill-Switch Paused Target", detail: alert.title, tone: "amber" });
  }

  return (
    <div className="space-y-5">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Churn-Adjusted Cohort LTV (30 / 90 / 365d) & Incrementality Holdout"
          detail={
            data?.isSimulatedForecast
              ? "Forecast Simulation active — 90d/365d curves model churn-adjusted renewals beyond SQLite actuals"
              : "Live SQLite actuals — initial conversions, recurring renewals & refund clawbacks separated"
          }
          rightSlot={<TrendingUp className="w-4 h-4 text-[#10B981]" />}
        />

        {data && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 font-mono tabular-nums text-xs">
              <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
                <div className="text-[10px] text-slate-500">INITIAL REV (LIVE)</div>
                <div className="font-bold">${data.summary.realInitialRevenueUsd.toFixed(2)}</div>
              </div>
              <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
                <div className="text-[10px] text-slate-500">RENEWALS (LIVE)</div>
                <div className="font-bold text-[#10B981]">${data.summary.realRenewalRevenueUsd.toFixed(2)}</div>
              </div>
              <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
                <div className="text-[10px] text-slate-500">CLAWBACKS</div>
                <div className="font-bold text-[#E1392B]">
                  -${data.summary.realRefundClawbackUsd.toFixed(2)} ({data.summary.avgClawbackRatePct}%)
                </div>
              </div>
              <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
                <div className="text-[10px] text-slate-500">INCREMENTAL LIFT</div>
                <div className="font-bold text-[#10B981]">
                  {data.incrementality.incrementalLiftPct >= 0 ? "+" : ""}
                  {data.incrementality.incrementalLiftPct}% ({data.incrementality.holdoutExposures} holdout)
                </div>
              </div>
              <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
                <div className="text-[10px] text-slate-500">EST. PAYBACK</div>
                <div className="font-bold">{data.summary.estimatedPaybackDays} days</div>
              </div>
            </div>

            <div className="overflow-x-auto border border-[#DCE2EC] dark:border-[#252C3B] rounded-xs">
              <table className="w-full text-left text-xs border-collapse font-mono tabular-nums">
                <thead className="bg-[#F8FAFC] dark:bg-[#0E1117] border-b border-[#DCE2EC] dark:border-[#252C3B] text-[10px] text-slate-500">
                  <tr>
                    <th className="py-2 px-3">Network / Offer</th>
                    <th className="py-2 px-3 text-right">Initial ($)</th>
                    <th className="py-2 px-3 text-right">Renewals ($)</th>
                    <th className="py-2 px-3 text-right">Clawback %</th>
                    <th className="py-2 px-3 text-right">30d Net</th>
                    <th className="py-2 px-3 text-right">90d Net</th>
                    <th className="py-2 px-3 text-right">365d Net</th>
                    <th className="py-2 px-3 text-right">Payback</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE2EC] dark:divide-[#252C3B]">
                  {data.networkCurves.map((c) => (
                    <tr key={c.network}>
                      <td className="py-2 px-3 font-sans font-semibold">{c.network}</td>
                      <td className="py-2 px-3 text-right">${c.initialRevenueUsd.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right text-[#10B981]">${c.recurringRenewalUsd.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right text-[#E1392B]">{c.clawbackRatePct}%</td>
                      <td className="py-2 px-3 text-right">${c.netLtv30dUsd.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right">${c.netLtv90dUsd.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right font-bold text-[#10B981]">
                        ${c.netLtv365dUsd.toFixed(2)}
                        {c.isSimulatedCurve ? " (sim)" : ""}
                      </td>
                      <td className="py-2 px-3 text-right">{c.paybackDays}d</td>
                    </tr>
                  ))}
                  {data.networkCurves.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-4 text-center text-slate-500">
                        No attribution cashflow events recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Stop Losing Money · Kill-Switch Alerts"
          detail={`${data?.killSwitchAlerts.length ?? 0} flagged underperformer(s) or high-clawback paths`}
          rightSlot={<OctagonAlert className="w-4 h-4 text-[#E1392B]" />}
        />
        <div className="space-y-2">
          {(data?.killSwitchAlerts || []).map((alert) => (
            <div
              key={alert.id}
              className="p-3 rounded-xs border border-[#E1392B]/40 bg-[#E1392B]/5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="space-y-0.5">
                <div className="font-semibold text-[#E1392B]">{alert.title}</div>
                <div className="text-[11px] text-slate-400">
                  {alert.reason} · {alert.recommendedAction}
                </div>
              </div>
              {alert.canPause && (
                <button
                  type="button"
                  onClick={() => void handlePauseAlert(alert)}
                  className="h-7 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  <span>1-Click Pause</span>
                </button>
              )}
            </div>
          ))}
          {(data?.killSwitchAlerts || []).length === 0 && (
            <div className="text-xs font-mono text-[#10B981]">
              All active experiments, offers, and /go links pass margin &amp; clawback thresholds.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
