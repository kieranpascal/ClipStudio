import { Check, FastForward, Play, Rocket, ShieldAlert, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { MissionAutonomyMode } from "../../../shared/types";
import { useOffersQuery } from "../../api/affiliates";
import { useBrainApprovals, useResolveApprovalMutation } from "../../api/brain";
import {
  useAdvanceMissionMutation,
  useMissionsList,
  useStartMissionMutation,
  useUpdateMissionConfigMutation,
} from "../../api/missions";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";
import { MissionStageGrid } from "./MissionStageGrid";
import { RedTeamPreMortemCard } from "./RedTeamPreMortemCard";

export function MissionsSubView() {
  const { pendingMissionDraft, setPendingMissionDraft } = useUiStore();
  const missionsQuery = useMissionsList(true);
  const offersQuery = useOffersQuery();
  const approvalsQuery = useBrainApprovals(true, "pending");
  const startMutation = useStartMissionMutation();
  const advanceMutation = useAdvanceMissionMutation();
  const configMutation = useUpdateMissionConfigMutation();
  const resolveMutation = useResolveApprovalMutation();

  const missions = missionsQuery.data?.missions || [];
  const presets = missionsQuery.data?.presets || [];
  const offers = offersQuery.data?.offers || [];
  const [selectedMissionId, setSelectedMissionId] = useState<string>("");

  const [prompt, setPrompt] = useState(
    "Create a 42-second high-retention AI workflow short linking to an evergreen recurring offer."
  );
  const [nicheFocus, setNicheFocus] = useState("tech-ai");
  const [autonomyMode, setAutonomyMode] = useState<MissionAutonomyMode>("approval-gates");
  const [scheduleCadence, setScheduleCadence] = useState("manual");
  const [targetOfferId, setTargetOfferId] = useState("");

  useEffect(() => {
    if (!pendingMissionDraft) return;
    setPrompt(pendingMissionDraft.prompt);
    if (pendingMissionDraft.nicheFocus) setNicheFocus(pendingMissionDraft.nicheFocus);
    if (pendingMissionDraft.targetOfferId) setTargetOfferId(pendingMissionDraft.targetOfferId);
  }, [pendingMissionDraft]);

  const activeMission =
    missions.find((m) => m.id === selectedMissionId) || missions[0] || null;

  const activeGate = activeMission
    ? (approvalsQuery.data?.approvals || []).find(
        (g) => g.missionId === activeMission.id && g.status === "pending"
      ) || null
    : null;

  const handleLaunch = () => {
    if (prompt.trim().length < 3) return;
    const chosenOffer = offers.find((o) => o.id === targetOfferId);
    const enrichedPrompt = chosenOffer
      ? `${prompt.trim()} [Target Affiliate Offer: ${chosenOffer.partnerName} — ${chosenOffer.offerHook}]`
      : prompt.trim();
    startMutation.mutate(
      {
        prompt: enrichedPrompt,
        nicheFocus,
        autonomyMode,
        scheduleCadence,
        autoStart: true,
      },
      {
        onSuccess: (res) => {
          setSelectedMissionId(res.mission.id);
          setPendingMissionDraft(null);
        },
      }
    );
  };

  return (
    <div className="p-5 space-y-5">
      {/* Mission Launcher */}
      <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-3">
        <StudioSectionHeader
          zone="action"
          title="12-Stage Autonomous Mission Launcher"
          detail="Backed by Hybrid AI Router, SelfMem Prompt Compiler, 2-Pass Reflection & SQLite mutations"
        />

        {pendingMissionDraft && (
          <div className="p-2.5 rounded-xs border border-[#10B981]/50 bg-[#10B981]/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono text-[11px] text-emerald-700 dark:text-[#10B981] font-semibold">
              PRE-FILLED FROM: {pendingMissionDraft.sourceLabel}
            </span>
            <button
              type="button"
              onClick={() => setPendingMissionDraft(null)}
              className="text-[11px] font-mono text-slate-500 hover:text-[#E1392B]"
            >
              Clear Context
            </button>
          </div>
        )}

        {presets.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPrompt(p.prompt);
                  setNicheFocus(p.nicheFocus);
                  setAutonomyMode(p.autonomyMode);
                }}
                className="px-2.5 py-1 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] hover:border-[#E1392B] text-[11px] font-medium"
              >
                {p.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe the clip or campaign mission goal..."
            className="lg:col-span-6 h-9 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs"
          />
          <select
            value={nicheFocus}
            onChange={(e) => setNicheFocus(e.target.value)}
            aria-label="Mission niche"
            className="lg:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs"
          >
            <option value="tech-ai">tech-ai</option>
            <option value="gaming">gaming</option>
            <option value="finance">finance</option>
            <option value="podcasts">podcasts</option>
            <option value="sports-irl">sports-irl</option>
            <option value="faceless-doc">faceless-doc</option>
          </select>
          <select
            value={autonomyMode}
            onChange={(e) => setAutonomyMode(e.target.value as MissionAutonomyMode)}
            aria-label="Mission autonomy mode"
            className="lg:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs"
          >
            <option value="approval-gates">Approval Gates (ASK select/publish)</option>
            <option value="walkthrough">Walkthrough (ASK every step)</option>
            <option value="full-auto">Full Auto (all AUTO)</option>
          </select>
          <button
            type="button"
            disabled={startMutation.isPending || prompt.trim().length < 3}
            onClick={handleLaunch}
            className="lg:col-span-2 h-9 px-3 rounded-xs bg-[#E1392B] text-white text-xs font-semibold hover:bg-[#c83024] inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>{startMutation.isPending ? "Launching..." : "Launch Mission"}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span>Schedule Cadence:</span>
              <select
                value={scheduleCadence}
                onChange={(e) => setScheduleCadence(e.target.value)}
                aria-label="Schedule cadence"
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-[11px]"
              >
                <option value="manual">Manual</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <span>Target Offer:</span>
              <select
                value={targetOfferId}
                onChange={(e) => setTargetOfferId(e.target.value)}
                aria-label="Target affiliate offer"
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-[11px] max-w-[200px]"
              >
                <option value="">Auto-match top EPC offer</option>
                {offers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.partnerName} (${o.estEpcUsd.toFixed(2)} EPC)
                  </option>
                ))}
              </select>
            </div>
          </div>
          {missions.length > 0 && (
            <div className="flex items-center gap-2">
              <span>Active / Recent Mission:</span>
              <select
                value={activeMission?.id || ""}
                onChange={(e) => setSelectedMissionId(e.target.value)}
                aria-label="Select mission"
                className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-[11px] max-w-xs"
              >
                {missions.map((m) => (
                  <option key={m.id} value={m.id}>
                    [{m.status.toUpperCase()}] {m.currentStageIndex}/12 · {m.prompt.slice(0, 48)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </section>

      {/* Red-Team Adversarial Pre-Mortem */}
      <RedTeamPreMortemCard
        missionId={activeMission?.id}
        clipId={activeMission?.activeClipId || undefined}
        draftBrief={activeMission?.prompt || prompt}
        niche={activeMission?.nicheFocus || nicheFocus}
      />

      {/* Active Mission Control */}
      {activeMission ? (
        <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-4">
          <StudioSectionHeader
            zone="telemetry"
            title={`Mission ${activeMission.id} · Stage ${activeMission.currentStageIndex}/12`}
            detail={`${activeMission.nicheFocus || "tech-ai"} · ${activeMission.autonomyMode} · status=${activeMission.status}${activeMission.activeClipId ? ` · clip=${activeMission.activeClipId}` : ""}`}
            rightSlot={
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={advanceMutation.isPending || activeMission.status === "completed"}
                  onClick={() =>
                    advanceMutation.mutate({ missionId: activeMission.id, mode: "step" })
                  }
                  className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[#E1392B] disabled:opacity-50"
                >
                  <Play className="w-3 h-3" />
                  <span>Run Next</span>
                </button>
                <button
                  type="button"
                  disabled={advanceMutation.isPending || activeMission.status === "completed"}
                  onClick={() =>
                    advanceMutation.mutate({ missionId: activeMission.id, mode: "until-gate" })
                  }
                  className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[#c83024] disabled:opacity-50"
                >
                  <FastForward className="w-3 h-3" />
                  <span>Run Until Gate</span>
                </button>
                <button
                  type="button"
                  disabled={advanceMutation.isPending || activeMission.status === "completed"}
                  onClick={() =>
                    advanceMutation.mutate({ missionId: activeMission.id, mode: "full-auto" })
                  }
                  className="h-7 px-2.5 rounded-xs border border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981] text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Advance All AUTO</span>
                </button>
              </div>
            }
          />

          {/* Inline Approval Gate Resolution Card */}
          {activeGate && (
            <div className="p-3 rounded-xs border border-[#F59E0B] bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#F59E0B]">
                  <ShieldAlert className="w-4 h-4" />
                  <span>ASK GATE PAUSED · {activeGate.toolName}</span>
                </div>
                <p className="text-xs text-[#0B1120] dark:text-[#F8FAFC]">
                  {activeGate.previewSummary}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={resolveMutation.isPending}
                  onClick={() =>
                    resolveMutation.mutate({
                      gateId: activeGate.id,
                      action: "approve",
                    })
                  }
                  className="h-8 px-3 rounded-xs bg-[#10B981] text-[#080A0F] text-xs font-bold inline-flex items-center gap-1 hover:opacity-90 disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Approve & Execute Stage</span>
                </button>
                <button
                  type="button"
                  disabled={resolveMutation.isPending}
                  onClick={() =>
                    resolveMutation.mutate({
                      gateId: activeGate.id,
                      action: "reject",
                    })
                  }
                  className="h-8 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-xs font-semibold hover:border-[#E1392B] hover:text-[#E1392B] inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Reject</span>
                </button>
              </div>
            </div>
          )}

          {/* Top 10 Ranked Ideas Selector */}
          {activeMission.ideas && activeMission.ideas.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono text-[11px] font-semibold uppercase text-slate-500">
                Top {activeMission.ideas.length} Ranked Ideas (Select before/during Stage 2)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {activeMission.ideas.map((idea) => {
                  const isSel = activeMission.selectedIdeaId === idea.id;
                  return (
                    <button
                      key={idea.id}
                      type="button"
                      disabled={configMutation.isPending}
                      onClick={() =>
                        configMutation.mutate({
                          missionId: activeMission.id,
                          selectedIdeaId: idea.id,
                        })
                      }
                      className={`p-2.5 rounded-xs border text-left transition-colors space-y-1 ${
                        isSel
                          ? "border-[#E1392B] bg-[#E1392B]/10"
                          : "border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] hover:border-slate-400"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="font-bold text-[#E1392B]">
                          #{idea.rank} · {idea.platform} · {idea.format}
                        </span>
                        <span className="text-[#10B981] font-semibold tabular-nums">
                          {idea.predictedOutlierScore}x · ${idea.estRpmUsd} RPM
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-[#0B1120] dark:text-[#F8FAFC] truncate">
                        {idea.title}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{idea.hookAngle}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 12-Stage Interactive Grid */}
          {activeMission.stages && (
            <MissionStageGrid
              stages={activeMission.stages}
              currentStageIndex={activeMission.currentStageIndex}
              disabled={configMutation.isPending || advanceMutation.isPending}
              onToggleGate={(stageId, nextGate) =>
                configMutation.mutate({
                  missionId: activeMission.id,
                  toggleGateStageId: stageId,
                  stageGateMode: nextGate,
                })
              }
            />
          )}

          {activeMission.learnedUpdates && activeMission.learnedUpdates.length > 0 && (
            <div className="p-3 rounded-xs border border-[#10B981]/40 bg-emerald-500/5 space-y-1 text-xs">
              <div className="font-mono text-[10px] font-bold uppercase text-[#10B981]">
                Stage 12 SelfMem Learnings Recorded
              </div>
              {activeMission.learnedUpdates.map((item, idx) => (
                <div key={idx} className="text-[#0B1120] dark:text-[#F8FAFC]">
                  • {item}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <div className="p-8 rounded-xs border border-dashed border-[#CDD5E0] dark:border-[#252C3B] text-center text-xs text-slate-500">
          No 12-Stage Missions yet. Pick a preset or enter a prompt above and click Launch Mission.
        </div>
      )}
    </div>
  );
}
