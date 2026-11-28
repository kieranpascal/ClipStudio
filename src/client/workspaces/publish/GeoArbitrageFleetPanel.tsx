import { Globe2, Rocket, ShieldAlert } from "lucide-react";
import { useState } from "react";
import type {
  ChannelFleetAccount,
  ClipRecord,
  GeoFleetLocale,
} from "../../../shared/types";
import {
  useDeployGeoFleetMutation,
  useGeoFleetDeploymentsQuery,
} from "../../api/fleetMarginOps";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useCopilotStore } from "../../stores/copilotStore";
import { useUiStore } from "../../stores/uiStore";

const GEO_LOCALES: Array<{ code: GeoFleetLocale; label: string; cpm: string }> = [
  { code: "DE", label: "DE · DACH", cpm: "$11.40 CPM" },
  { code: "FR", label: "FR · France", cpm: "$9.60 CPM" },
  { code: "ES", label: "ES · LatAm/ES", cpm: "$7.40 CPM" },
  { code: "JP", label: "JP · Japan", cpm: "$10.80 CPM" },
  { code: "BR", label: "BR · Brasil", cpm: "$5.20 CPM" },
  { code: "EN_GB", label: "EN_GB · UK", cpm: "$12.20 CPM" },
  { code: "EN_US", label: "EN_US · USA", cpm: "$14.50 CPM" },
];

export function GeoArbitrageFleetPanel({
  clips,
  channels,
}: {
  clips: ClipRecord[];
  channels: ChannelFleetAccount[];
}) {
  const { pushToast } = useUiStore();
  const { setOpen: setCopilotOpen } = useCopilotStore();
  const listQuery = useGeoFleetDeploymentsQuery();
  const deployMut = useDeployGeoFleetMutation();

  const [sourceClipId, setSourceClipId] = useState(clips[0]?.id || "");
  const [targetLocale, setTargetLocale] = useState<GeoFleetLocale>("DE");
  const [fleetChannelId, setFleetChannelId] = useState("");

  const activeClipId = sourceClipId || clips[0]?.id || "";
  const deployments = listQuery.data?.deployments || [];
  const summary = listQuery.data?.summary;

  async function handleDeploy(livePublish: boolean) {
    if (!activeClipId) return;
    const res = await deployMut.mutateAsync({
      sourceClipId: activeClipId,
      targetLocale,
      ...(fleetChannelId ? { fleetChannelId } : {}),
      livePublish,
    });
    if (res.status === "awaiting_approval" && res.approvalGate) {
      setCopilotOpen(true);
      pushToast({
        title: `ASK Gate Opened (${targetLocale} Geo-Fleet)`,
        detail: `Gate ${res.approvalGate.id} awaits approval before live publish.`,
        tone: "amber",
      });
      return;
    }
    pushToast({
      title: `Geo-Arbitrage Clone Staged (${targetLocale})`,
      detail: `${res.deployment.localizedClipTitle || res.localizedClipId} -> ${res.deployment.fleetChannelName || res.deployment.fleetChannelId}`,
      tone: "emerald",
    });
  }

  return (
    <section className="xl:col-span-12 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
      <StudioSectionHeader
        zone="action"
        title="Cross-Language Geo-Arbitrage Fleet Deployer"
        detail="Clones winning clips into DE/FR/ES/JP/BR/EN_GB/EN_US, binds regional fleet channel + /go geo-slug, and queues a Wave Cascade"
        rightSlot={
          <div className="flex items-center gap-2 font-mono text-[10px]">
            <span className="px-2 py-0.5 rounded-[2px] bg-[#10B981]/15 text-[#10B981]">
              {summary?.totalCount ?? 0} DEPLOYED
            </span>
            <span className="px-2 py-0.5 rounded-[2px] bg-[#F59E0B]/15 text-[#F59E0B]">
              AVG ${(summary?.avgEstLocalCpmUsd ?? 0).toFixed(2)} CPM
            </span>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select
          aria-label="Geo-fleet source clip"
          value={activeClipId}
          onChange={(e) => setSourceClipId(e.target.value)}
          className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] max-w-[260px]"
        >
          {clips.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>

        <select
          aria-label="Geo-fleet target locale"
          value={targetLocale}
          onChange={(e) => setTargetLocale(e.target.value as GeoFleetLocale)}
          className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
        >
          {GEO_LOCALES.map((loc) => (
            <option key={loc.code} value={loc.code}>
              {loc.label} ({loc.cpm})
            </option>
          ))}
        </select>

        <select
          aria-label="Geo-fleet target channel"
          value={fleetChannelId}
          onChange={(e) => setFleetChannelId(e.target.value)}
          className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] max-w-[220px]"
        >
          <option value="">Auto-Match / Provision Channel</option>
          {channels.map((ch) => (
            <option key={ch.id} value={ch.id}>
              {ch.name} ({ch.locale.toUpperCase()})
            </option>
          ))}
        </select>

        <button
          type="button"
          disabled={!activeClipId || deployMut.isPending}
          onClick={() => void handleDeploy(false)}
          className="h-8 px-3 rounded-xs border border-[#10B981]/60 text-[#10B981] font-semibold inline-flex items-center gap-1.5"
        >
          <Rocket className="w-3.5 h-3.5" />
          <span>Stage Geo-Fleet Clone</span>
        </button>

        <button
          type="button"
          disabled={!activeClipId || deployMut.isPending}
          onClick={() => void handleDeploy(true)}
          className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Deploy Live Geo-Fleet (ASK)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 text-xs">
        {deployments.map((dep) => (
          <div
            key={dep.id}
            className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-bold text-[11px] inline-flex items-center gap-1 text-[#38BDF8]">
                <Globe2 className="w-3.5 h-3.5" />
                {dep.targetLocale} · ${dep.estLocalCpmUsd.toFixed(2)} CPM
              </span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded-[2px] uppercase font-bold ${
                  dep.status === "awaiting_approval"
                    ? "bg-[#F59E0B]/15 text-[#F59E0B]"
                    : dep.status === "published"
                      ? "bg-[#10B981]/15 text-[#10B981]"
                      : "bg-[#38BDF8]/15 text-[#38BDF8]"
                }`}
              >
                {dep.status}
              </span>
            </div>
            <div className="font-semibold truncate">
              {dep.localizedClipTitle || dep.localizedClipId}
            </div>
            <div className="font-mono text-[10px] text-slate-500 flex flex-wrap justify-between gap-1">
              <span>Channel: {dep.fleetChannelName || dep.fleetChannelId}</span>
              <span>/go/{dep.localizedGoSlug || "none"}</span>
            </div>
            <div className="font-mono text-[10px] text-slate-400">
              Cascade: {dep.waveCascadeId || "none"} ({dep.cascadeStatus || "draft"})
            </div>
          </div>
        ))}
        {deployments.length === 0 && (
          <div className="md:col-span-2 xl:col-span-3 text-[11px] font-mono text-slate-500">
            No cross-language geo-fleet deployments yet. Stage a DE/FR/ES/JP/BR/EN_GB clone above.
          </div>
        )}
      </div>
    </section>
  );
}
