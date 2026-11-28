import { Activity, ShieldAlert } from "lucide-react";
import { useState } from "react";
import type { ChannelFleetAccount } from "../../../shared/types";
import {
  useChannelSentinelQuery,
  useRunChannelSentinelMutation,
} from "../../api/apexQuantFleet";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function ChannelSentinelPanel({ channels }: { channels: ChannelFleetAccount[] }) {
  const { pushToast } = useUiStore();
  const sentinelQuery = useChannelSentinelQuery();
  const checkMut = useRunChannelSentinelMutation();

  const [simChannelId, setSimChannelId] = useState("");
  const [simViews, setSimViews] = useState<string>("");

  const report = sentinelQuery.data;
  const snapshots = report?.snapshots || [];

  async function handleRunCheck() {
    const payload =
      simViews.trim() !== ""
        ? {
            channelId: simChannelId || channels[0]?.id,
            simulatedLatestViews: Number(simViews) || 0,
          }
        : undefined;
    const res = await checkMut.mutateAsync(payload);
    pushToast({
      title: "Account Health Sentinel Complete",
      detail: `${res.summary.throttledCount} throttled · ${res.summary.watchCount} watch · ${res.summary.healthyCount} healthy`,
      tone: res.summary.throttledCount > 0 ? "crimson" : "emerald",
    });
  }

  return (
    <section className="xl:col-span-12 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
      <StudioSectionHeader
        zone="telemetry"
        title="Account Health & Shadowban Sentinel"
        detail="Compares latest clip reach vs rolling channel baseline; flags >=55% drops as throttled_sentinel with 0.5x auto-throttle"
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {channels.length > 0 && (
              <select
                aria-label="Sentinel target channel"
                value={simChannelId || channels[0]?.id || ""}
                onChange={(e) => setSimChannelId(e.target.value)}
                className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs"
              >
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            <input
              type="number"
              min={0}
              value={simViews}
              onChange={(e) => setSimViews(e.target.value)}
              placeholder="Latest views (opt)"
              className="w-32 h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-xs"
            />
            <button
              type="button"
              disabled={checkMut.isPending}
              onClick={() => void handleRunCheck()}
              className="h-8 px-3 rounded-xs bg-[#E1392B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Run Sentinel Check</span>
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {snapshots.map((snap) => (
          <div
            key={snap.id}
            className={`p-3 rounded-xs border space-y-1.5 text-xs ${
              snap.status === "throttled_sentinel"
                ? "border-[#E1392B]/60 bg-[#E1392B]/5"
                : snap.status === "watch"
                  ? "border-[#F59E0B]/50 bg-[#F59E0B]/5"
                  : "border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold truncate">{snap.channelName || snap.channelId}</span>
              <span
                className={`font-mono text-[10px] font-bold uppercase inline-flex items-center gap-1 ${
                  snap.status === "throttled_sentinel"
                    ? "text-[#E1392B]"
                    : snap.status === "watch"
                      ? "text-[#F59E0B]"
                      : "text-[#10B981]"
                }`}
              >
                {snap.status === "throttled_sentinel" && <ShieldAlert className="w-3 h-3" />}
                {snap.status}
              </span>
            </div>
            <div className="font-mono text-[10px] text-slate-500 flex justify-between tabular-nums">
              <span>
                Avg {snap.rollingAvgViews.toLocaleString()} → Latest{" "}
                {snap.latestClipViews.toLocaleString()}
              </span>
              <span>
                -{snap.floorDropPct}% · {snap.autoThrottleFactor}x cadence
              </span>
            </div>
            <div className="text-[11px] text-slate-400">{snap.recommendedAction}</div>
          </div>
        ))}
        {snapshots.length === 0 && (
          <div className="md:col-span-3 text-xs font-mono text-slate-500">
            Click &ldquo;Run Sentinel Check&rdquo; to evaluate fleet rolling baselines against recent clip reach.
          </div>
        )}
      </div>
    </section>
  );
}
