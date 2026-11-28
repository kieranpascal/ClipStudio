import { ArrowRight, CheckCircle2, Circle, DollarSign, X } from "lucide-react";
import { type FeatureRegistryEntry, getVisualDiagramDataUri } from "../../../shared/registry";
import type { AcademyStepProgressRecord } from "../../../shared/types";
import { useToggleAcademyStepMutation } from "../../api/studioAcademyPitch";
import { useUiStore } from "../../stores/uiStore";

export function FeatureGuideDrawer({
  feature,
  progress,
  onClose,
}: {
  feature: FeatureRegistryEntry | null;
  progress?: AcademyStepProgressRecord;
  onClose: () => void;
}) {
  const { setActiveWorkspace, setUiMode, pushToast } = useUiStore();
  const toggleMut = useToggleAcademyStepMutation();

  if (!feature) return null;

  const completedSteps = new Set(progress?.completedSteps || []);
  const diagramUri = getVisualDiagramDataUri(feature.visualDiagramKey);

  function launchLiveStep(targetWorkspace: FeatureRegistryEntry["workspace"], targetSubView?: string) {
    setUiMode("pro");
    setActiveWorkspace(targetWorkspace, targetSubView ?? null);
    onClose();
    pushToast({
      title: `Launched ${feature?.title}`,
      detail: `Opened ${feature?.workspaceLabel} (${targetSubView || feature?.subView})`,
      tone: "emerald",
    });
  }

  return (
    <div
      role="dialog"
      aria-label={`Interactive Guide: ${feature.title}`}
      className="fixed inset-0 z-50 bg-black/70 flex justify-end"
    >
      <div className="w-full max-w-2xl h-full bg-white dark:bg-[#151922] border-l border-[#CDD5E0] dark:border-[#252C3B] overflow-y-auto p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px]">
              <span className="text-[#E1392B] font-bold">{feature.id.toUpperCase()}</span>
              <span className="px-1.5 py-0.5 rounded-[2px] bg-[#0B0E14] text-slate-300">
                {feature.phaseAdded}
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-[2px] font-bold ${
                  feature.status === "live"
                    ? "bg-[#10B981]/15 text-[#10B981]"
                    : "bg-[#F59E0B]/15 text-[#F59E0B]"
                }`}
              >
                {feature.status.toUpperCase()}
              </span>
            </div>
            <h3 className="font-display text-lg font-bold mt-1">{feature.title}</h3>
            <p className="text-xs text-slate-500">{feature.workspaceLabel} · {feature.subView}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Interactive Guide Drawer"
            className="h-8 w-8 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xs border border-[#252C3B] bg-[#0B0E14] overflow-hidden">
          <img src={diagramUri} alt={feature.title} className="w-full h-auto block" />
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{feature.summary}</p>

        <div className="p-3 rounded-xs border border-[#10B981]/35 bg-[#10B981]/10 text-xs flex items-start gap-2">
          <DollarSign className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
          <div>
            <div className="font-mono text-[10px] font-bold text-[#10B981]">MONETIZATION ANGLE</div>
            <div className="text-emerald-800 dark:text-emerald-200">{feature.monetizationAngle}</div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="font-mono text-[11px] font-bold text-slate-500 uppercase">
            Real-World Money-Making Use Cases
          </div>
          {feature.useCaseExamples.map((uc) => (
            <div
              key={uc.scenarioTitle}
              className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] text-xs space-y-1"
            >
              <div className="font-semibold text-[#E1392B]">{uc.scenarioTitle}</div>
              <div><strong className="text-slate-400">Setup:</strong> {uc.setup}</div>
              <div><strong className="text-slate-400">Workflow:</strong> {uc.workflow}</div>
              <div className="text-[#10B981] font-medium">
                <strong>Outcome:</strong> {uc.revenueOutcome}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="font-mono text-[11px] font-bold text-slate-500 uppercase">
              Interactive Step-by-Step Guide ({completedSteps.size}/{feature.interactiveGuideSteps.length})
            </div>
            <span className="font-mono text-[10px] text-[#10B981]">Saved to SQLite</span>
          </div>
          {feature.interactiveGuideSteps.map((step) => {
            const done = completedSteps.has(step.stepIndex);
            return (
              <div
                key={step.stepIndex}
                className={`p-3 rounded-xs border text-xs space-y-2 ${
                  done
                    ? "border-[#10B981]/45 bg-[#10B981]/5"
                    : "border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    disabled={toggleMut.isPending}
                    onClick={() =>
                      void toggleMut.mutateAsync({
                        featureId: feature.id,
                        stepIndex: step.stepIndex,
                        completed: !done,
                      })
                    }
                    className="flex items-start gap-2 text-left flex-1"
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold">
                        Step {step.stepIndex + 1}: {step.stepTitle}
                      </div>
                      <div className="text-slate-500 mt-0.5">{step.instruction}</div>
                      <div className="text-[11px] text-[#10B981] mt-1">
                        Expected: {step.expectedOutcome}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => launchLiveStep(step.targetWorkspace, step.targetSubView)}
                    className="h-7 px-2.5 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold text-[11px] inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Jump &amp; Try Live</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
