import { GitBranch, Loader2, Sparkles, X } from "lucide-react";
import { useState } from "react";
import type { ClipHealthScore, ClipRecord, ComplianceCheckResult } from "../../../shared/types";
import { useClipVariantsQuery, useForkClipMutation } from "../../api/studioPhase9a";
import { useDialogA11y } from "../../hooks/useDialogA11y";
import { useUiStore } from "../../stores/uiStore";

export function ClipVariantDiffDrawer({
  open,
  activeClip,
  onClose,
  onSelectClip,
}: {
  open: boolean;
  activeClip: ClipRecord;
  onClose: () => void;
  onSelectClip: (clipId: string) => void;
}) {
  const [variantLabel, setVariantLabel] = useState("Hook Variant B");
  const [hookBannerText, setHookBannerText] = useState("");
  const [createExperiment, setCreateExperiment] = useState(true);

  const variantsQuery = useClipVariantsQuery(activeClip.id, open);
  const forkMut = useForkClipMutation();
  const { pushToast } = useUiStore();

  useDialogA11y(open, onClose);

  if (!open) return null;

  const variants = variantsQuery.data?.variants || [activeClip];
  const primary = variants.find((v) => !v.parentClipId) || variants[0] || activeClip;
  const challenger = variants.find((v) => v.id !== primary.id) || null;

  async function handleFork(e: React.FormEvent) {
    e.preventDefault();
    const res = await forkMut.mutateAsync({
      clipId: primary.id,
      variantLabel: variantLabel.trim() || "Variant B",
      hookBannerText: hookBannerText.trim() || undefined,
      createExperiment,
    });
    pushToast({
      title: `Forked ${res.forkedClip.variantLabel || "Variant"}`,
      detail: res.experiment
        ? `Linked Hook A/B experiment "${res.experiment.name}" created`
        : res.forkedClip.title,
      tone: "emerald",
    });
    setHookBannerText("");
  }

  function renderVariantCard(clip: ClipRecord, tag: string) {
    const layout = (clip.layout || {}) as Record<string, unknown>;
    const health = clip.clipHealth as unknown as ClipHealthScore | null;
    const hookGrade = clip.hookGrade as unknown as { overallScore?: number } | null;
    const comp = clip.complianceFlags as unknown as ComplianceCheckResult | null;

    return (
      <div className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="px-1.5 py-0.5 rounded-[2px] bg-[#E1392B]/15 text-[#E1392B] font-mono text-[10px] font-bold uppercase">
            {tag}
          </span>
          <button
            type="button"
            onClick={() => {
              onSelectClip(clip.id);
              onClose();
            }}
            className="text-[11px] font-mono text-emerald-700 dark:text-[#10B981] hover:underline"
          >
            Load in Cut Studio →
          </button>
        </div>

        <div className="font-display text-sm font-bold">{clip.title}</div>

        <div className="p-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">HOOK BANNER</div>
          <div className="font-semibold text-[#E1392B] mt-0.5">
            {String(layout.hookBannerText || clip.title)}
          </div>
        </div>

        <div className="p-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-white dark:bg-[#151922]">
          <div className="font-mono text-[10px] text-slate-500">SCRIPT / TRANSCRIPT</div>
          <div className="text-[11px] text-slate-700 dark:text-slate-300 mt-0.5 whitespace-pre-wrap max-h-28 overflow-y-auto">
            {clip.transcript || "No transcript saved."}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 font-mono text-[10px] tabular-nums">
          <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
            <div className="text-slate-500">HOOK GRADE</div>
            <div className="font-bold">{hookGrade?.overallScore ?? "—"}</div>
          </div>
          <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
            <div className="text-slate-500">CLIP HEALTH</div>
            <div className="font-bold text-emerald-700 dark:text-[#10B981]">
              {health?.overallScore ?? "—"}
            </div>
          </div>
          <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#DCE2EC] dark:border-[#252C3B]">
            <div className="text-slate-500">COMPLIANCE</div>
            <div className="font-bold">{comp ? `${comp.score}/100` : "—"}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Clip Fork and Variant Diff Comparison"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[88vh] rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-col shadow-2xl overflow-hidden"
      >
        <div className="h-12 px-4 border-b border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[#E1392B]" />
            <h2 className="font-display text-sm font-bold">
              Clip Forking &amp; Side-by-Side Hook Variant Diff ({variants.length} versions)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close variant diff drawer"
            className="p-1 text-slate-500 hover:text-[#0B1120] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <form
            onSubmit={handleFork}
            className="p-3 rounded-xs border border-[#E1392B]/30 bg-[#E1392B]/5 grid grid-cols-1 md:grid-cols-12 gap-2 text-xs items-center"
          >
            <input
              type="text"
              value={variantLabel}
              onChange={(e) => setVariantLabel(e.target.value)}
              placeholder="Variant label (e.g. Contrarian Hook B)"
              className="md:col-span-3 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <input
              type="text"
              value={hookBannerText}
              onChange={(e) => setHookBannerText(e.target.value)}
              placeholder="New 0–3s hook banner text..."
              className="md:col-span-5 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
            />
            <label className="md:col-span-2 inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
              <input
                type="checkbox"
                checked={createExperiment}
                onChange={(e) => setCreateExperiment(e.target.checked)}
                className="accent-[#E1392B]"
              />
              <span>Register Hook A/B</span>
            </label>
            <button
              type="submit"
              disabled={forkMut.isPending}
              className="md:col-span-2 h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center justify-center gap-1"
            >
              {forkMut.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>Fork Clip</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {renderVariantCard(primary, primary.variantLabel || "PARENT / CONTROL")}
            {challenger ? (
              renderVariantCard(challenger, challenger.variantLabel || "FORKED VARIANT")
            ) : (
              <div className="p-6 rounded-xs border border-dashed border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-center text-center text-xs text-slate-500">
                Create a forked variant above to compare Hook Banner, Script, Hook Grade, and Clip Health side by side.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
