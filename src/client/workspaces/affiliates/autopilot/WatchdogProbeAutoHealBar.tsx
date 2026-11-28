import { Activity, ShieldCheck, Wand2 } from "lucide-react";
import {
  useAutoHealWatchdogMutation,
  useRunWatchdogProbeMutation,
  useWatchdogProbeLogsQuery,
} from "../../../api/conversionApex";
import { StudioSectionHeader } from "../../../components/chrome/StudioChrome";
import { useUiStore } from "../../../stores/uiStore";

export function WatchdogProbeAutoHealBar() {
  const { pushToast } = useUiStore();
  const logsQuery = useWatchdogProbeLogsQuery();
  const probeMut = useRunWatchdogProbeMutation();
  const healMut = useAutoHealWatchdogMutation();

  const logs = logsQuery.data?.logs || [];

  async function runProbe(dryRun: boolean) {
    const res = await probeMut.mutateAsync({ dryRun });
    pushToast({
      title: dryRun ? "Watchdog Dry-Run Probe Complete" : "Live SSRF-Guarded Probe Complete",
      detail: `Probed ${res.probedCount} destinations: ${res.healthyCount} healthy, ${res.degradedCount} degraded, ${res.brokenCount} broken.`,
      tone: res.brokenCount > 0 ? "amber" : "emerald",
    });
  }

  return (
    <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
      <StudioSectionHeader
        zone="telemetry"
        title="Automated Watchdog Destination Probe & 1-Click Auto-Heal History"
        detail="SSRF-guarded public HTTP probe (blocks localhost/private/metadata IPs) · historical checks in watchdog_probe_logs"
        rightSlot={
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={probeMut.isPending}
              onClick={() => void runProbe(true)}
              className="h-7 px-2.5 rounded-xs bg-[#10B981] text-[#080A0F] text-[11px] font-bold inline-flex items-center gap-1"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Probe Destinations (Dry-Run)</span>
            </button>
            <button
              type="button"
              disabled={probeMut.isPending}
              onClick={() => void runProbe(false)}
              className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[#E1392B]"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Live SSRF Probe</span>
            </button>
          </div>
        }
      />

      {logs.length === 0 ? (
        <div className="text-xs font-mono text-slate-500">
          No destination probes recorded yet. Click &ldquo;Probe Destinations (Dry-Run)&rdquo; to audit active /go links, offers, and bounties.
        </div>
      ) : (
        <div className="overflow-x-auto max-h-52">
          <table className="w-full text-left text-xs font-mono">
            <thead className="text-[10px] text-slate-500 border-b border-[#DCE2EC] dark:border-[#252C3B]">
              <tr>
                <th className="py-1.5 pr-3">ENTITY</th>
                <th className="py-1.5 pr-3">TARGET URL</th>
                <th className="py-1.5 pr-3">STATUS</th>
                <th className="py-1.5 pr-3">VERDICT</th>
                <th className="py-1.5 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F6] dark:divide-[#1E2433]">
              {logs.slice(0, 12).map((log) => (
                <tr key={log.id}>
                  <td className="py-1.5 pr-3">
                    {log.entityType}:{log.entityId}
                  </td>
                  <td className="py-1.5 pr-3 text-slate-400 max-w-xs truncate">{log.targetUrl}</td>
                  <td className="py-1.5 pr-3 tabular-nums">
                    {log.httpStatus ?? "—"} · {log.latencyMs}ms
                  </td>
                  <td className="py-1.5 pr-3">
                    <span
                      className={`px-1.5 py-0.5 rounded-[2px] text-[10px] font-bold ${
                        log.autoHealed || log.healthVerdict === "healthy"
                          ? "bg-[#10B981]/15 text-[#10B981]"
                          : log.healthVerdict === "degraded"
                            ? "bg-[#F59E0B]/15 text-[#F59E0B]"
                            : "bg-[#E1392B]/15 text-[#E1392B]"
                      }`}
                    >
                      {log.autoHealed ? "AUTO-HEALED" : log.healthVerdict}
                    </span>
                  </td>
                  <td className="py-1.5 text-right">
                    {log.healthVerdict !== "healthy" &&
                      !log.autoHealed &&
                      log.entityType !== "ugc_pack" && (
                        <button
                          type="button"
                          disabled={healMut.isPending}
                          onClick={async () => {
                            const res = await healMut.mutateAsync({
                              entityId: log.entityId,
                              entityType: log.entityType as "cloaked_link" | "clipping_bounty" | "affiliate_offer",
                            });
                            pushToast({
                              title: "Revenue Leak Auto-Healed",
                              detail: res.summary,
                              tone: "emerald",
                            });
                          }}
                          className="h-6 px-2 rounded-xs bg-[#E1392B] text-white text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          <Wand2 className="w-3 h-3" />
                          <span>1-Click Auto-Heal</span>
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
