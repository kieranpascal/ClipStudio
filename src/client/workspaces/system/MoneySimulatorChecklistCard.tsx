import { ArrowRight, Calculator, CheckCircle2, Circle } from "lucide-react";
import { useState } from "react";
import type { WorkspaceId } from "../../../shared/types";
import { useAcademyMoneySimulatorQuery } from "../../api/apexQuantFleet";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function MoneySimulatorChecklistCard() {
  const { setActiveWorkspace, setUiMode } = useUiStore();
  const simQuery = useAcademyMoneySimulatorQuery();
  const data = simQuery.data;

  const [clipsPerWeek, setClipsPerWeek] = useState(14);
  const [avgViewsPerClip, setAvgViewsPerClip] = useState(8500);
  const [linkCtrPct, setLinkCtrPct] = useState(2.2);

  const epc = data?.liveBaselines.liveEpcUsd ?? 1.4;
  const optInRatePct = data?.liveBaselines.liveOptInRatePct ?? 22;
  const ltv12m = data?.liveBaselines.live12mRecurringLtvUsd ?? 185;
  const bountyCpm = data?.liveBaselines.liveBountyCpmUsd ?? 1.8;

  const monthlyViews = Math.round(clipsPerWeek * 4.33 * avgViewsPerClip);
  const monthlyClicks = Math.round(monthlyViews * (linkCtrPct / 100));
  const monthlyOptIns = Math.round(monthlyClicks * (optInRatePct / 100));
  const directAffiliateUsd = Math.round(monthlyClicks * epc);
  const recurringLtvPipelineUsd = Math.round(monthlyOptIns * 0.045 * ltv12m);
  const bountyUsd = Math.round((monthlyViews / 1000) * bountyCpm * 0.4);
  const projectedMonthlyTotalUsd = directAffiliateUsd + recurringLtvPipelineUsd + bountyUsd;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <section className="lg:col-span-7 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="telemetry"
          title="Interactive Money Playbook What-If Simulator"
          detail={
            data?.simulationDisclaimer ||
            "Interactive What-If Simulator seeded from live SQLite EPC, Opt-In Rate, 12m LTV & Bounty CPM"
          }
          rightSlot={<Calculator className="w-4 h-4 text-[#F59E0B]" />}
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs tabular-nums">
          <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
            <div className="text-[10px] text-slate-500">SQLITE EPC</div>
            <div className="font-bold text-[#10B981]">${epc.toFixed(2)}</div>
          </div>
          <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
            <div className="text-[10px] text-slate-500">OPT-IN RATE</div>
            <div className="font-bold">{optInRatePct.toFixed(1)}%</div>
          </div>
          <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
            <div className="text-[10px] text-slate-500">12M RECUR LTV</div>
            <div className="font-bold text-[#10B981]">${ltv12m.toFixed(0)}</div>
          </div>
          <div className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
            <div className="text-[10px] text-slate-500">BOUNTY CPM</div>
            <div className="font-bold">${bountyCpm.toFixed(2)}</div>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <div className="flex justify-between font-mono">
              <span>Clips Published / Week</span>
              <span className="font-bold">{clipsPerWeek} clips/wk</span>
            </div>
            <input
              type="range"
              min={3}
              max={42}
              value={clipsPerWeek}
              onChange={(e) => setClipsPerWeek(Number(e.target.value))}
              className="w-full accent-[#E1392B]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between font-mono">
              <span>Avg Views / Clip</span>
              <span className="font-bold">{avgViewsPerClip.toLocaleString()}</span>
            </div>
            <input
              type="range"
              min={1000}
              max={50000}
              step={500}
              value={avgViewsPerClip}
              onChange={(e) => setAvgViewsPerClip(Number(e.target.value))}
              className="w-full accent-[#E1392B]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between font-mono">
              <span>/go &amp; DM Link CTR (%)</span>
              <span className="font-bold">{linkCtrPct.toFixed(1)}%</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={6.0}
              step={0.1}
              value={linkCtrPct}
              onChange={(e) => setLinkCtrPct(Number(e.target.value))}
              className="w-full accent-[#10B981]"
            />
          </label>
        </div>

        <div className="p-3 rounded-xs border border-[#F59E0B]/40 bg-[#F59E0B]/10 grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-xs tabular-nums">
          <div>
            <div className="text-[10px] text-[#F59E0B]">WHAT-IF MONTHLY</div>
            <div className="text-base font-bold text-[#10B981]">
              ${projectedMonthlyTotalUsd.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">DIRECT EPC REV</div>
            <div className="font-bold">${directAffiliateUsd.toLocaleString()}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">12M LTV PIPELINE</div>
            <div className="font-bold">${recurringLtvPipelineUsd.toLocaleString()}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">BOUNTY POOL</div>
            <div className="font-bold">${bountyUsd.toLocaleString()}</div>
          </div>
        </div>
      </section>

      <section className="lg:col-span-5 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="15-Minute First-Dollar Setup Checklist"
          detail={`${data?.checklistCompletionPct ?? 0}% complete in live SQLite`}
        />

        <div className="space-y-2 text-xs">
          {(data?.firstDollarChecklist || []).map((item) => (
            <div
              key={item.id}
              className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] flex items-start justify-between gap-2"
            >
              <div className="flex items-start gap-2">
                {item.completed ? (
                  <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-semibold">{item.label}</div>
                  <div className="text-[11px] text-slate-500">{item.detail}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUiMode("pro");
                  setActiveWorkspace(item.workspaceTarget as WorkspaceId);
                }}
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1 shrink-0 hover:border-[#E1392B]"
              >
                <span>Go</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
