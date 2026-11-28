import { Clock, Gem, Loader2, Play, Sparkles } from "lucide-react";
import { useState } from "react";
import { useEvMatrixQuery, useExecuteEvPlayMutation } from "../../../api/revenue";
import { StudioSectionHeader } from "../../../components/chrome/StudioChrome";
import { useStudioStore } from "../../../stores/studioStore";
import { useUiStore } from "../../../stores/uiStore";

type TrackFilter = "all" | "evergreen_recurring" | "quick_trend" | "clipping_bounty" | "hidden_gems";

export function EvMatrixPanel() {
  const [filter, setFilter] = useState<TrackFilter>("all");
  const { pushToast, setActiveWorkspace, setSelectedEntity } = useUiStore();
  const { setSelectedClipId, setActiveSubView: setStudioSubView } = useStudioStore();
  const matrixQuery = useEvMatrixQuery({
    track: filter === "hidden_gems" ? "all" : filter,
    limit: 24,
  });
  const execMut = useExecuteEvPlayMutation();

  const data = matrixQuery.data;
  const plays =
    filter === "hidden_gems" ? data?.hiddenGems || [] : data?.plays || [];

  return (
    <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
      <StudioSectionHeader
        zone="telemetry"
        title="Money-Backward Expected Value (EV) Matrix"
        detail={
          data
            ? `${data.matrixDimensions.signals} signals × ${data.matrixDimensions.offers} offers × ${data.matrixDimensions.bounties} bounties (${data.matrixDimensions.totalPairings} pairings) · Median ${data.baselines.medianClipViews.toLocaleString()} views`
            : "Computing Signal × Offer × Bounty EV..."
        }
        rightSlot={
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {(
              [
                ["all", "All Plays"],
                ["evergreen_recurring", "Evergreen LTV"],
                ["quick_trend", "Quick-Trend CPA"],
                ["clipping_bounty", "Bounties"],
                ["hidden_gems", "Hidden Gems"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`h-7 px-2.5 rounded-xs border font-semibold ${
                  filter === id
                    ? "border-[#E1392B] bg-[#E1392B]/10 text-[#E1392B]"
                    : "border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      {matrixQuery.isLoading ? (
        <div className="py-10 flex items-center justify-center gap-2 text-xs font-mono text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#E1392B]" />
          <span>Scoring Trend × Offer × Bounty EV pairings...</span>
        </div>
      ) : plays.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500">
          No EV pairings matched this filter. Seed starter data or add active offers &amp; signals.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {plays.slice(0, 12).map((play, idx) => (
            <div
              key={play.playId}
              className="p-3.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                    <span className="font-bold text-[#E1392B]">#{idx + 1}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-[2px] font-semibold ${
                        play.playCategory === "evergreen_recurring_ltv"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-[#10B981]"
                          : "bg-amber-500/15 text-amber-700 dark:text-[#F59E0B]"
                      }`}
                    >
                      {play.playCategory === "evergreen_recurring_ltv"
                        ? "EVERGREEN LTV"
                        : "TREND / BOUNTY"}
                    </span>
                    {play.isHiddenGem && (
                      <span className="px-1.5 py-0.5 rounded-[2px] bg-sky-500/15 text-sky-600 dark:text-sky-400 font-semibold inline-flex items-center gap-1">
                        <Gem className="w-3 h-3" />
                        <span>HIDDEN GEM</span>
                      </span>
                    )}
                    {play.windowStatus && (
                      <span
                        className={`px-1.5 py-0.5 rounded-[2px] font-semibold inline-flex items-center gap-1 ${
                          play.windowStatus === "expired_skip"
                            ? "bg-[#E1392B]/15 text-[#E1392B]"
                            : play.windowStatus === "closing_fast"
                              ? "bg-amber-500/15 text-amber-700 dark:text-[#F59E0B]"
                              : "bg-emerald-500/15 text-emerald-700 dark:text-[#10B981]"
                        }`}
                      >
                        <Clock className="w-2.5 h-2.5" />
                        <span>
                          {play.windowStatus === "expired_skip"
                            ? "EXPIRED · SKIP"
                            : play.windowStatus === "closing_fast"
                              ? `CLOSING ${play.peakWindowRemainingHours ?? 0}H`
                              : `PRIME ${play.peakWindowRemainingHours ?? 0}H`}
                        </span>
                        <span className="opacity-75">· t½ {play.decayHalfLifeHours ?? 48}h</span>
                      </span>
                    )}
                    <span className="text-slate-500">CONF {play.confidenceScore}%</span>
                  </div>
                  <h4 className="font-display text-sm font-bold truncate mt-1">
                    {play.partnerName} × {play.signalTitle}
                  </h4>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono text-lg font-bold text-emerald-700 dark:text-[#10B981] tabular-nums">
                    ${play.expectedValueUsd.toFixed(2)}
                  </div>
                  <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                    ${play.evPer1kViewsUsd.toFixed(2)} / 1k views
                  </div>
                </div>
              </div>

              <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#E2E8F0] dark:border-[#252C3B] font-mono text-[10px] text-slate-600 dark:text-slate-300 space-y-1">
                <div>{play.math.formulaSummary}</div>
                <div className="flex flex-wrap gap-3 text-slate-500">
                  <span>Ad: ${play.math.adRevenueComponentUsd.toFixed(2)}</span>
                  <span>CTA: ${play.math.directCtaComponentUsd.toFixed(2)}</span>
                  <span>12m LTV: ${play.math.ltvOptInComponentUsd.toFixed(2)}</span>
                  <span>Bounty: ${play.math.bountyComponentUsd.toFixed(2)}</span>
                </div>
              </div>

              {play.hiddenGemReason && (
                <div className="text-[11px] text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{play.hiddenGemReason}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-500 truncate">
                  {play.suggestedHookAngle}
                </span>
                <button
                  type="button"
                  disabled={execMut.isPending}
                  onClick={async () => {
                    const res = await execMut.mutateAsync({
                      playId: play.playId,
                      signalId: play.signalId,
                      offerId: play.offerId,
                      bountyId: play.bountyId,
                      buildFunnelStack: true,
                    });
                    pushToast({
                      title: `EV Play Executed ($${play.expectedValueUsd.toFixed(2)} EV)`,
                      detail: `Clip ${res.clipId}${res.leadMagnetSlug ? ` · /lm/${res.leadMagnetSlug}` : ""}`,
                      tone: "emerald",
                    });
                    setSelectedClipId(res.clipId);
                    setSelectedEntity({ id: res.clipId, type: "clip", label: res.clipTitle });
                    setStudioSubView("cut-studio");
                    setActiveWorkspace("studio");
                  }}
                  className="h-7 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                >
                  <Play className="w-3 h-3" />
                  <span>Execute Play</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
