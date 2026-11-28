import { AlertTriangle, CheckCircle2, Flame, Loader2, ShieldAlert } from "lucide-react";
import type { DataMode } from "../../../shared/types";
import { useSponsorHealthQuery } from "../../api/experiments";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { CohortLtvKillSwitchPanel } from "./CohortLtvKillSwitchPanel";

export function SponsorHealthSubView({ mode = "live" }: { mode?: DataMode }) {
  const { data, isLoading } = useSponsorHealthQuery();

  if (isLoading) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-xs font-mono text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#E1392B]" />
        <span>Loading sponsor pacing &amp; clip ROI ledger...</span>
      </div>
    );
  }

  const sponsors = data?.sponsors || [];
  const ledger = data?.clipRoiLedger || [];
  const summary = data?.summary;

  return (
    <div className="p-5 space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">ACTIVE SPONSOR DEALS</div>
          <div className="font-mono text-lg font-bold tabular-nums">{summary?.totalActiveDeals ?? 0}</div>
        </div>
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">CONTRACT PIPELINE</div>
          <div className="font-mono text-lg font-bold tabular-nums text-[#10B981]">
            ${(summary?.totalContractValueUsd ?? 0).toLocaleString()}
          </div>
        </div>
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">BURN ALERTS</div>
          <div className="font-mono text-lg font-bold tabular-nums text-[#E1392B]">
            {summary?.burnAlertsCount ?? 0}
          </div>
        </div>
        <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">RENEWAL ALERTS</div>
          <div className="font-mono text-lg font-bold tabular-nums text-[#F59E0B]">
            {summary?.renewalAlertsCount ?? 0}
          </div>
        </div>
      </div>

      {/* Sponsor Pacing & Burn Rate */}
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Sponsor Deal Pacing, Burn Rate & Effective CPM"
          detail={`${sponsors.length} sponsor deals tracked from SQLite`}
          rightSlot={<Flame className="w-4 h-4 text-[#E1392B]" />}
        />

        {sponsors.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No sponsor deals in SQLite yet. Create sponsor deals in Workspace 5 (Affiliates &amp; Funnels).
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sponsors.map((sp) => (
              <div
                key={sp.id}
                className={`p-3.5 rounded-xs border space-y-2.5 ${
                  sp.healthStatus === "burn_alert"
                    ? "border-[#E1392B]/60 bg-[#E1392B]/5"
                    : sp.healthStatus === "renewal_due"
                      ? "border-[#F59E0B]/60 bg-[#F59E0B]/5"
                      : "border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-sm font-bold">{sp.brand}</div>
                    <div className="font-mono text-[10px] text-slate-500 uppercase">
                      {sp.dealModel || "flat_fee"} · {sp.status}
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[10px] font-semibold inline-flex items-center gap-1 ${
                      sp.healthStatus === "burn_alert"
                        ? "text-[#E1392B]"
                        : sp.healthStatus === "renewal_due" || sp.healthStatus === "watch"
                          ? "text-[#F59E0B]"
                          : "text-[#10B981]"
                    }`}
                  >
                    {sp.healthStatus === "burn_alert" ? (
                      <><ShieldAlert className="w-3.5 h-3.5" /><span>BURN ALERT</span></>
                    ) : sp.healthStatus === "renewal_due" ? (
                      <><AlertTriangle className="w-3.5 h-3.5" /><span>RENEWAL</span></>
                    ) : (
                      <><CheckCircle2 className="w-3.5 h-3.5" /><span>HEALTHY</span></>
                    )}
                  </span>
                </div>

                <div>
                  <div className="flex justify-between font-mono text-[10px] text-slate-500 mb-1">
                    <span>Deliverables Pacing</span>
                    <span>{sp.deliverablesCompleted}/{sp.deliverablesContracted} ({sp.pacingPct}%)</span>
                  </div>
                  <div className="h-1.5 rounded-[1px] bg-[#E2E8F0] dark:bg-[#080A0F] overflow-hidden">
                    <div className="h-full bg-[#10B981]" style={{ width: `${sp.pacingPct}%` }} />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#DCE2EC] dark:border-[#252C3B] font-mono text-[10px] tabular-nums">
                  <div>
                    <div className="text-slate-500">EFF. CPM</div>
                    <div className="font-bold">${sp.effectiveCpmUsd.toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">BURN CTR/$100</div>
                    <div className="font-bold">{sp.burnRateCtrPer100Usd.toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">30D ROI</div>
                    <div className="font-bold text-[#10B981]">{sp.avg30dRoiPct}%</div>
                  </div>
                </div>

                {sp.alertReason && (
                  <div className="text-[11px] text-slate-400 font-mono">{sp.alertReason}</div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Per-Clip ROI & LTV Ledger */}
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Per-Clip ROI & LTV Attribution Ledger"
          detail="Live SQLite clicks, opt-ins, evergreen recurring vs quick-trend CPA per clip"
        />

        <div className="overflow-x-auto border border-[#DCE2EC] dark:border-[#252C3B] rounded-xs">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#F8FAFC] dark:bg-[#0E1117] border-b border-[#DCE2EC] dark:border-[#252C3B] font-mono text-[10px] text-slate-500">
              <tr>
                <th className="py-2 px-3">Clip</th>
                <th className="py-2 px-3">Platform</th>
                <th className="py-2 px-3 text-right">Views</th>
                <th className="py-2 px-3 text-right">Clicks / Opt-Ins</th>
                <th className="py-2 px-3 text-right">Conv.</th>
                <th className="py-2 px-3 text-right">Evergreen ($)</th>
                <th className="py-2 px-3 text-right">CPA / Bounty ($)</th>
                <th className="py-2 px-3 text-right">EPC / RPM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE2EC] dark:divide-[#252C3B] font-mono tabular-nums">
              {ledger.map((row) => (
                <tr key={row.clipId} className="hover:bg-[#F8FAFC] dark:hover:bg-[#0E1117]">
                  <td className="py-2 px-3 font-sans font-semibold max-w-[240px] truncate">{row.title}</td>
                  <td className="py-2 px-3 text-[11px] text-slate-500">{row.platform}</td>
                  <td className="py-2 px-3 text-right">{row.views.toLocaleString()}</td>
                  <td className="py-2 px-3 text-right">{row.clicks} / {row.optins}</td>
                  <td className="py-2 px-3 text-right">{row.conversions}</td>
                  <td className="py-2 px-3 text-right text-[#10B981]">${row.evergreenRevenueUsd.toFixed(2)}</td>
                  <td className="py-2 px-3 text-right text-[#F59E0B]">${row.quickTrendRevenueUsd.toFixed(2)}</td>
                  <td className="py-2 px-3 text-right font-bold">${row.epcUsd.toFixed(2)} / ${row.rpmUsd.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <CohortLtvKillSwitchPanel mode={mode} />
    </div>
  );
}
