import { Check, ChevronDown, ChevronRight, Lock, Play, ShieldAlert, Unlock } from "lucide-react";
import { useState } from "react";
import type { MissionStageGateMode, MissionStageId, MissionStageRecord } from "../../../shared/types";

interface MissionStageGridProps {
  stages: MissionStageRecord[];
  currentStageIndex: number;
  disabled: boolean;
  onToggleGate: (stageId: MissionStageId, nextGate: MissionStageGateMode) => void;
}

export function MissionStageGrid({
  stages,
  currentStageIndex,
  disabled,
  onToggleGate,
}: MissionStageGridProps) {
  const [expandedTraceStageId, setExpandedTraceStageId] = useState<string | null>(null);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
      {stages.map((stage) => {
        const isCurrent = stage.index === currentStageIndex && stage.status !== "completed";
        const isCompleted = stage.status === "completed";
        const isAwaiting = stage.status === "awaiting_approval";
        const isFailed = stage.status === "failed";
        const hasTrace = Boolean(stage.reflectionTrace);
        const traceOpen = expandedTraceStageId === stage.id;

        const borderClass = isCompleted
          ? "border-[#10B981]/45 bg-emerald-500/5"
          : isAwaiting
            ? "border-[#F59E0B] bg-amber-500/10"
            : isFailed
              ? "border-[#E1392B] bg-[#E1392B]/10"
              : isCurrent
                ? "border-[#E1392B]/60 bg-white dark:bg-[#151922]"
                : "border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]";

        return (
          <div key={stage.id} className={`p-3 rounded-xs border space-y-2 ${borderClass}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-mono text-[10px]">
                  <span className="px-1.5 py-0.2 rounded-[2px] bg-[#080A0F]/10 dark:bg-white/10 font-bold tabular-nums">
                    {String(stage.index + 1).padStart(2, "0")}
                  </span>
                  <span className="uppercase font-semibold text-slate-500">{stage.id}</span>
                  {isCompleted && <Check className="w-3 h-3 text-[#10B981]" />}
                  {isAwaiting && <ShieldAlert className="w-3 h-3 text-[#F59E0B]" />}
                  {isCurrent && !isAwaiting && <Play className="w-3 h-3 text-[#E1392B]" />}
                </div>
                <div className="text-xs font-bold text-[#0B1120] dark:text-[#F8FAFC] mt-1">
                  {stage.label}
                </div>
              </div>

              <button
                type="button"
                disabled={disabled || isCompleted}
                onClick={() =>
                  onToggleGate(stage.id, stage.gateMode === "ASK" ? "AUTO" : "ASK")
                }
                title={
                  isCompleted
                    ? "Stage already completed"
                    : `Toggle ASK / AUTO gate (currently ${stage.gateMode})`
                }
                className={`px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-bold inline-flex items-center gap-1 border shrink-0 disabled:opacity-60 ${
                  stage.gateMode === "ASK"
                    ? "border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#F59E0B]"
                    : "border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]"
                }`}
              >
                {stage.gateMode === "ASK" ? (
                  <Lock className="w-2.5 h-2.5" />
                ) : (
                  <Unlock className="w-2.5 h-2.5" />
                )}
                <span>{stage.gateMode}</span>
              </button>
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
              {stage.summary || stage.description}
            </p>

            {stage.mutatedEntities.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {stage.mutatedEntities.map((m, idx) => (
                  <span
                    key={`${m.id}-${idx}`}
                    className="px-1.5 py-0.5 rounded-[2px] bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B] font-mono text-[10px] text-slate-600 dark:text-slate-300 truncate max-w-full"
                    title={m.detail}
                  >
                    {m.type}: {m.id}
                  </span>
                ))}
              </div>
            )}

            {hasTrace && stage.reflectionTrace && (
              <div className="pt-1 border-t border-[#DCE2EC] dark:border-[#252C3B]">
                <button
                  type="button"
                  onClick={() => setExpandedTraceStageId(traceOpen ? null : stage.id)}
                  className="w-full flex items-center justify-between text-[10px] font-mono font-semibold text-[#E1392B] hover:underline"
                >
                  <span>
                    Reflection Trace · {stage.reflectionTrace.passesUsed} pass(es) ·{" "}
                    {stage.reflectionTrace.finalScore}/100
                  </span>
                  {traceOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>

                {traceOpen && (
                  <div className="mt-2 p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B] space-y-2 text-[11px]">
                    <div>
                      <div className="font-mono text-[10px] uppercase text-slate-500">
                        Initial Draft
                      </div>
                      <pre className="mt-0.5 whitespace-pre-wrap font-sans text-[11px] text-slate-600 dark:text-slate-300">
                        {stage.reflectionTrace.initialDraft}
                      </pre>
                    </div>
                    {stage.reflectionTrace.critiqueNotes.map((note) => (
                      <div
                        key={note.pass}
                        className="p-1.5 rounded-[2px] bg-[#F8FAFC] dark:bg-[#0E1117] border border-[#DCE2EC] dark:border-[#252C3B] space-y-0.5"
                      >
                        <div className="font-mono text-[10px] font-bold text-[#F59E0B]">
                          Pass {note.pass} · Score {note.score}/100 ({note.adopted ? "ADOPTED" : "KEPT BEST"})
                        </div>
                        <div className="text-[10px] text-slate-500">{note.revisionFocus}</div>
                      </div>
                    ))}
                    <div>
                      <div className="font-mono text-[10px] uppercase text-[#10B981]">
                        Final Reflected Output ({stage.reflectionTrace.rulesApplied.length} rules applied)
                      </div>
                      <pre className="mt-0.5 whitespace-pre-wrap font-sans text-[11px] text-[#0B1120] dark:text-[#F8FAFC]">
                        {stage.reflectionTrace.finalOutput}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
