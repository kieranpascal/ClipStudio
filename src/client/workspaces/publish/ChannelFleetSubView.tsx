import { Download, Globe, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { ChannelFleetAccount, ClipRecord, DistributionPlatformId, SupportedLocale } from "../../../shared/types";
import { useCreateFleetChannelMutation, useDeleteFleetChannelMutation } from "../../api/distribution";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";
import { ChannelSentinelPanel } from "./ChannelSentinelPanel";
import { GeoArbitrageFleetPanel } from "./GeoArbitrageFleetPanel";

const LOCALES: SupportedLocale[] = ["en", "es", "pt", "fr", "de", "ja", "ko", "hi", "ar", "id", "tr", "it"];
const PLATFORMS: DistributionPlatformId[] = [
  "YouTube Shorts",
  "TikTok",
  "Instagram Reels",
  "Instagram Carousels",
  "X/Twitter",
  "LinkedIn",
  "Threads",
  "Facebook Reels",
  "Snapchat Spotlight",
  "Pinterest Idea Pins",
  "Rumble",
  "Bluesky",
];

export function ChannelFleetSubView({
  channels,
  clips = [],
}: {
  channels: ChannelFleetAccount[];
  clips?: ClipRecord[];
}) {
  const { pushToast } = useUiStore();
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [platform, setPlatform] = useState<DistributionPlatformId>("YouTube Shorts");
  const [locale, setLocale] = useState<SupportedLocale>("es");
  const [dailyPostCap, setDailyPostCap] = useState(3);
  const [assumedRpmUsd, setAssumedRpmUsd] = useState(0.95);

  const createMut = useCreateFleetChannelMutation();
  const deleteMut = useDeleteFleetChannelMutation();

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !handle.trim()) return;
    await createMut.mutateAsync({
      name: name.trim(),
      handle: handle.trim(),
      platform,
      locale,
      niche: "tech-ai",
      stage: "warmup",
      dailyPostCap,
      staggerJitterMin: 15,
      assumedRpmUsd,
    });
    setName("");
    setHandle("");
    pushToast({ title: "Channel Added to 12-Locale Fleet", tone: "emerald" });
  }

  function exportEconomicsCsv() {
    const header = "id,name,handle,platform,locale,stage,daily_cap,assumed_rpm_usd,health_score,localized_clips";
    const rows = channels.map((c) =>
      [c.id, `"${c.name}"`, c.handle, `"${c.platform}"`, c.locale, c.stage, c.dailyPostCap, c.assumedRpmUsd, c.healthScore, c.localizedClipCount].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "clipstudio-fleet-economics.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-5 grid grid-cols-1 xl:grid-cols-12 gap-5">
      <section className="xl:col-span-4 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Add 12-Locale Fleet Channel"
          detail="Links localized clip tracks to cadence & RPM"
        />

        <form onSubmit={(e) => void handleAdd(e)} className="space-y-2.5 text-xs">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Channel Name (e.g., ClipStudio France)"
            className="w-full h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          />
          <input
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@handle"
            className="w-full h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value as DistributionPlatformId)}
              className="h-9 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as SupportedLocale)}
              className="h-9 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono uppercase"
            >
              {LOCALES.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="font-mono text-[10px] text-slate-500">Daily Cap</span>
              <input
                type="number"
                min={1}
                max={24}
                value={dailyPostCap}
                onChange={(e) => setDailyPostCap(Number(e.target.value) || 3)}
                className="w-full h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-mono text-[10px] text-slate-500">Assumed RPM ($)</span>
              <input
                type="number"
                step="0.05"
                min={0.05}
                value={assumedRpmUsd}
                onChange={(e) => setAssumedRpmUsd(Number(e.target.value) || 0.85)}
                className="w-full h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={createMut.isPending}
            className="w-full h-9 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Channel to Fleet</span>
          </button>
        </form>
      </section>

      <section className="xl:col-span-8 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title={`12-Locale Channel Fleet (${channels.length})`}
          detail="Live localized clip counts, health & unit economics"
          rightSlot={
            <button
              type="button"
              onClick={exportEconomicsCsv}
              className="h-8 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#10B981]"
            >
              <Download className="w-3.5 h-3.5 text-[#10B981]" />
              <span>Export Fleet CSV</span>
            </button>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {channels.map((ch) => (
            <div
              key={ch.id}
              className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] space-y-1.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#10B981]" />
                    <span>{ch.name}</span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-500">
                    {ch.handle} · {ch.platform} · locale={ch.locale.toUpperCase()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteMut.mutateAsync(ch.id)}
                  className="p-1 text-slate-400 hover:text-[#E1392B]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px] tabular-nums">
                <div>
                  <span className="text-slate-500">Cadence:</span> {ch.dailyPostCap}/day
                </div>
                <div>
                  <span className="text-slate-500">RPM:</span> ${ch.assumedRpmUsd.toFixed(2)}
                </div>
                <div className="text-[#10B981]">
                  Health: {ch.healthScore}/100 ({ch.localizedClipCount} clips)
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <GeoArbitrageFleetPanel clips={clips} channels={channels} />

      <ChannelSentinelPanel channels={channels} />
    </div>
  );
}
