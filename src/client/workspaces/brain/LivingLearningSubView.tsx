import { Check, Loader2, Radar, ShieldAlert, X } from "lucide-react";
import {
  useApplyPolicyPatchMutation,
  usePolicyRadarQuery,
  useScanPolicyRadarMutation,
  useUpdatePolicyStatusMutation,
} from "../../api/omnibusLearning";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";
import { BriefingsAndSkillGapPanel } from "./BriefingsAndSkillGapPanel";

export function LivingLearningSubView() {
  const pushToast = useUiStore((s) => s.pushToast);
  const radarQuery = usePolicyRadarQuery(true);
  const scanMut = useScanPolicyRadarMutation();
  const statusMut = useUpdatePolicyStatusMutation();
  const patchMut = useApplyPolicyPatchMutation();

  const alerts = radarQuery.data?.alerts || [];

  return (
    <div className="p-5 space-y-5">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Platform Algorithm & Policy Radar"
          detail="Detects YouTube, TikTok, IG, UK ASA/US FTC & EU AI Act shifts and proposes ASK-gated patches to Compliance Pre-Flight Guard & SelfMem"
          rightSlot={
            <button
              type="button"
              disabled={scanMut.isPending}
              onClick={async () => {
                const res = await scanMut.mutateAsync({ dryRun: true });
                pushToast({
                  title: `Policy Radar Scanned ${res.scannedCount} Sources`,
                  detail: `${res.newlyDetectedCount} new alert(s) persisted`,
                  tone: "emerald",
                });
              }}
              className="h-8 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold text-xs inline-flex items-center gap-1.5"
            >
              {scanMut.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Radar className="w-3.5 h-3.5" />
              )}
              <span>Scan Policy Radar</span>
            </button>
          }
        />

        <div className="space-y-2.5 text-xs">
          {alerts.map((al) => (
            <div
              key={al.id}
              className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-1.5 py-0.5 rounded-xs font-mono text-[10px] font-bold uppercase ${
                      al.severity === "critical"
                        ? "bg-[#E1392B]/15 text-[#E1392B]"
                        : al.severity === "warning"
                          ? "bg-[#F59E0B]/15 text-[#F59E0B]"
                          : "bg-sky-500/15 text-sky-400"
                    }`}
                  >
                    {al.severity}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">{al.platform}</span>
                  <span className="font-display font-bold text-sm">{al.title}</span>
                </div>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B]">
                  {al.status}
                </span>
              </div>

              <p className="text-slate-600 dark:text-slate-300 text-[11px]">{al.summary}</p>
              <div className="p-2 rounded-xs bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B] font-mono text-[10px] text-[#10B981]">
                PROPOSED PATCH ({al.proposedCompliancePatch.targetRuleKey}):{" "}
                {al.proposedCompliancePatch.playbookRuleText}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {al.status !== "applied_to_guard" && (
                  <button
                    type="button"
                    disabled={patchMut.isPending}
                    onClick={async () => {
                      const res = await patchMut.mutateAsync({ id: al.id });
                      pushToast({
                        title:
                          res.status === "awaiting_approval"
                            ? `ASK Gate Created (${res.approveToken || "Pending"})`
                            : "Compliance Patch Applied",
                        detail: "Review & approve in Command Inbox or Pocket CEO to activate live guard patch.",
                        tone: res.status === "awaiting_approval" ? "amber" : "emerald",
                      });
                    }}
                    className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white font-semibold text-[11px] inline-flex items-center gap-1"
                  >
                    <ShieldAlert className="w-3 h-3" />
                    <span>Apply Patch to Guard (ASK)</span>
                  </button>
                )}
                {al.status === "unread" && (
                  <button
                    type="button"
                    onClick={() => void statusMut.mutateAsync({ id: al.id, status: "acknowledged" })}
                    className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] inline-flex items-center gap-1"
                  >
                    <Check className="w-3 h-3 text-[#10B981]" />
                    <span>Acknowledge</span>
                  </button>
                )}
                {al.status !== "dismissed" && al.status !== "applied_to_guard" && (
                  <button
                    type="button"
                    onClick={() => void statusMut.mutateAsync({ id: al.id, status: "dismissed" })}
                    className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] text-slate-400 inline-flex items-center gap-1"
                  >
                    <X className="w-3 h-3" />
                    <span>Dismiss</span>
                  </button>
                )}
              </div>
            </div>
          ))}
          {alerts.length === 0 && (
            <div className="p-4 text-center text-xs text-slate-500 border border-dashed border-[#CDD5E0] dark:border-[#252C3B] rounded-xs">
              Click <strong>Scan Policy Radar</strong> to detect 2026 platform monetization &amp; disclosure policy shifts.
            </div>
          )}
        </div>
      </section>

      <BriefingsAndSkillGapPanel />
    </div>
  );
}
