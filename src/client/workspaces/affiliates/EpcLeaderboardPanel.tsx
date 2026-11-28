import { Award, Loader2, Pause, Play, Sparkles } from "lucide-react";
import { useState } from "react";
import { useUpdateOfferMutation } from "../../api/affiliates";
import {
  useAffiliateLeaderboardQuery,
  useSmartCtaMutation,
} from "../../api/phase9aRevenue";
import { useClipsQuery } from "../../api/studio";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";

export function EpcLeaderboardPanel() {
  const leaderboardQuery = useAffiliateLeaderboardQuery(true);
  const clipsQuery = useClipsQuery();
  const updateOffer = useUpdateOfferMutation();
  const smartCtaMut = useSmartCtaMutation();
  const { selectedClipId } = useStudioStore();
  const { pushToast } = useUiStore();

  const clips = clipsQuery.data?.clips || [];
  const [targetClipId, setTargetClipId] = useState("");
  const effectiveClipId = targetClipId || selectedClipId || clips[0]?.id || "";

  const offers = leaderboardQuery.data?.offers || [];
  const bounties = leaderboardQuery.data?.bounties || [];

  return (
    <div className="p-5 space-y-5 text-xs">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Affiliate EPC, Conversion Velocity & 12-Month Recurring LTV Leaderboard"
          detail="Ranked by real attributed EPC (Revenue / Clicks), LP opt-in rate, renewals & 12m LTV"
          rightSlot={
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] text-slate-500">TARGET CLIP:</span>
              <select
                aria-label="Target clip for Smart CTA assignment"
                value={effectiveClipId}
                onChange={(e) => setTargetClipId(e.target.value)}
                className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] max-w-[220px]"
              >
                {clips.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          }
        />

        {leaderboardQuery.isLoading ? (
          <div className="py-8 flex items-center justify-center gap-2 font-mono text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#E1392B]" />
            <span>Aggregating SQLite attribution metrics...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[10px] text-slate-500">
                  <th className="py-2 px-2.5">RANK / PARTNER</th>
                  <th className="py-2 px-2.5">EPC</th>
                  <th className="py-2 px-2.5">CLICKS / CONV</th>
                  <th className="py-2 px-2.5">OPT-IN %</th>
                  <th className="py-2 px-2.5">RENEWALS</th>
                  <th className="py-2 px-2.5">12M LTV</th>
                  <th className="py-2 px-2.5">TAGS</th>
                  <th className="py-2 px-2.5 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E2432] font-mono tabular-nums">
                {offers.map((row, idx) => (
                  <tr key={row.offerId} className="hover:bg-[#F3F5F8]/60 dark:hover:bg-[#1B212D]/60">
                    <td className="py-2 px-2.5 font-sans">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <Award
                          className={`w-3.5 h-3.5 ${
                            idx === 0 ? "text-[#F59E0B]" : "text-slate-400"
                          }`}
                        />
                        <span>#{idx + 1} {row.partnerName}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded-[2px] font-mono text-[9px] uppercase ${
                            row.status === "active"
                              ? "bg-[#10B981]/15 text-emerald-700 dark:text-[#10B981]"
                              : "bg-slate-500/15 text-slate-500"
                          }`}
                        >
                          {row.status}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">
                        {row.track} · {row.niche || "general"}
                        {row.linkedGoSlug ? ` · /go/${row.linkedGoSlug}` : ""}
                      </div>
                    </td>
                    <td className="py-2 px-2.5">
                      <span className="font-bold text-emerald-700 dark:text-[#10B981]">
                        ${row.epcUsd.toFixed(2)}
                      </span>
                      <span className="block text-[9px] text-slate-500 uppercase">
                        {row.epcSource}
                      </span>
                    </td>
                    <td className="py-2 px-2.5">
                      {row.realClicks} / {row.realConversions}
                      <span className="block text-[9px] text-slate-500">
                        {row.conversionVelocityPerWeek}/wk
                      </span>
                    </td>
                    <td className="py-2 px-2.5">{row.optInRatePct}%</td>
                    <td className="py-2 px-2.5">{row.renewalCount}</td>
                    <td className="py-2 px-2.5 font-bold">${row.est12mLtvUsd.toFixed(0)}</td>
                    <td className="py-2 px-2.5 text-[10px]">
                      {row.amazonAsin && <span className="block">ASIN:{row.amazonAsin}</span>}
                      {row.tiktokShopSku && <span className="block">SKU:{row.tiktokShopSku}</span>}
                      {!row.amazonAsin && !row.tiktokShopSku && "—"}
                    </td>
                    <td className="py-2 px-2.5 text-right font-sans">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={!effectiveClipId || smartCtaMut.isPending}
                          onClick={async () => {
                            const res = await smartCtaMut.mutateAsync({
                              clipId: effectiveClipId,
                              overrideOfferId: row.offerId,
                            });
                            pushToast({
                              title: `Assigned ${row.partnerName} to Clip`,
                              detail: res.ctaCopy,
                              tone: "emerald",
                            });
                          }}
                          className="h-7 px-2 rounded-xs bg-[#E1392B] text-white text-[10px] font-semibold inline-flex items-center gap-1 disabled:opacity-40"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Assign to Clip</span>
                        </button>
                        <button
                          type="button"
                          disabled={updateOffer.isPending}
                          onClick={() =>
                            void updateOffer.mutateAsync({
                              id: row.offerId,
                              patch: { status: row.status === "active" ? "paused" : "active" },
                            })
                          }
                          aria-label={row.status === "active" ? "Pause offer" : "Activate offer"}
                          className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[10px] font-semibold inline-flex items-center gap-1"
                        >
                          {row.status === "active" ? (
                            <>
                              <Pause className="w-3 h-3" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 text-[#10B981]" />
                              <span>Resume</span>
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Clipping Bounty Effective CPM Leaderboard"
          detail="Ranks paid clipping pools by effective CPM earned vs remaining budget"
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono tabular-nums">
          {bounties.map((b, idx) => (
            <div
              key={b.bountyId}
              className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1"
            >
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span>#{idx + 1} {b.brandName}</span>
                <span className="text-emerald-700 dark:text-[#10B981]">
                  ${b.effectiveCpmUsd.toFixed(2)} eCPM
                </span>
              </div>
              <div className="text-[10px] text-slate-500">
                {b.platform} · {b.verifiedViews.toLocaleString()} views · ${b.earnedUsd.toFixed(2)} earned
              </div>
            </div>
          ))}
          {bounties.length === 0 && (
            <div className="md:col-span-3 py-6 text-center text-slate-500 font-sans">
              No clipping bounties tracked yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
