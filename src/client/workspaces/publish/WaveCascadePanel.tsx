import { Clock, FastForward, Layers, Play, ShieldAlert } from "lucide-react";
import { useState } from "react";
import type { ClipRecord } from "../../../shared/types";
import {
  useCreateWaveCascadeMutation,
  useEvaluateWaveCascadeMutation,
  useWaveCascadesQuery,
} from "../../api/apexQuantFleet";
import {
  useFleetAutomationStatusQuery,
  useRunWaveCascadeTickMutation,
} from "../../api/fleetMarginOps";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useCopilotStore } from "../../stores/copilotStore";
import { useUiStore } from "../../stores/uiStore";

export function WaveCascadePanel({ clips }: { clips: ClipRecord[] }) {
  const { pushToast } = useUiStore();
  const { setOpen: setCopilotOpen } = useCopilotStore();
  const cascadesQuery = useWaveCascadesQuery();
  const autoStatusQuery = useFleetAutomationStatusQuery();
  const createMut = useCreateWaveCascadeMutation();
  const evalMut = useEvaluateWaveCascadeMutation();
  const tickMut = useRunWaveCascadeTickMutation();

  const [selectedClipId, setSelectedClipId] = useState(clips[0]?.id || "");
  const [thresholdScore, setThresholdScore] = useState(60);
  const [mutatorEnabled, setMutatorEnabled] = useState(true);

  const clipId = selectedClipId || clips[0]?.id || "";
  const cascades = cascadesQuery.data?.cascades || [];
  const autoStatus = autoStatusQuery.data;

  async function handleRunTick() {
    const res = await tickMut.mutateAsync({
      forceEvaluate: true,
      requestLivePublish: true,
    });
    pushToast({
      title: `Wave Cascade Tick (${res.checkedCount} scanned)`,
      detail: `${res.preparedCount} prepared · ${res.awaitingApprovalCount} ASK gated · ${res.pausedBySentinelCount} sentinel-paused`,
      tone: res.awaitingApprovalCount > 0 ? "amber" : "emerald",
    });
  }

  async function handleLaunch(livePublish: boolean) {
    if (!clipId) return;
    const res = await createMut.mutateAsync({
      clipId,
      trialPlatform: "Instagram Reels",
      evaluationHours: 4,
      velocityThresholdScore: thresholdScore,
      uniquenessMutatorEnabled: mutatorEnabled,
      livePublish,
    });
    if (res.status === "awaiting_approval" && res.approvalGate) {
      setCopilotOpen(true);
      pushToast({
        title: "ASK Gate Opened for Live Wave Cascade",
        detail: `Gate ${res.approvalGate.id} awaits approval before Wave 1 goes live.`,
        tone: "amber",
      });
      return;
    }
    pushToast({
      title: "4-Wave Cascade Prepared",
      detail: `${res.cascade.clipTitle || clipId} slotted onto Heatmap peaks`,
      tone: "emerald",
    });
  }

  async function handleEvaluate(cascadeId: string, liveDispatch: boolean) {
    const res = await evalMut.mutateAsync({
      id: cascadeId,
      observedVelocityScore: 78,
      liveDispatch,
    });
    if (res.status === "awaiting_approval" && res.approvalGate) {
      setCopilotOpen(true);
      pushToast({
        title: "ASK Gate Opened for Live Wave Dispatch",
        detail: `Gate ${res.approvalGate.id} awaits approval.`,
        tone: "amber",
      });
      return;
    }
    pushToast({
      title: `Wave Cascade ${res.status}`,
      detail: `Velocity ${res.velocityScore ?? 78}/100 · Wave ${res.cascade.currentWaveIndex + 1}/4`,
      tone: res.status === "halted" ? "crimson" : "emerald",
    });
  }

  return (
    <section className="xl:col-span-12 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
      <StudioSectionHeader
        zone="action"
        title="Staggered 4-Wave Cascade Orchestrator (Trial Reel -> TikTok -> Shorts -> X/LinkedIn)"
        detail="4h velocity threshold gate + Phase 9B.5 Perceptual Uniqueness Mutator + 24x7 Heatmap auto-slotting"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] px-2 py-0.5 rounded-[2px] border border-[#10B981]/40 text-[#10B981] inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              AUTO-TICK {autoStatus?.schedulerRunning ? "ON" : "IDLE"} · {autoStatus?.sentinelPausedCascadesCount ?? 0} PAUSED
            </span>
            <button
              type="button"
              disabled={tickMut.isPending}
              onClick={() => void handleRunTick()}
              className="h-7 px-2.5 rounded-xs border border-[#F59E0B]/60 text-[#F59E0B] text-[11px] font-mono font-semibold"
            >
              Run Cascade Tick Now
            </button>
            <Layers className="w-4 h-4 text-[#E1392B]" />
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select
          aria-label="Cascade target clip"
          value={clipId}
          onChange={(e) => setSelectedClipId(e.target.value)}
          className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] max-w-[260px]"
        >
          {clips.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>

        <label className="inline-flex items-center gap-1.5 font-mono text-[11px]">
          <span className="text-slate-500">Min Velocity:</span>
          <input
            type="number"
            min={10}
            max={100}
            value={thresholdScore}
            onChange={(e) => setThresholdScore(Number(e.target.value) || 60)}
            className="w-16 h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          />
        </label>

        <label className="inline-flex items-center gap-1.5 font-mono text-[11px] cursor-pointer">
          <input
            type="checkbox"
            checked={mutatorEnabled}
            onChange={(e) => setMutatorEnabled(e.target.checked)}
            className="accent-[#10B981]"
          />
          <span>Perceptual Uniqueness Mutator</span>
        </label>

        <button
          type="button"
          disabled={!clipId || createMut.isPending}
          onClick={() => void handleLaunch(false)}
          className="h-8 px-3 rounded-xs border border-[#10B981]/50 text-[#10B981] font-semibold inline-flex items-center gap-1"
        >
          <Play className="w-3.5 h-3.5" />
          <span>Prepare Wave Cascade</span>
        </button>

        <button
          type="button"
          disabled={!clipId || createMut.isPending}
          onClick={() => void handleLaunch(true)}
          className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Launch Live Cascade (ASK)</span>
        </button>
      </div>

      <div className="space-y-2.5">
        {cascades.map((cas) => (
          <div
            key={cas.id}
            className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="font-semibold flex items-center gap-2">
                  <span>{cas.clipTitle || cas.clipId}</span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] bg-[#10B981]/15 text-[#10B981] uppercase">
                    {cas.status}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-slate-500">
                  Gate: +{cas.evaluationHours}h velocity &gt;= {cas.velocityThresholdScore} · Mutator:{" "}
                  {cas.uniquenessMutatorEnabled ? "ON" : "OFF"}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={evalMut.isPending || cas.status === "completed"}
                  onClick={() => void handleEvaluate(cas.id, false)}
                  className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] font-semibold inline-flex items-center gap-1"
                >
                  <FastForward className="w-3 h-3 text-[#10B981]" />
                  <span>Evaluate &amp; Stage Next Wave</span>
                </button>
                <button
                  type="button"
                  disabled={evalMut.isPending || cas.status === "completed"}
                  onClick={() => void handleEvaluate(cas.id, true)}
                  className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1"
                >
                  <ShieldAlert className="w-3 h-3" />
                  <span>Dispatch Next (ASK)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
              {cas.waves.map((w) => (
                <div
                  key={w.waveIndex}
                  className={`p-2 rounded-xs border font-mono text-[10px] space-y-1 ${
                    w.status === "dispatched"
                      ? "border-[#10B981] bg-[#10B981]/10"
                      : w.status === "prepared"
                        ? "border-[#F59E0B] bg-[#F59E0B]/10"
                        : "border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                  }`}
                >
                  <div className="font-bold truncate">{w.label}</div>
                  <div className="text-slate-400">Slot: {w.recommendedSlotLabel}</div>
                  <div className="flex justify-between">
                    <span>{w.uniquenessProfile || "text-native"}</span>
                    <span className="uppercase font-semibold">{w.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {cascades.length === 0 && (
          <div className="text-[11px] font-mono text-slate-500">
            No Staggered Wave Cascades created yet. Prepare or launch a 4-wave Trial Reel cascade above.
          </div>
        )}
      </div>
    </section>
  );
}
