import { ExternalLink, Globe, HeartHandshake, Loader2, RefreshCw } from "lucide-react";
import { useState } from "react";
import type { ObjectionHealResult } from "../../../../shared/types";
import {
  useExecuteResurrectionMutation,
  useHealObjectionsMutation,
  useResurrectionCandidatesQuery,
  useUgcPacksQuery,
} from "../../../api/revenue";
import { StudioSectionHeader } from "../../../components/chrome/StudioChrome";
import { useUiStore } from "../../../stores/uiStore";

export function SelfHealingUgcPanel() {
  const { pushToast } = useUiStore();
  const healMut = useHealObjectionsMutation();
  const resQuery = useResurrectionCandidatesQuery();
  const execResMut = useExecuteResurrectionMutation();
  const ugcQuery = useUgcPacksQuery();
  const [healResult, setHealResult] = useState<ObjectionHealResult | null>(null);

  const stalled = resQuery.data?.stalledHighEpc || [];
  const geoWinners = resQuery.data?.geoCloneWinners || [];
  const ugcPacks = ugcQuery.data?.packs || [];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Comment-Objection Self-Healing */}
        <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
          <StudioSectionHeader
            zone="action"
            title="Comment-Objection Self-Healing Loop"
            detail="Clusters objections -> ASK-gated /lp FAQ + Step-2 email + 35s Short"
            rightSlot={
              <button
                type="button"
                disabled={healMut.isPending}
                onClick={async () => {
                  const res = await healMut.mutateAsync({});
                  setHealResult(res);
                  pushToast({
                    title: "3-Part Objection Fix Bundle Created",
                    detail: res.summary,
                    tone: "emerald",
                  });
                }}
                className="h-7 px-3 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold inline-flex items-center gap-1"
              >
                {healMut.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <HeartHandshake className="w-3.5 h-3.5" />
                )}
                <span>Heal Objections</span>
              </button>
            }
          />

          {healResult ? (
            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-xs border border-[#10B981]/40 bg-[#10B981]/5 font-mono text-[11px] text-emerald-700 dark:text-[#10B981]">
                {healResult.summary}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[10px]">
                <div className="p-2 rounded-xs bg-[#F8FAFC] dark:bg-[#0E1117] border border-[#DCE2EC] dark:border-[#252C3B]">
                  <div className="text-amber-500">1. ASK FAQ GATE</div>
                  <div className="truncate font-bold mt-0.5">{healResult.landingPageGateId || "N/A"}</div>
                </div>
                <div className="p-2 rounded-xs bg-[#F8FAFC] dark:bg-[#0E1117] border border-[#DCE2EC] dark:border-[#252C3B]">
                  <div className="text-[#10B981]">2. STEP-2 EMAIL</div>
                  <div className="truncate font-bold mt-0.5">{healResult.step2EmailId || "N/A"}</div>
                </div>
                <div className="p-2 rounded-xs bg-[#F8FAFC] dark:bg-[#0E1117] border border-[#DCE2EC] dark:border-[#252C3B]">
                  <div className="text-[#E1392B]">3. 35S CLIP</div>
                  <div className="truncate font-bold mt-0.5">{healResult.objectionClipId}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 text-xs text-slate-500 border border-dashed border-[#CDD5E0] dark:border-[#252C3B] rounded-xs">
              Click <strong>Heal Objections</strong> to cluster viewer buying comments into a live ASK-gated FAQ update, Step-2 email draft, and 35s Objection Buster Short.
            </div>
          )}
        </section>

        {/* Brand UGC Packs */}
        <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
          <StudioSectionHeader
            zone="telemetry"
            title="Brand UGC Creative Packs (/ugc/:token)"
            detail="3×2×2 modular ad scripts with usage-rights buyout & expiry alerts"
          />

          <div className="space-y-2 max-h-56 overflow-y-auto">
            {ugcPacks.length === 0 ? (
              <div className="p-4 text-xs text-slate-500">
                No UGC packs yet — run Wizard #5 (Brand UGC &amp; Paid-Ad Creative Pack).
              </div>
            ) : (
              ugcPacks.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">
                      {p.brandName} — {p.productName}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500">
                      Buyout ${p.buyoutUsd.toFixed(0)} · Expires {p.usageRightsExpiresAt.slice(0, 10)}
                    </div>
                  </div>
                  <a
                    href={`/ugc/${p.token}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] inline-flex items-center gap-1 text-[11px] font-semibold shrink-0"
                  >
                    <span>Open /ugc</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Viral Resurrection & Geo-Arbitrage */}
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Viral Second-Wave Resurrection & Cross-Language Geo-Arbitrage"
          detail={`${stalled.length} stalled high-EPC clips · ${geoWinners.length} proven geo-clone candidates`}
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {[...stalled.slice(0, 3), ...geoWinners.slice(0, 3)].map((cand) => (
            <div
              key={`${cand.candidateKind}_${cand.clipId}`}
              className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0">
                <div className="font-mono text-[10px] font-bold text-[#10B981]">
                  {cand.candidateKind === "stalled_high_epc"
                    ? "TRIAL REEL RESURRECTION"
                    : `GEO-CLONE (${cand.recommendedLocales.map((l) => l.toUpperCase()).join("/")})`}
                </div>
                <div className="font-semibold truncate">{cand.title}</div>
                <div className="text-[11px] text-slate-500 truncate">{cand.reason}</div>
              </div>
              <button
                type="button"
                disabled={execResMut.isPending}
                onClick={async () => {
                  const res = await execResMut.mutateAsync({
                    clipId: cand.clipId,
                    mode:
                      cand.candidateKind === "stalled_high_epc"
                        ? "trial_reel_relaunch"
                        : "geo_language_clone",
                    locales:
                      cand.candidateKind === "geo_clone_winner"
                        ? (cand.recommendedLocales.slice(0, 3) as Array<"de" | "fr" | "es" | "ja" | "pt">)
                        : undefined,
                  });
                  pushToast({
                    title: "Resurrection Executed",
                    detail: res.summary,
                    tone: "emerald",
                  });
                }}
                className="h-7 px-2.5 rounded-xs bg-[#151922] dark:bg-white text-white dark:text-[#0B0E14] font-semibold text-[11px] inline-flex items-center gap-1 shrink-0"
              >
                {cand.candidateKind === "stalled_high_epc" ? (
                  <RefreshCw className="w-3 h-3" />
                ) : (
                  <Globe className="w-3 h-3" />
                )}
                <span>
                  {cand.candidateKind === "stalled_high_epc" ? "3-Hook Relaunch" : "Geo-Clone"}
                </span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
