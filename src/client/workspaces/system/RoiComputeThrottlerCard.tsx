import { Gauge, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import type { ComputeTier } from "../../../shared/types";
import {
  useRoiComputePolicyQuery,
  useRoiRoutePreviewMutation,
  useUpdateRoiComputePolicyMutation,
} from "../../api/apexQuantFleet";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function RoiComputeThrottlerCard() {
  const { pushToast } = useUiStore();
  const policyQuery = useRoiComputePolicyQuery();
  const updateMut = useUpdateRoiComputePolicyMutation();
  const previewMut = useRoiRoutePreviewMutation();

  const policy = policyQuery.data?.policy;
  const [enabled, setEnabled] = useState(true);
  const [evThreshold, setEvThreshold] = useState(75);
  const [marginFloor, setMarginFloor] = useState(70);
  const [testEv, setTestEv] = useState(25);
  const [testTier, setTestTier] = useState<ComputeTier>("cloud-flagship");

  useEffect(() => {
    if (!policy) return;
    setEnabled(policy.roiThrottleEnabled);
    setEvThreshold(policy.flagshipEvThresholdUsd);
    setMarginFloor(policy.marginFloorPct);
  }, [policy]);

  async function handleSave() {
    await updateMut.mutateAsync({
      roiThrottleEnabled: enabled,
      flagshipEvThresholdUsd: Number(evThreshold) || 75,
      marginFloorPct: Number(marginFloor) || 70,
      lowEvPinLocal: true,
    });
    pushToast({ title: "ROI Compute Throttler Policy Saved", tone: "emerald" });
  }

  async function handlePreview() {
    await previewMut.mutateAsync({
      requestedTier: testTier,
      estimatedEvUsd: Number(testEv) || 0,
      taskKind: testEv < 30 ? "exploratory" : "standard",
      logDecision: true,
    });
  }

  const preview = previewMut.data?.preview;

  return (
    <section className="xl:col-span-12 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
      <StudioSectionHeader
        zone="action"
        title="ROI-Aware Compute Cost Throttler"
        detail="Routes flagship EV plays to top cloud tiers while pinning low-EV exploratory tasks to $0 local LM Studio"
        rightSlot={<Gauge className="w-4 h-4 text-[#10B981]" />}
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs items-end">
        <label className="flex items-center gap-2 p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] cursor-pointer">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="accent-[#10B981]"
          />
          <span className="font-semibold">ROI Throttler Active</span>
        </label>

        <label className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">Flagship EV Threshold ($)</span>
          <input
            type="number"
            min={5}
            value={evThreshold}
            onChange={(e) => setEvThreshold(Number(e.target.value) || 75)}
            className="w-full h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          />
        </label>

        <label className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">Margin Floor (%)</span>
          <input
            type="number"
            min={10}
            max={99}
            value={marginFloor}
            onChange={(e) => setMarginFloor(Number(e.target.value) || 70)}
            className="w-full h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          />
        </label>

        <button
          type="button"
          disabled={updateMut.isPending}
          onClick={() => void handleSave()}
          className="h-9 px-4 rounded-xs bg-[#10B981] text-[#0B0E14] font-bold inline-flex items-center justify-center gap-1.5"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Save ROI Policy</span>
        </button>
      </div>

      <div className="pt-2 border-t border-[#DCE2EC] dark:border-[#252C3B] flex flex-wrap items-end gap-2 text-xs">
        <label className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">Requested Tier</span>
          <select
            value={testTier}
            onChange={(e) => setTestTier(e.target.value as ComputeTier)}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          >
            <option value="cloud-flagship">cloud-flagship</option>
            <option value="cloud-standard">cloud-standard</option>
            <option value="cloud-budget">cloud-budget</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-mono text-[10px] text-slate-500">Simulated Play EV ($)</span>
          <input
            type="number"
            min={0}
            value={testEv}
            onChange={(e) => setTestEv(Number(e.target.value) || 0)}
            className="w-28 h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          />
        </label>
        <button
          type="button"
          onClick={() => void handlePreview()}
          className="h-8 px-3 rounded-xs border border-[#E1392B] text-[#E1392B] font-semibold"
        >
          Preview Route Decision
        </button>

        {preview && (
          <div className="flex-1 min-w-[260px] p-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[11px]">
            <span className="font-bold text-[#10B981]">
              {preview.requestedTier} → {preview.routedTier}
            </span>{" "}
            ({preview.routedModel}) · Saved ${preview.estMarginSavedUsd.toFixed(4)} · {preview.rationale}
          </div>
        )}
      </div>
    </section>
  );
}
