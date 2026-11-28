import { BarChart3, RefreshCw } from "lucide-react";
import { useState } from "react";
import { useNetMarginLedgerQuery } from "../../api/fleetMarginOps";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";

export function NetMarginLedgerCard() {
  const [days, setDays] = useState(30);
  const [tab, setTab] = useState<"clips" | "missions">("clips");
  const query = useNetMarginLedgerQuery(days);
  const data = query.data;
  const s = data?.summary;

  return (
    <section className="xl:col-span-12 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
      <StudioSectionHeader
        zone="telemetry"
        title="Per-Clip & Per-Mission Net Profit Margin Ledger (Live SQLite Math)"
        detail="Real Attributed Revenue - Compute Spend - Paid Cloud Media Spend + ROI Throttler local savings"
        rightSlot={
          <div className="flex items-center gap-2 text-xs">
            <select
              aria-label="Margin ledger window"
              value={days}
              onChange={(e) => setDays(Number(e.target.value) || 30)}
              className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[11px]"
            >
              <option value={7}>Last 7d</option>
              <option value={30}>Last 30d</option>
              <option value={90}>Last 90d</option>
            </select>
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] font-mono text-[11px] inline-flex items-center gap-1"
            >
              <RefreshCw className={`w-3 h-3 ${query.isFetching ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <BarChart3 className="w-4 h-4 text-[#10B981]" />
          </div>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 font-mono tabular-nums text-xs">
        <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
          <div className="text-[10px] text-slate-500">REAL ATTRIBUTED REV</div>
          <div className="font-bold text-[#10B981]">
            ${(s?.totalRealRevenueUsd ?? 0).toFixed(2)}
          </div>
        </div>
        <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
          <div className="text-[10px] text-slate-500">COMPUTE + MEDIA SPEND</div>
          <div className="font-bold text-[#E1392B]">
            ${(s?.totalSpendUsd ?? 0).toFixed(4)}
          </div>
        </div>
        <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
          <div className="text-[10px] text-slate-500">NET PROFIT</div>
          <div className="font-bold text-[#10B981]">
            ${(s?.totalNetProfitUsd ?? 0).toFixed(2)}
          </div>
        </div>
        <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
          <div className="text-[10px] text-slate-500">OVERALL NET MARGIN</div>
          <div className="font-bold">{(s?.overallNetMarginPct ?? 100).toFixed(1)}%</div>
        </div>
        <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
          <div className="text-[10px] text-slate-500">ROI THROTTLER SAVED</div>
          <div className="font-bold text-[#38BDF8]">
            ${(s?.roiThrottlerSavingsUsd ?? 0).toFixed(4)} ({s?.throttledLocalDecisionsCount ?? 0} local)
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setTab("clips")}
          className={`h-7 px-3 rounded-xs font-semibold border ${
            tab === "clips"
              ? "border-[#10B981] bg-[#10B981]/15 text-[#10B981]"
              : "border-[#CDD5E0] dark:border-[#252C3B] text-slate-500"
          }`}
        >
          Per-Clip Net Margin ({data?.byClip.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setTab("missions")}
          className={`h-7 px-3 rounded-xs font-semibold border ${
            tab === "missions"
              ? "border-[#10B981] bg-[#10B981]/15 text-[#10B981]"
              : "border-[#CDD5E0] dark:border-[#252C3B] text-slate-500"
          }`}
        >
          Per-Mission Net Margin ({data?.byMission.length ?? 0})
        </button>
      </div>

      <div className="overflow-x-auto border border-[#DCE2EC] dark:border-[#252C3B] rounded-xs">
        {tab === "clips" ? (
          <table className="w-full text-left text-xs font-mono tabular-nums">
            <thead className="bg-[#F3F5F8] dark:bg-[#0E1117] text-[10px] text-slate-500">
              <tr>
                <th className="p-2">Clip</th>
                <th className="p-2">Views</th>
                <th className="p-2">Real Rev</th>
                <th className="p-2">Compute</th>
                <th className="p-2">Paid Media</th>
                <th className="p-2">Net Profit</th>
                <th className="p-2">Margin %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE2EC] dark:divide-[#252C3B]">
              {(data?.byClip || []).slice(0, 10).map((row) => (
                <tr key={row.clipId}>
                  <td className="p-2 font-sans font-medium max-w-[240px] truncate">{row.title}</td>
                  <td className="p-2">{row.views.toLocaleString()}</td>
                  <td className="p-2 text-[#10B981]">${row.realRevenueUsd.toFixed(2)}</td>
                  <td className="p-2">${row.computeSpendUsd.toFixed(4)}</td>
                  <td className="p-2">${row.paidMediaSpendUsd.toFixed(4)}</td>
                  <td className="p-2 font-bold">${row.netProfitUsd.toFixed(2)}</td>
                  <td className="p-2">{row.netMarginPct.toFixed(1)}%</td>
                </tr>
              ))}
              {(data?.byClip || []).length === 0 && (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-slate-500">
                    No clips recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left text-xs font-mono tabular-nums">
            <thead className="bg-[#F3F5F8] dark:bg-[#0E1117] text-[10px] text-slate-500">
              <tr>
                <th className="p-2">Mission</th>
                <th className="p-2">Status</th>
                <th className="p-2">Real Rev</th>
                <th className="p-2">Compute</th>
                <th className="p-2">Paid Media</th>
                <th className="p-2">Net Profit</th>
                <th className="p-2">Margin %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE2EC] dark:divide-[#252C3B]">
              {(data?.byMission || []).map((row) => (
                <tr key={row.missionId}>
                  <td className="p-2 font-sans font-medium max-w-[260px] truncate">{row.prompt}</td>
                  <td className="p-2 uppercase text-[10px]">{row.status}</td>
                  <td className="p-2 text-[#10B981]">${row.realRevenueUsd.toFixed(2)}</td>
                  <td className="p-2">${row.computeSpendUsd.toFixed(4)}</td>
                  <td className="p-2">${row.paidMediaSpendUsd.toFixed(4)}</td>
                  <td className="p-2 font-bold">${row.netProfitUsd.toFixed(2)}</td>
                  <td className="p-2">{row.netMarginPct.toFixed(1)}%</td>
                </tr>
              ))}
              {(data?.byMission || []).length === 0 && (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-slate-500">
                    No missions recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
