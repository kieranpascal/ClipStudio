import { Check, Cpu, Mic, Play, Save, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { BrainPolicyConfig } from "../../../shared/types";
import {
  useBrainPolicy,
  usePatchBrainPolicyMutation,
  usePatchPlaybookRuleMutation,
  usePlaybookRules,
  useRunLearningCycleMutation,
} from "../../api/playbook";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";

export function PolicyVoiceSubView() {
  const policyQuery = useBrainPolicy(true);
  const candidatesQuery = usePlaybookRules(true, { status: "hypothesis" });
  const patchPolicyMutation = usePatchBrainPolicyMutation();
  const runCycleMutation = useRunLearningCycleMutation();
  const patchRuleMutation = usePatchPlaybookRuleMutation();

  const [form, setForm] = useState<BrainPolicyConfig | null>(null);
  const policy = policyQuery.data?.policy;

  useEffect(() => {
    if (policy && !form) {
      setForm(policy);
    }
  }, [policy, form]);

  const draft = form || policy;
  const candidates = candidatesQuery.data?.rules || [];
  const lastReport = runCycleMutation.data?.report;

  const handleSave = () => {
    if (!draft) return;
    patchPolicyMutation.mutate({
      learningCadence: draft.learningCadence,
      autoAdoptSafeRules: draft.autoAdoptSafeRules,
      minConfidenceForAutoAdopt: draft.minConfidenceForAutoAdopt,
      minSampleSizeForAutoAdopt: draft.minSampleSizeForAutoAdopt,
      brandVoicePersona: draft.brandVoicePersona,
      brandVoiceTone: draft.brandVoiceTone,
      customVoiceDirective: draft.customVoiceDirective,
    });
  };

  if (!draft) {
    return (
      <div className="p-6 text-xs font-mono text-slate-500">
        Loading Scheduled Learning & Brand Voice policy...
      </div>
    );
  }

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-2 gap-5">
      {/* Scheduled Self-Learning Policy + Brand Voice */}
      <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Scheduled Self-Research & Brand Voice"
          detail={
            draft.lastLearningCycleAt
              ? `Last cycle: ${draft.lastLearningCycleAt.slice(0, 16)}Z`
              : "No cycle run yet"
          }
          rightSlot={
            <button
              type="button"
              disabled={runCycleMutation.isPending}
              onClick={() => runCycleMutation.mutate()}
              className="h-8 px-3 rounded-xs border border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#10B981]/20 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{runCycleMutation.isPending ? "Running..." : "Run Learning Cycle Now"}</span>
            </button>
          }
        />

        {lastReport && (
          <div className="p-3 rounded-xs border border-[#10B981]/40 bg-emerald-500/5 text-xs space-y-1">
            <div className="font-mono text-[10px] font-bold text-[#10B981]">
              CYCLE COMPLETE · {lastReport.proposedRules.length} PROPOSED ·{" "}
              {lastReport.autoPromotedRuleIds.length} AUTO-ADOPTED
            </div>
            <div>{lastReport.summary}</div>
          </div>
        )}

        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="font-mono text-[10px] uppercase text-slate-500 flex items-center gap-1">
                <Cpu className="w-3 h-3" /> Learning Cadence
              </span>
              <select
                value={draft.learningCadence}
                onChange={(e) =>
                  setForm({
                    ...draft,
                    learningCadence: e.target.value as BrainPolicyConfig["learningCadence"],
                  })
                }
                className="w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              >
                <option value="manual">Manual Only</option>
                <option value="6h">Every 6 Hours</option>
                <option value="12h">Every 12 Hours</option>
                <option value="24h">Every 24 Hours</option>
              </select>
            </label>

            <label className="space-y-1 block">
              <span className="font-mono text-[10px] uppercase text-slate-500">
                Auto-Adopt Safe Hypotheses
              </span>
              <div className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between">
                <span>Promote hypothesis → testing</span>
                <input
                  type="checkbox"
                  checked={draft.autoAdoptSafeRules}
                  onChange={(e) =>
                    setForm({ ...draft, autoAdoptSafeRules: e.target.checked })
                  }
                />
              </div>
            </label>
          </div>

          <div className="pt-2 border-t border-[#DCE2EC] dark:border-[#252C3B] space-y-2.5">
            <div className="font-mono text-[10px] uppercase text-[#E1392B] font-bold flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5" />
              <span>Brand Voice & Prompt Directive</span>
            </div>

            <label className="space-y-1 block">
              <span className="text-[11px] text-slate-500">Brand Voice Persona</span>
              <input
                type="text"
                value={draft.brandVoicePersona}
                onChange={(e) => setForm({ ...draft, brandVoicePersona: e.target.value })}
                className="w-full h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-[11px] text-slate-500">Voice Tone</span>
              <input
                type="text"
                value={draft.brandVoiceTone}
                onChange={(e) => setForm({ ...draft, brandVoiceTone: e.target.value })}
                className="w-full h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-[11px] text-slate-500">Custom System Voice Directive</span>
              <textarea
                rows={3}
                value={draft.customVoiceDirective}
                onChange={(e) =>
                  setForm({ ...draft, customVoiceDirective: e.target.value })
                }
                className="w-full p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] resize-none"
              />
            </label>
          </div>

          <button
            type="button"
            disabled={patchPolicyMutation.isPending}
            onClick={handleSave}
            className="h-8 px-4 rounded-xs bg-[#E1392B] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#c83024] disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{patchPolicyMutation.isPending ? "Saving..." : "Save Policy & Brand Voice"}</span>
          </button>
        </div>
      </section>

      {/* Candidate Rule Inbox */}
      <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Candidate Hypothesis Inbox"
          detail={`${candidates.length} hypothesis rule(s) awaiting review`}
        />

        <div className="space-y-2 max-h-[480px] overflow-y-auto pr-1">
          {candidates.map((rule) => (
            <div
              key={rule.id}
              className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                <span className="text-sky-500 font-bold uppercase">
                  {rule.domain} · {rule.niche || "all"} · conf{" "}
                  {(rule.confidenceScore * 100).toFixed(0)}%
                </span>
                <span className="text-slate-500">n={rule.sampleSize}</span>
              </div>
              <div className="font-semibold text-[#0B1120] dark:text-[#F8FAFC]">
                {rule.ruleText}
              </div>
              {rule.rationale && (
                <div className="text-[11px] text-slate-500">{rule.rationale}</div>
              )}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={patchRuleMutation.isPending}
                  onClick={() =>
                    patchRuleMutation.mutate({
                      id: rule.id,
                      action: "promote",
                      rationale: "Approved candidate into active testing",
                    })
                  }
                  className="h-7 px-2.5 rounded-xs bg-[#10B981] text-[#080A0F] text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <Check className="w-3 h-3" />
                  <span>Approve to Testing</span>
                </button>
                <button
                  type="button"
                  disabled={patchRuleMutation.isPending}
                  onClick={() =>
                    patchRuleMutation.mutate({
                      id: rule.id,
                      action: "retire",
                      isAntiPattern: false,
                      rationale: "Dismissed from candidate inbox",
                    })
                  }
                  className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[#E1392B] hover:text-[#E1392B]"
                >
                  <X className="w-3 h-3" />
                  <span>Dismiss</span>
                </button>
              </div>
            </div>
          ))}

          {candidates.length === 0 && (
            <div className="py-8 text-center text-xs text-slate-500">
              Candidate inbox clear. Run a Learning Cycle, launch a 12-Stage Mission, or promote Copilot feedback to generate hypotheses.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
