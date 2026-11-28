import { Loader2, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useState } from "react";
import type {
  ExperimentScope,
  ExperimentStrategy,
  ExperimentTargetEntityType,
} from "../../../shared/types";
import { useCloakedLinksQuery, useOffersQuery } from "../../api/affiliates";
import { useCreateExperimentMutation } from "../../api/experiments";
import { useEmailSequencesQuery, useLandingPagesQuery } from "../../api/funnels";
import { useClipsQuery } from "../../api/studio";
import { useUiStore } from "../../stores/uiStore";
import { useDialogA11y } from "../../hooks/useDialogA11y";

interface ArmDraft {
  label: string;
  detail: string;
  offerId: string;
}

const SCOPE_OPTIONS: Array<{
  id: ExperimentScope;
  label: string;
  entityType: ExperimentTargetEntityType;
  defaultStrategy: ExperimentStrategy;
}> = [
  { id: "video_hook_ab", label: "Video Hook / Trial Reel A/B", entityType: "clip", defaultStrategy: "classic_ab" },
  { id: "landing_page_bandit", label: "Landing Page Bandit (/lp)", entityType: "landing_page", defaultStrategy: "thompson_bandit" },
  { id: "cloaked_link_bandit", label: "Cloaked Link Splitter (/go)", entityType: "cloaked_link", defaultStrategy: "thompson_bandit" },
  { id: "email_subject_ab", label: "Email Subject Line A/B", entityType: "email_step", defaultStrategy: "classic_ab" },
];

export function CreateExperimentModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { pushToast } = useUiStore();
  const createMut = useCreateExperimentMutation();
  const clipsQ = useClipsQuery();
  const linksQ = useCloakedLinksQuery();
  const pagesQ = useLandingPagesQuery();
  const seqQ = useEmailSequencesQuery();
  const offersQ = useOffersQuery();

  const [name, setName] = useState("");
  const [scope, setScope] = useState<ExperimentScope>("cloaked_link_bandit");
  const [strategy, setStrategy] = useState<ExperimentStrategy>("thompson_bandit");
  const [niche, setNiche] = useState("tech-ai");
  const [targetId, setTargetId] = useState("");
  const [minSampleSize, setMinSampleSize] = useState(30);
  const [minExplorationFloor, setMinExplorationFloor] = useState(5);
  const [arms, setArms] = useState<ArmDraft[]>([
    { label: "Arm A · Control", detail: "", offerId: "" },
    { label: "Arm B · Challenger", detail: "", offerId: "" },
  ]);

  useDialogA11y(open, onClose);

  if (!open) return null;

  const scopeMeta = SCOPE_OPTIONS.find((s) => s.id === scope) || SCOPE_OPTIONS[2];
  const clips = clipsQ.data?.clips || [];
  const links = linksQ.data?.links || [];
  const pages = pagesQ.data?.pages || [];
  const sequences = seqQ.data?.sequences || [];
  const offers = offersQ.data?.offers || [];

  const applyTrialReelPreset = () => {
    setScope("video_hook_ab");
    setStrategy("thompson_bandit");
    setName((prev) => prev || "IG Trial Reel 3-Hook Variant Test");
    setArms([
      { label: "Hook 1 · Proof-First Visual", detail: "Open on retention graph jump + -14 LUFS cold open", offerId: "" },
      { label: "Hook 2 · Contrarian Callout", detail: "Stop doing broad 5-second intros", offerId: "" },
      { label: "Hook 3 · Speed Demo Split", detail: "2-second side-by-side timeline cut", offerId: "" },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validArms = arms.filter((a) => a.label.trim().length > 0);
    if (!name.trim() || validArms.length < 2) return;

    try {
      const created = await createMut.mutateAsync({
        name: name.trim(),
        scope,
        strategy,
        niche: niche.trim() || null,
        targetEntityType: targetId ? scopeMeta.entityType : null,
        targetEntityId: targetId || null,
        minSampleSize,
        minExplorationFloor,
        arms: validArms.map((a) => ({
          label: a.label.trim(),
          ...(a.offerId ? { offerId: a.offerId } : {}),
          ...(scope === "landing_page_bandit" && a.detail.trim() ? { headline: a.detail.trim() } : {}),
          ...(scope === "email_subject_ab" && a.detail.trim() ? { subjectLine: a.detail.trim() } : {}),
          ...(scope === "video_hook_ab" && a.detail.trim() ? { hookText: a.detail.trim() } : {}),
        })),
      });
      pushToast({
        title: "Split-test launched",
        detail: `${created.experiment.name} (${created.experiment.arms.length} arms)`,
        tone: "emerald",
      });
      setName("");
      setTargetId("");
      onClose();
    } catch (err) {
      pushToast({
        title: "Failed to create experiment",
        detail: err instanceof Error ? err.message : "Validation error",
        tone: "crimson",
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Launch Split-Test or Thompson Bandit"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xs border border-[#252C3B] bg-white dark:bg-[#151922] p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#DCE2EC] dark:border-[#252C3B] pb-3">
          <div>
            <div className="font-mono text-[10px] text-[#E1392B] uppercase">Experiment Studio</div>
            <h3 className="font-display text-base font-bold">Launch Split-Test or Thompson Bandit</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={applyTrialReelPreset}
              className="h-7 px-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] text-[11px] font-mono inline-flex items-center gap-1 hover:border-[#E1392B]"
            >
              <Sparkles className="w-3 h-3 text-[#E1392B]" />
              <span>3-Hook Trial Reel Preset</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Create Experiment modal"
              className="p-1 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1 md:col-span-2">
            <span className="font-mono text-[10px] text-slate-500 uppercase">Experiment Name</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., /go/studio-kit Offer Split Bandit"
              className="w-full h-9 px-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10px] text-slate-500 uppercase">Test Scope</span>
            <select
              value={scope}
              onChange={(e) => {
                const next = e.target.value as ExperimentScope;
                setScope(next);
                setTargetId("");
                const found = SCOPE_OPTIONS.find((s) => s.id === next);
                if (found) setStrategy(found.defaultStrategy);
              }}
              className="w-full h-9 px-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            >
              {SCOPE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10px] text-slate-500 uppercase">Allocation Engine</span>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as ExperimentStrategy)}
              className="w-full h-9 px-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            >
              <option value="thompson_bandit">Thompson Sampling Bandit (Auto-Rebalance)</option>
              <option value="classic_ab">Classic A/B Split (Two-Proportion Z-Test)</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-mono text-[10px] text-slate-500 uppercase">Attach Live Target</span>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            >
              <option value="">None (Manual / Standalone)</option>
              {scope === "cloaked_link_bandit" && links.map((l) => (
                <option key={l.id} value={l.id}>/go/{l.slug} · {l.label}</option>
              ))}
              {scope === "landing_page_bandit" && pages.map((p) => (
                <option key={p.id} value={p.id}>/lp/{p.slug} · {p.headline}</option>
              ))}
              {scope === "video_hook_ab" && clips.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
              {scope === "email_subject_ab" && sequences.flatMap((s) =>
                (s.steps || []).map((st) => (
                  <option key={st.id} value={st.id}>{s.name} · Step {st.stepOrder + 1}: {st.subjectA}</option>
                ))
              )}
            </select>
          </label>

          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="font-mono text-[10px] text-slate-500 uppercase">Niche</span>
              <input
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                className="w-full h-9 px-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-mono text-[10px] text-slate-500 uppercase">Min Sample</span>
              <input
                type="number"
                min={5}
                value={minSampleSize}
                onChange={(e) => setMinSampleSize(Number(e.target.value) || 30)}
                className="w-full h-9 px-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="font-mono text-[10px] text-slate-500 uppercase">Floor %</span>
              <input
                type="number"
                min={0}
                max={30}
                value={minExplorationFloor}
                onChange={(e) => setMinExplorationFloor(Number(e.target.value) || 0)}
                className="w-full h-9 px-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] font-mono tabular-nums"
              />
            </label>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] text-slate-500 uppercase">
              Variant Arms ({arms.length}/5)
            </span>
            {arms.length < 5 && (
              <button
                type="button"
                onClick={() =>
                  setArms((prev) => [...prev, { label: `Arm ${String.fromCharCode(65 + prev.length)}`, detail: "", offerId: "" }])
                }
                className="h-7 px-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] text-[11px] font-medium inline-flex items-center gap-1 hover:border-[#10B981]"
              >
                <Plus className="w-3 h-3" />
                <span>Add Arm</span>
              </button>
            )}
          </div>

          <div className="space-y-2">
            {arms.map((arm, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs"
              >
                <input
                  required
                  value={arm.label}
                  onChange={(e) =>
                    setArms((prev) => prev.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it)))
                  }
                  placeholder="Arm Label"
                  className="sm:col-span-4 h-8 px-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                />
                {scope === "cloaked_link_bandit" ? (
                  <select
                    value={arm.offerId}
                    onChange={(e) =>
                      setArms((prev) => prev.map((it, i) => (i === idx ? { ...it, offerId: e.target.value } : it)))
                    }
                    className="sm:col-span-7 h-8 px-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                  >
                    <option value="">Default link offer (or pick override)</option>
                    {offers.map((o) => (
                      <option key={o.id} value={o.id}>{o.partnerName} · {o.offerHook}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={arm.detail}
                    onChange={(e) =>
                      setArms((prev) => prev.map((it, i) => (i === idx ? { ...it, detail: e.target.value } : it)))
                    }
                    placeholder={
                      scope === "landing_page_bandit"
                        ? "Variant Headline override..."
                        : scope === "email_subject_ab"
                          ? "Subject Line override..."
                          : "Hook text / visual note..."
                    }
                    className="sm:col-span-7 h-8 px-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                  />
                )}
                <div className="sm:col-span-1 flex justify-end">
                  {arms.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setArms((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-slate-400 hover:text-[#E1392B]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-[#DCE2EC] dark:border-[#252C3B]">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] text-xs font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createMut.isPending}
            className="h-9 px-4 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {createMut.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Launch Experiment</span>
          </button>
        </div>
      </form>
    </div>
  );
}
