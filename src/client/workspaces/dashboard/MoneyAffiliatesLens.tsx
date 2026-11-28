import { Coins, GitBranch, Mail, Repeat, Zap } from "lucide-react";
import type { DashboardSummaryResponse } from "../../../shared/types";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function MoneyAffiliatesLens({
  data,
  compact,
}: {
  data: DashboardSummaryResponse;
  compact: boolean;
}) {
  const { setSelectedEntity, setActiveWorkspace } = useUiStore();
  const { evergreen, quickTrendAndBounties, funnelMetrics, attributionFlow, sponsors } = data.money;
  const pad = compact ? "p-3" : "p-4";

  return (
    <div className={`${compact ? "p-3.5 space-y-3.5" : "p-5 space-y-5"} flex-1`}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-xs">
        <span className="font-mono text-[11px] text-slate-500">
          LIVE SQLITE MONETIZATION · {sponsors.filter((s) => s.recordType === "sponsor_deal").length} SPONSOR DEALS · {quickTrendAndBounties.bountiesCount} BOUNTY POOLS
        </span>
        <div className="flex items-center gap-2">
          <a
            href="/mediakit"
            target="_blank"
            rel="noopener noreferrer"
            className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] font-mono text-[11px] inline-flex items-center hover:border-[#10B981]"
          >
            /mediakit
          </a>
          <button
            type="button"
            onClick={() => setActiveWorkspace("affiliates")}
            className="h-7 px-3 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold hover:bg-[#c83024]"
          >
            Open Affiliates &amp; Funnels Desk
          </button>
        </div>
      </div>
      {/* Dual-Track Revenue Split */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Track 1: Evergreen Recurring / Yearly / Lifetime MRR & LTV */}
        <section
          className={`rounded-xs border border-emerald-500/35 bg-white dark:bg-[#151922] ${pad} space-y-3`}
        >
          <StudioSectionHeader
            zone="telemetry"
            title="Evergreen Recurring · Yearly · Lifetime LTV"
            detail={`${evergreen.offersCount} recurring offers`}
            rightSlot={
              <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#10B981] tabular-nums">
                <Repeat className="w-3.5 h-3.5" />
                ${evergreen.realRevenueUsd.toFixed(2)} live
              </span>
            }
          />

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
              <div className="text-[10px] font-mono text-slate-500">AVG 12M LTV</div>
              <div className="font-mono text-sm font-bold text-[#10B981] tabular-nums mt-0.5">
                ${evergreen.avgEst12mLtvUsd.toFixed(2)}
              </div>
            </div>
            <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
              <div className="text-[10px] font-mono text-slate-500">LIFETIME LTV</div>
              <div className="font-mono text-sm font-bold tabular-nums mt-0.5">
                ${evergreen.avgEstLifetimeLtvUsd.toFixed(2)}
              </div>
            </div>
            <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
              <div className="text-[10px] font-mono text-slate-500">
                {evergreen.forecastMonthlyMrrUsd !== null ? "FORECAST MRR" : "CONVERSIONS"}
              </div>
              <div className="font-mono text-sm font-bold tabular-nums mt-0.5 text-[#F59E0B]">
                {evergreen.forecastMonthlyMrrUsd !== null
                  ? `$${evergreen.forecastMonthlyMrrUsd.toFixed(0)}/mo`
                  : evergreen.recurringConversions}
              </div>
            </div>
          </div>

          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {evergreen.offers.map((offer) => (
              <div
                key={offer.id}
                onClick={() =>
                  setSelectedEntity({
                    id: offer.id,
                    type: "offer",
                    label: offer.partnerName,
                  })
                }
                className="px-3 py-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2 text-xs cursor-pointer hover:border-[#10B981]"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{offer.partnerName}</div>
                  <div className="font-mono text-[10px] text-slate-500 truncate">
                    {offer.payoutModel} · {offer.commissionPct}% revshare · {offer.cookieDays}d cookie
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-[#10B981] tabular-nums shrink-0">
                  EPC ${offer.estEpcUsd.toFixed(2)}
                </span>
              </div>
            ))}
            {evergreen.offers.length === 0 && (
              <div className="text-xs text-slate-500 py-4 text-center">
                No evergreen recurring offers recorded yet.
              </div>
            )}
          </div>
        </section>

        {/* Track 2: Quick-Trend CPA & Paid Clipping Bounties */}
        <section
          className={`rounded-xs border border-amber-500/35 bg-white dark:bg-[#151922] ${pad} space-y-3`}
        >
          <StudioSectionHeader
            zone="telemetry"
            title="Quick-Trend CPA & Clipping Bounties"
            detail={`${quickTrendAndBounties.offersCount} offers · ${quickTrendAndBounties.bountiesCount} bounties`}
            rightSlot={
              <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#F59E0B] tabular-nums">
                <Zap className="w-3.5 h-3.5" />
                ${quickTrendAndBounties.realRevenueUsd.toFixed(2)} live
              </span>
            }
          />

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
              <div className="text-[10px] font-mono text-slate-500">BOUNTY POOLS</div>
              <div className="font-mono text-sm font-bold text-[#F59E0B] tabular-nums mt-0.5">
                ${quickTrendAndBounties.totalBountyPoolUsd.toFixed(0)}
              </div>
            </div>
            <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
              <div className="text-[10px] font-mono text-slate-500">CPA / PAYOUTS</div>
              <div className="font-mono text-sm font-bold tabular-nums mt-0.5">
                {quickTrendAndBounties.cpaAndBountyConversions}
              </div>
            </div>
            <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
              <div className="text-[10px] font-mono text-slate-500">
                {quickTrendAndBounties.forecastShortTermUsd !== null
                  ? "FORECAST POOL"
                  : "ACTIVE TRACKS"}
              </div>
              <div className="font-mono text-sm font-bold tabular-nums mt-0.5">
                {quickTrendAndBounties.forecastShortTermUsd !== null
                  ? `$${quickTrendAndBounties.forecastShortTermUsd.toFixed(0)}`
                  : quickTrendAndBounties.offersCount}
              </div>
            </div>
          </div>

          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {quickTrendAndBounties.offers.map((offer) => (
              <div
                key={offer.id}
                onClick={() =>
                  setSelectedEntity({
                    id: offer.id,
                    type: "offer",
                    label: offer.partnerName,
                  })
                }
                className="px-3 py-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2 text-xs cursor-pointer hover:border-[#F59E0B]"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{offer.partnerName}</div>
                  <div className="font-mono text-[10px] text-slate-500 truncate">
                    {offer.track} · {offer.payoutModel}
                    {offer.bountyCpmUsd ? ` · $${offer.bountyCpmUsd}/1k CPM` : ""}
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-[#F59E0B] tabular-nums shrink-0">
                  {offer.bountyMaxPayoutUsd
                    ? `Max $${offer.bountyMaxPayoutUsd}`
                    : `EPC $${offer.estEpcUsd.toFixed(2)}`}
                </span>
              </div>
            ))}
            {quickTrendAndBounties.offers.length === 0 && (
              <div className="text-xs text-slate-500 py-4 text-center">
                No Quick-Trend CPA or Clipping Bounty pools tracked yet.
              </div>
            )}
          </div>
        </section>
      </div>

      {/* /go, /lp, Email Sequence Metrics + Compact Attribution Flow */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <section
          className={`rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] ${pad} space-y-3`}
        >
          <StudioSectionHeader
            zone="telemetry"
            title="/go, /lp & Email Metrics"
            detail={`${funnelMetrics.emailSequencesCount} sequences`}
            rightSlot={<Mail className="w-4 h-4 text-[#E1392B]" />}
          />
          <div className="grid grid-cols-2 gap-2 text-xs">
            {[
              { k: "/go Cloaked Links", v: funnelMetrics.cloakedLinksCount },
              { k: "/go Link Clicks", v: funnelMetrics.totalLinkClicks },
              { k: "Active /lp Pages", v: funnelMetrics.activeLandingPagesCount },
              { k: "/lp Page Views", v: funnelMetrics.totalLpViews },
              { k: "Opt-Ins / Rate", v: `${funnelMetrics.totalOptins} (${funnelMetrics.optinRatePct}%)` },
              { k: "Subscribers", v: funnelMetrics.totalSubscribers },
              { k: "Emails Sent / Sandbox", v: funnelMetrics.emailDeliveriesCount },
              { k: "Opens / Clicks", v: `${funnelMetrics.emailOpensCount} / ${funnelMetrics.emailClicksCount}` },
            ].map((item) => (
              <div
                key={item.k}
                className="p-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              >
                <div className="text-[10px] font-mono text-slate-500 truncate">{item.k}</div>
                <div className="font-mono text-sm font-bold tabular-nums mt-0.5">{item.v}</div>
              </div>
            ))}
          </div>
        </section>

        <section
          className={`xl:col-span-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] ${pad} space-y-3`}
        >
          <StudioSectionHeader
            zone="telemetry"
            title="Compact Attribution Flow Preview"
            detail="Content → /go → /lp → Attributed Conversion"
            rightSlot={
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                <GitBranch className="w-3.5 h-3.5" />
                {data.isSimulatedForecast ? "Forecast Simulation" : "Live SQLite Ledger"}
              </span>
            }
          />

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 items-stretch pt-1">
            {attributionFlow.nodes.map((node, idx) => (
              <div
                key={node.id}
                className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                  <span>STAGE 0{idx + 1}</span>
                  {node.isSimulated && (
                    <span className="px-1 py-0.2 bg-amber-500/15 text-[#F59E0B] rounded-[2px]">
                      SIM
                    </span>
                  )}
                </div>
                <div className="font-mono text-xl font-bold tabular-nums text-[#0B1120] dark:text-[#F8FAFC]">
                  {node.value}
                </div>
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                  <Coins className="w-3 h-3 text-[#10B981]" />
                  <span>{node.label}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
