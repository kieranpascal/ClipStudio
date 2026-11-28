import { CalendarClock, Flame, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import type { DataMode, HeatmapCell } from "../../../shared/types";
import {
  useConversionHeatmapQuery,
  usePromoteHeatmapSlotMutation,
} from "../../api/experiments";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const HOURS = Array.from({ length: 24 }, (_, h) => h);

function cellBg(score: number): string {
  if (score <= 0) return "#12161F";
  if (score < 25) return "#1E293B";
  if (score < 50) return "#1D4ED8";
  if (score < 75) return "#D97706";
  return "#E1392B";
}

export function ConversionHeatmapSubView({
  mode,
  days,
}: {
  mode: DataMode;
  days: number;
}) {
  const { pushToast } = useUiStore();
  const [platform, setPlatform] = useState("all");
  const [metric, setMetric] = useState<"conversions" | "revenueUsd" | "engagement">("conversions");
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);

  const { data, isLoading } = useConversionHeatmapQuery(mode, days, platform);
  const promoteSlotMut = usePromoteHeatmapSlotMutation();

  if (isLoading) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-xs font-mono text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#E1392B]" />
        <span>Aggregating 7x24 conversion telemetry...</span>
      </div>
    );
  }

  const cells = data?.cells || [];
  const topSlots = data?.topSlots || [];
  const cellMap = new Map(cells.map((c) => [`${c.dayOfWeek}_${c.hour}`, c]));
  const maxVal = Math.max(
    1,
    ...cells.map((c) =>
      metric === "revenueUsd"
        ? c.revenueUsd
        : metric === "engagement"
          ? c.clicks + c.optins
          : c.conversions
    )
  );
  const activeCell = selectedCell || (topSlots[0] ? cellMap.get(`${topSlots[0].dayOfWeek}_${topSlots[0].hour}`) : null);

  const handlePromoteSlot = async (slot: {
    dayOfWeek: number;
    hour: number;
    conversions: number;
    revenueUsd: number;
  }) => {
    try {
      const res = await promoteSlotMut.mutateAsync({
        dayOfWeek: slot.dayOfWeek,
        hour: slot.hour,
        platform: platform === "all" ? undefined : platform,
        conversions: slot.conversions,
        revenueUsd: slot.revenueUsd,
      });
      pushToast({
        title: "Peak slot saved to SelfMem",
        detail: `Playbook rule ${res.rule.id} (${res.rule.domain}) created`,
        tone: "emerald",
      });
    } catch (err) {
      pushToast({
        title: "Failed to promote slot",
        detail: err instanceof Error ? err.message : "Error",
        tone: "crimson",
      });
    }
  };

  return (
    <div className="p-5 space-y-4">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="telemetry"
          title="24x7 Conversion & Engagement Heatmap (UTC)"
          detail={`${data?.totals.clicks ?? 0} clicks · ${data?.totals.optins ?? 0} opt-ins · ${data?.totals.conversions ?? 0} conversions · $${(data?.totals.revenueUsd ?? 0).toFixed(2)}`}
          rightSlot={
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
              >
                <option value="all">All Platforms</option>
                <option value="YouTube Shorts">YouTube Shorts</option>
                <option value="TikTok">TikTok</option>
                <option value="Instagram Reels">Instagram Reels</option>
                <option value="landing_page">Landing Page</option>
                <option value="web">Web / Direct</option>
              </select>
              <div className="inline-flex p-0.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]">
                {(
                  [
                    { id: "conversions", label: "Conversions" },
                    { id: "revenueUsd", label: "Revenue ($)" },
                    { id: "engagement", label: "Clicks + Opt-Ins" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMetric(opt.id)}
                    className={`px-2.5 py-1 rounded-xs font-mono text-[11px] ${
                      metric === opt.id ? "bg-[#E1392B] text-white" : "text-slate-500"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          }
        />

        {/* Top 3 Peak Conversion Slots + 1-Click Promote to SelfMem */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {topSlots.map((slot, idx) => (
            <div
              key={`${slot.dayOfWeek}_${slot.hour}`}
              className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2"
            >
              <div>
                <div className="font-mono text-[10px] text-[#E1392B] font-semibold flex items-center gap-1">
                  <Flame className="w-3 h-3" />
                  <span>PEAK SLOT #{idx + 1}</span>
                </div>
                <div className="font-mono text-sm font-bold">
                  {slot.dayLabel} {slot.hourLabel} UTC
                </div>
                <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                  {slot.conversions} conv · {slot.clicks} clicks · ${slot.revenueUsd.toFixed(2)}
                </div>
              </div>
              <button
                type="button"
                disabled={promoteSlotMut.isPending}
                onClick={() => void handlePromoteSlot(slot)}
                className="h-8 px-2.5 rounded-xs bg-[#10B981] text-[#0B0E14] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <Sparkles className="w-3 h-3" />
                <span>Promote Slot</span>
              </button>
            </div>
          ))}
        </div>

        {/* 7x24 Telemetry Grid */}
        <div className="overflow-x-auto rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#0B0E14] p-3">
          <div className="min-w-[740px] space-y-1">
            <div className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 text-[9px] font-mono text-slate-400 pb-1">
              <div />
              {HOURS.map((h) => (
                <div key={h} className="text-center">
                  {h % 2 === 0 ? `${String(h).padStart(2, "0")}` : ""}
                </div>
              ))}
            </div>
            {DAY_LABELS.map((dayName, dIdx) => (
              <div key={dayName} className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 items-center">
                <div className="font-mono text-[10px] text-slate-400">{dayName}</div>
                {HOURS.map((h) => {
                  const cell = cellMap.get(`${dIdx}_${h}`);
                  const rawVal = cell
                    ? metric === "revenueUsd"
                      ? cell.revenueUsd
                      : metric === "engagement"
                        ? cell.clicks + cell.optins
                        : cell.conversions
                    : 0;
                  const score = cell
                    ? mode === "forecast" && rawVal === 0
                      ? cell.intensityScore
                      : Math.round((rawVal / maxVal) * 100)
                    : 0;
                  const isSel = activeCell?.dayOfWeek === dIdx && activeCell?.hour === h;
                  return (
                    <button
                      key={h}
                      type="button"
                      onMouseEnter={() => cell && setSelectedCell(cell)}
                      onClick={() => cell && setSelectedCell(cell)}
                      title={`${dayName} ${String(h).padStart(2, "0")}:00 UTC · ${cell?.conversions ?? 0} conv · $${(cell?.revenueUsd ?? 0).toFixed(2)}`}
                      className={`h-6 rounded-[2px] transition-transform ${
                        isSel ? "ring-1 ring-white scale-105" : ""
                      }`}
                      style={{ backgroundColor: cellBg(score) }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {activeCell && (
          <div className="px-3 py-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1 font-bold">
                <CalendarClock className="w-3.5 h-3.5 text-[#E1392B]" />
                {activeCell.dayLabel} {activeCell.hourLabel} UTC
              </span>
              <span>{activeCell.clicks} clicks</span>
              <span>{activeCell.optins} opt-ins</span>
              <span className="text-[#10B981] font-semibold">{activeCell.conversions} conversions</span>
              <span className="text-[#10B981]">${activeCell.revenueUsd.toFixed(2)}</span>
            </div>
            <button
              type="button"
              disabled={promoteSlotMut.isPending}
              onClick={() => void handlePromoteSlot(activeCell)}
              className="text-[11px] text-[#E1392B] hover:underline font-semibold"
            >
              Save {activeCell.dayLabel} {activeCell.hourLabel} to SelfMem →
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
