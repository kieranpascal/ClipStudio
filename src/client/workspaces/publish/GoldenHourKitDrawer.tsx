import { Copy, Flame, Loader2, X } from "lucide-react";
import { useEffect } from "react";
import { useGoldenHourKitMutation } from "../../api/apexQuantFleet";
import { useUiStore } from "../../stores/uiStore";

export function GoldenHourKitDrawer({
  clipId,
  onClose,
}: {
  clipId: string | null;
  onClose: () => void;
}) {
  const { pushToast } = useUiStore();
  const kitMut = useGoldenHourKitMutation();

  useEffect(() => {
    if (clipId) {
      void kitMut.mutateAsync(clipId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clipId]);

  if (!clipId) return null;
  const kit = kitMut.data?.kit;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Golden Hour Launch Protocol Kit"
      className="fixed inset-0 z-50 bg-black/60 flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg h-full bg-[#0B0E14] text-[#F8FAFC] border-l border-[#252C3B] overflow-y-auto p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#252C3B]">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#E1392B]" />
            <div>
              <div className="font-mono text-[10px] text-[#10B981]">FIRST-60-MINUTE PROTOCOL</div>
              <h3 className="font-display text-base font-bold">
                Golden Hour Launch Kit
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Golden Hour drawer"
            className="h-8 w-8 rounded-xs border border-[#252C3B] inline-flex items-center justify-center text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {kitMut.isPending || !kit ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs font-mono text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-[#E1392B]" />
            <span>Synthesizing Golden Hour conversion pack...</span>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="font-semibold text-sm">{kit.clipTitle}</div>

            <div className="p-3 rounded-xs border border-[#10B981]/40 bg-[#10B981]/10 space-y-1.5">
              <div className="flex items-center justify-between font-mono text-[10px] text-[#10B981]">
                <span>1. PINNED CTA COMMENT</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(kit.pinnedCtaComment);
                    pushToast({ title: "Pinned CTA comment copied", tone: "emerald" });
                  }}
                  className="inline-flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
              <p className="text-slate-100 leading-relaxed">{kit.pinnedCtaComment}</p>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-[10px] text-slate-400">
                2. SEEDED CURIOSITY / DEBATE COMMENTS (3)
              </div>
              {kit.seededComments.map((c, idx) => (
                <div
                  key={c.angle}
                  className="p-2.5 rounded-xs border border-[#252C3B] bg-[#151922] space-y-1"
                >
                  <div className="font-mono text-[10px] text-[#F59E0B]">
                    #{idx + 1} · {c.angle}
                  </div>
                  <div className="text-slate-200">{c.text}</div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="font-mono text-[10px] text-slate-400">
                3. COMMENT-TO-DM KEYWORD CHECKLIST
              </div>
              {kit.dmKeywordChecklist.length === 0 ? (
                <div className="p-2.5 rounded-xs border border-[#252C3B] bg-[#151922] font-mono text-[11px] text-slate-400">
                  No active DM keyword triggers yet — using primary /go link fallback.
                </div>
              ) : (
                kit.dmKeywordChecklist.map((d) => (
                  <div
                    key={d.triggerId}
                    className="p-2.5 rounded-xs border border-[#252C3B] bg-[#151922] flex items-center justify-between gap-2 font-mono text-[11px]"
                  >
                    <span className="text-[#10B981] font-bold">DM:{d.keyword.toUpperCase()}</span>
                    <span className="text-slate-400">
                      {d.matchMode} → {d.destinationPreview}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <div className="font-mono text-[10px] text-slate-400">
                4. 15 / 30 / 60-MINUTE ENGAGEMENT MILESTONES
              </div>
              {kit.milestones.map((m) => (
                <div
                  key={m.minuteMark}
                  className="p-2.5 rounded-xs border border-[#252C3B] bg-[#151922] space-y-0.5"
                >
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="text-[#E1392B] font-bold">{m.minuteMark}</span>
                    <span className="text-[#10B981]">{m.goalMetric}</span>
                  </div>
                  <div className="text-slate-300">{m.targetAction}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
