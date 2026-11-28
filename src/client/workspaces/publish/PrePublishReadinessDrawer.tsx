import {
  CalendarClock,
  CheckCircle2,
  Link2,
  Loader2,
  Scissors,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useClipReadinessQuery, useScheduleClipMutation } from "../../api/distribution";
import { useSmartCtaMutation } from "../../api/phase9aRevenue";
import { useApplyDisclosureMutation } from "../../api/studio";
import { useDialogA11y } from "../../hooks/useDialogA11y";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";

export function PrePublishReadinessDrawer({
  clipId,
  targetPlatform,
  onClose,
}: {
  clipId: string | null;
  targetPlatform: string;
  onClose: () => void;
}) {
  const readinessQuery = useClipReadinessQuery(clipId, targetPlatform, Boolean(clipId));
  const disclosureMut = useApplyDisclosureMutation();
  const smartCtaMut = useSmartCtaMutation();
  const scheduleMut = useScheduleClipMutation();
  const { pushToast, setActiveWorkspace } = useUiStore();
  const { setSelectedClipId, setActiveSubView } = useStudioStore();

  useDialogA11y(Boolean(clipId), onClose);

  if (!clipId) return null;

  const data = readinessQuery.data;

  const handleApplyDisclosure = async () => {
    await disclosureMut.mutateAsync({ clipId, jurisdiction: "UK" });
    await readinessQuery.refetch();
    pushToast({ title: "#ad disclosure applied", detail: "Compliance check updated", tone: "emerald" });
  };

  const handleInjectSmartCta = async () => {
    const res = await smartCtaMut.mutateAsync({ clipId, applyToExpansionDefaults: true });
    await readinessQuery.refetch();
    const route = res.landingPageSlug
      ? `/lp/${res.landingPageSlug}`
      : res.cloakedLinkSlug
        ? `/go/${res.cloakedLinkSlug}`
        : res.disclosureTag;
    pushToast({
      title: "Smart CTA Auto-Injected",
      detail: `${route} (${res.matchedOffer.partnerName})`,
      tone: "emerald",
    });
  };

  const handleScheduleSlot = async (isoTimestamp: string, label: string) => {
    await scheduleMut.mutateAsync({
      clipId,
      scheduledFor: isoTimestamp,
      targetPlatform: targetPlatform as never,
    });
    await readinessQuery.refetch();
    pushToast({ title: `Scheduled: ${label}`, detail: isoTimestamp, tone: "emerald" });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex justify-end"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pre-Publish Funnel and Compliance Readiness"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-white dark:bg-[#151922] border-l border-[#CDD5E0] dark:border-[#252C3B] flex flex-col shadow-2xl"
      >
        <div className="h-12 px-4 border-b border-[#CDD5E0] dark:border-[#252C3B] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#E1392B]" />
            <h2 className="font-display text-sm font-bold text-[#0B1120] dark:text-[#F8FAFC]">
              Pre-Publish Funnel &amp; Compliance Readiness
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close readiness drawer"
            className="p-1 text-slate-500 hover:text-[#0B1120] dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {readinessQuery.isLoading ? (
            <div className="py-10 flex items-center justify-center gap-2 font-mono text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#E1392B]" />
              <span>Auditing render, disclosure &amp; funnel CTA...</span>
            </div>
          ) : data ? (
            <>
              <div className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold truncate">{data.clipTitle}</div>
                  <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                    Target: {data.targetPlatform}
                    {data.ctaSlug ? ` · CTA: ${data.ctaSlug}` : ""}
                  </div>
                </div>
                <span
                  className={`px-2 py-1 rounded-[2px] font-mono text-xs font-bold shrink-0 ${
                    data.overallStatus === "ready"
                      ? "bg-[#10B981]/15 text-emerald-700 dark:text-[#10B981]"
                      : data.overallStatus === "blocked"
                        ? "bg-[#E1392B]/15 text-[#C8281D] dark:text-[#E1392B]"
                        : "bg-[#F59E0B]/15 text-amber-700 dark:text-[#F59E0B]"
                  }`}
                >
                  {data.score}% READY
                </span>
              </div>

              <div className="space-y-2">
                <div className="font-mono text-[10px] uppercase text-slate-500 font-semibold">
                  5-Point Launch Gate
                </div>
                {data.checks.map((chk) => (
                  <div
                    key={chk.id}
                    className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-start gap-2.5"
                  >
                    {chk.status === "pass" ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-[#10B981] shrink-0 mt-0.5" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-[#F59E0B] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold text-[#0B1120] dark:text-[#F8FAFC]">{chk.label}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{chk.detail}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* 1-Click Fix Actions */}
              <div className="flex flex-wrap gap-2">
                {!data.hasDisclosure && (
                  <button
                    type="button"
                    disabled={disclosureMut.isPending}
                    onClick={() => void handleApplyDisclosure()}
                    className="h-8 px-3 rounded-xs bg-[#F59E0B] text-[#0B0E14] font-semibold inline-flex items-center gap-1.5"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Add #ad Disclosure</span>
                  </button>
                )}
                {!data.hasSmartCta && (
                  <button
                    type="button"
                    disabled={smartCtaMut.isPending}
                    onClick={() => void handleInjectSmartCta()}
                    className="h-8 px-3 rounded-xs bg-emerald-600 text-white font-semibold inline-flex items-center gap-1.5"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Auto-Inject Smart CTA</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedClipId(data.clipId);
                    setActiveSubView("cut-studio");
                    setActiveWorkspace("studio");
                    onClose();
                  }}
                  className="h-8 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] font-semibold inline-flex items-center gap-1.5 hover:border-[#E1392B]"
                >
                  <Scissors className="w-3.5 h-3.5 text-[#E1392B]" />
                  <span>Open in Cut Studio</span>
                </button>
              </div>

              {/* Optimal Queue Slot Picker */}
              <div className="space-y-2 pt-2 border-t border-[#DCE2EC] dark:border-[#252C3B]">
                <div className="font-mono text-[10px] uppercase text-slate-500 font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#E1392B]" />
                  <span>Recommended Collision-Free Peak Slots</span>
                </div>
                {data.recommendedSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-[#0B1120] dark:text-[#F8FAFC]">{slot.label}</div>
                      <div className="text-[11px] text-slate-500">{slot.reason}</div>
                    </div>
                    <button
                      type="button"
                      disabled={scheduleMut.isPending}
                      onClick={() => void handleScheduleSlot(slot.isoTimestamp, slot.label)}
                      className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      <CalendarClock className="w-3 h-3" />
                      <span>Book Slot</span>
                    </button>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
