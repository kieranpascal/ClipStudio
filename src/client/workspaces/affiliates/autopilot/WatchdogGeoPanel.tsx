import { Globe, ShieldAlert, ShieldCheck, Wand2, Wrench } from "lucide-react";
import { useState } from "react";
import type { AffiliateOfferRecord } from "../../../../shared/types";
import { useCloakedLinksQuery, useUpdateCloakedLinkMutation } from "../../../api/affiliates";
import { useAutoHealWatchdogMutation } from "../../../api/conversionApex";
import { useRunWatchdogMutation, useWatchdogStatusQuery } from "../../../api/revenue";
import { StudioSectionHeader } from "../../../components/chrome/StudioChrome";
import { useUiStore } from "../../../stores/uiStore";
import { WatchdogProbeAutoHealBar } from "./WatchdogProbeAutoHealBar";

export function WatchdogGeoPanel({ offers }: { offers: AffiliateOfferRecord[] }) {
  const { pushToast } = useUiStore();
  const watchdogQuery = useWatchdogStatusQuery();
  const runWatchdog = useRunWatchdogMutation();
  const autoHeal = useAutoHealWatchdogMutation();
  const linksQuery = useCloakedLinksQuery();
  const updateLink = useUpdateCloakedLinkMutation();

  const links = linksQuery.data?.links || [];
  const [selectedLinkId, setSelectedLinkId] = useState(links[0]?.id || "");
  const [geoCode, setGeoCode] = useState("DE");
  const [geoUrl, setGeoUrl] = useState("https://example.com/de-offer");
  const [mobileUrl, setMobileUrl] = useState("");
  const [fallbackOfferId, setFallbackOfferId] = useState(offers[1]?.id || offers[0]?.id || "");
  const [fallbackUrl, setFallbackUrl] = useState("https://example.com/safe-backup");

  const activeLink = links.find((l) => l.id === selectedLinkId) || links[0];
  const report = watchdogQuery.data?.report;

  async function handleSaveRouting() {
    if (!activeLink) return;
    try {
      const nextGeo = { ...(activeLink.geoRouting || {}) };
      if (geoCode.trim() && geoUrl.trim()) {
        nextGeo[geoCode.trim().toUpperCase()] = geoUrl.trim();
      }
      await updateLink.mutateAsync({
        id: activeLink.id,
        patch: {
          geoRouting: nextGeo,
          deviceRouting: mobileUrl.trim() ? { mobile: mobileUrl.trim() } : null,
          fallbackOfferId: fallbackOfferId || null,
          fallbackUrl: fallbackUrl.trim() || null,
        },
      });
      pushToast({
        title: `Smart Routing Saved (/go/${activeLink.slug})`,
        detail: `Geo: ${Object.keys(nextGeo).join(", ")} · Fallback configured`,
        tone: "emerald",
      });
    } catch (err) {
      pushToast({
        title: "Routing Validation Rejected",
        detail: err instanceof Error ? err.message : "Invalid URL",
        tone: "crimson",
      });
    }
  }

  return (
    <div className="space-y-4">
    <WatchdogProbeAutoHealBar />
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Revenue Leak Watchdog & Auto-Failover"
          detail={
            report
              ? `Checked ${report.checkedLinks} links · ${report.checkedBounties} bounties · ${report.failoversTriggered} failovers`
              : "Loading watchdog..."
          }
          rightSlot={
            <button
              type="button"
              disabled={runWatchdog.isPending}
              onClick={async () => {
                const res = await runWatchdog.mutateAsync(true);
                pushToast({
                  title: "Revenue Watchdog Audit Complete",
                  detail: `${res.report.alerts.length} alerts · ${res.report.failoversTriggered} failovers triggered`,
                  tone: res.report.alerts.length > 0 ? "amber" : "emerald",
                });
              }}
              className="h-7 px-3 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Run Watchdog Audit</span>
            </button>
          }
        />

        {report?.alerts && report.alerts.length > 0 ? (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {report.alerts.map((a) => (
              <div
                key={a.id}
                className={`p-3 rounded-xs border text-xs space-y-1 ${
                  a.severity === "crimson"
                    ? "border-[#E1392B]/40 bg-[#E1392B]/5"
                    : "border-amber-500/40 bg-amber-500/5"
                }`}
              >
                <div className="font-semibold flex items-center justify-between gap-2">
                  <span>{a.title}</span>
                  <span className="font-mono text-[10px] uppercase">{a.kind}</span>
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">{a.detail}</div>
                {a.autoActionTaken && (
                  <div className="font-mono text-[10px] text-[#10B981]">
                    AUTO-FAILOVER: {a.autoActionTaken}
                  </div>
                )}
                {a.entityType !== "ugc_pack" && (
                  <button
                    type="button"
                    disabled={autoHeal.isPending}
                    onClick={async () => {
                      const res = await autoHeal.mutateAsync({
                        entityId: a.entityId,
                        entityType: a.entityType as "cloaked_link" | "clipping_bounty" | "affiliate_offer",
                      });
                      pushToast({
                        title: "1-Click Auto-Heal Applied",
                        detail: res.summary,
                        tone: "emerald",
                      });
                    }}
                    className="h-6 px-2.5 rounded-xs bg-[#E1392B] text-white text-[10px] font-bold inline-flex items-center gap-1"
                  >
                    <Wand2 className="w-3 h-3" />
                    <span>1-Click Auto-Heal</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-6 rounded-xs border border-[#10B981]/30 bg-[#10B981]/5 text-xs flex items-center gap-2 text-emerald-700 dark:text-[#10B981]">
            <ShieldCheck className="w-4 h-4" />
            <span>Zero broken links, exhausted bounty pools, or expiring UGC rights detected.</span>
          </div>
        )}
      </section>

      <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Dynamic Geo / Device & Failover Editor (/go/:slug)"
          detail="Strict SSRF-validated public HTTPS targets · preserves Thompson Bandits"
        />

        <div className="space-y-2.5 text-xs">
          <select
            value={activeLink?.id || ""}
            onChange={(e) => setSelectedLinkId(e.target.value)}
            className="w-full h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] font-mono"
          >
            {links.map((l) => (
              <option key={l.id} value={l.id}>
                /go/{l.slug} — {l.label} {l.failoverActive ? "[FAILOVER ACTIVE]" : ""}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-3 gap-2">
            <input
              value={geoCode}
              onChange={(e) => setGeoCode(e.target.value)}
              placeholder="Country (DE)"
              maxLength={2}
              className="h-8 px-2 font-mono uppercase rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
            <input
              value={geoUrl}
              onChange={(e) => setGeoUrl(e.target.value)}
              placeholder="https://..."
              className="col-span-2 h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </div>

          <input
            value={mobileUrl}
            onChange={(e) => setMobileUrl(e.target.value)}
            placeholder="Optional mobile device override URL (https://...)"
            className="w-full h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              aria-label="Backup fallback offer"
              value={fallbackOfferId}
              onChange={(e) => setFallbackOfferId(e.target.value)}
              className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            >
              <option value="">No Backup Offer</option>
              {offers.map((o) => (
                <option key={o.id} value={o.id}>
                  Backup: {o.partnerName}
                </option>
              ))}
            </select>
            <input
              value={fallbackUrl}
              onChange={(e) => setFallbackUrl(e.target.value)}
              placeholder="Backup URL (https://...)"
              className="h-8 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </div>

          <button
            type="button"
            disabled={!activeLink || updateLink.isPending}
            onClick={() => void handleSaveRouting()}
            className="h-8 px-3 rounded-xs bg-[#10B981] text-[#080A0F] font-bold inline-flex items-center gap-1.5"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>Save Geo &amp; Failover Routing</span>
          </button>

          {activeLink?.geoRouting && (
            <div className="p-2 rounded-xs bg-[#F8FAFC] dark:bg-[#0E1117] border border-[#DCE2EC] dark:border-[#252C3B] font-mono text-[10px] flex items-center gap-2">
              <Globe className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
              <span className="truncate">
                Active Geo Rules: {JSON.stringify(activeLink.geoRouting)}
              </span>
            </div>
          )}
        </div>
      </section>
    </div>
    </div>
  );
}
