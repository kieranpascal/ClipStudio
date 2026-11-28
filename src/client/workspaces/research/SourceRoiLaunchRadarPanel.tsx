import { PauseCircle, Rocket, TrendingUp } from "lucide-react";
import {
  useLaunchRadarQuery,
  usePauseLowRoiSourcesMutation,
  useSourceRoiQuery,
  useSpinUpLaunchMutation,
} from "../../api/omnibusLearning";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function SourceRoiLaunchRadarPanel() {
  const pushToast = useUiStore((s) => s.pushToast);
  const radarQuery = useLaunchRadarQuery(true);
  const roiQuery = useSourceRoiQuery(true);
  const spinUpMut = useSpinUpLaunchMutation();
  const pauseMut = usePauseLowRoiSourcesMutation();

  const launches = radarQuery.data?.launches || [];
  const roi = roiQuery.data;

  return (
    <div className="space-y-5">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="New SaaS & High-Commission Launch Radar"
          detail="Surfaces newly launched Product Hunt & GitHub Releases tools with 20–40% recurring affiliate upside"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {launches.map((item) => (
            <div
              key={item.launchId}
              className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex flex-col justify-between gap-2"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="text-[#10B981] font-bold">
                    {item.estRecurringCommissionPct}% RECURRING · ~${item.estLtvUsd} LTV
                  </span>
                  <span className="text-slate-500">VEL {item.velocityScore}</span>
                </div>
                <div className="font-display font-bold text-sm">{item.title}</div>
                <div className="text-[11px] text-slate-500">{item.recommendedOfferHook}</div>
              </div>
              <button
                type="button"
                disabled={spinUpMut.isPending}
                onClick={async () => {
                  const res = await spinUpMut.mutateAsync(item.launchId);
                  pushToast({
                    title: `Spun Up Offer + Clip: ${res.title}`,
                    detail: `Offer ${res.offerId} & Draft Clip ${res.clipId} created`,
                    tone: "emerald",
                  });
                }}
                className="h-8 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>Add to Affiliate Vault &amp; Spin Up Clip</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="AI Source-ROI Scorer & Noise Auto-Pruner"
          detail="Joins ingestion_sources -> research_signals -> clips -> real attribution_events to rank $/Signal & prune noisy feeds"
          rightSlot={
            <button
              type="button"
              disabled={pauseMut.isPending || (roi?.lowRoiCount ?? 0) === 0}
              onClick={async () => {
                const res = await pauseMut.mutateAsync(undefined);
                pushToast({
                  title: `Paused ${res.pausedIds.length} Low-ROI Source(s)`,
                  detail: `Active feeds reduced to ${res.report.activeSources}`,
                  tone: "amber",
                });
              }}
              className="h-8 px-3 rounded-xs border border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#F59E0B] font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <PauseCircle className="w-3.5 h-3.5" />
              <span>Pause Low-ROI Sources ({roi?.lowRoiCount ?? 0})</span>
            </button>
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#CDD5E0] dark:border-[#252C3B] font-mono text-[10px] text-slate-500">
                <th className="py-2 pr-3">Source</th>
                <th className="py-2 pr-3">Connector</th>
                <th className="py-2 pr-3">Signals</th>
                <th className="py-2 pr-3">Clips</th>
                <th className="py-2 pr-3">Real Rev</th>
                <th className="py-2 pr-3">ROI Score</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E2432]">
              {(roi?.rows || []).map((row) => (
                <tr key={row.sourceId}>
                  <td className="py-2 pr-3 font-medium">{row.name}</td>
                  <td className="py-2 pr-3 font-mono text-[11px] text-slate-500">{row.connectorType}</td>
                  <td className="py-2 pr-3 font-mono tabular-nums">{row.signalsIngestedCount}</td>
                  <td className="py-2 pr-3 font-mono tabular-nums">{row.clipsSpawnedCount}</td>
                  <td className="py-2 pr-3 font-mono tabular-nums text-[#10B981]">
                    ${row.attributedRevenueUsd.toFixed(2)}
                  </td>
                  <td className="py-2 pr-3 font-mono tabular-nums inline-flex items-center gap-1">
                    <TrendingUp className="w-3 h-3 text-[#10B981]" />
                    {row.roiScore}
                  </td>
                  <td className="py-2 font-mono text-[10px]">
                    {!row.active ? (
                      <span className="px-1.5 py-0.5 rounded-xs bg-slate-500/20 text-slate-400">PAUSED</span>
                    ) : row.isLowRoiNoisy ? (
                      <span className="px-1.5 py-0.5 rounded-xs bg-[#F59E0B]/15 text-[#F59E0B]">LOW-ROI NOISE</span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded-xs bg-[#10B981]/15 text-[#10B981]">ACTIVE</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
