import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  Send,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import type { DistributionPlatformId, PublishQueueItem } from "../../../shared/types";
import {
  useReorderQueueMutation,
  useScheduleClipMutation,
  useTriggerPublishMutation,
} from "../../api/distribution";
import { useApplyDisclosureMutation } from "../../api/studio";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useCopilotStore } from "../../stores/copilotStore";
import { useUiStore } from "../../stores/uiStore";
import { PrePublishReadinessDrawer } from "./PrePublishReadinessDrawer";
import { GoldenHourKitDrawer } from "./GoldenHourKitDrawer";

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

export function PublishQueueSubView({ items }: { items: PublishQueueItem[] }) {
  const { pushToast } = useUiStore();
  const { setOpen: setCopilotOpen } = useCopilotStore();

  const [selectedClipId, setSelectedClipId] = useState(items[0]?.clip.id || "");
  const [targetPlatform, setTargetPlatform] = useState<DistributionPlatformId>("YouTube Shorts");
  const [scheduleTime, setScheduleTime] = useState(() =>
    new Date(Date.now() + 2 * 3600_000).toISOString().slice(0, 16)
  );
  const [pendingGateInfo, setPendingGateInfo] = useState<{
    id: string;
    previewSummary: string;
  } | null>(null);
  const [readinessClipId, setReadinessClipId] = useState<string | null>(null);
  const [goldenHourClipId, setGoldenHourClipId] = useState<string | null>(null);

  const scheduleMut = useScheduleClipMutation();
  const reorderMut = useReorderQueueMutation();
  const publishMut = useTriggerPublishMutation();
  const disclosureMut = useApplyDisclosureMutation();

  const targetId = selectedClipId || items[0]?.clip.id || "";

  async function handleSchedule() {
    if (!targetId) return;
    const res = await scheduleMut.mutateAsync({
      clipId: targetId,
      scheduledFor: new Date(scheduleTime).toISOString(),
      targetPlatform,
    });
    pushToast({
      title: `Scheduled for ${targetPlatform}`,
      detail: `Compliance Pre-Flight ${res.compliance.score}/100`,
      tone: res.compliance.passed ? "emerald" : "amber",
    });
  }

  async function handleMove(index: number, delta: -1 | 1) {
    const swapIdx = index + delta;
    if (swapIdx < 0 || swapIdx >= items.length) return;
    const ordered = items.map((i) => i.clip.id);
    const tmp = ordered[index];
    ordered[index] = ordered[swapIdx];
    ordered[swapIdx] = tmp;
    await reorderMut.mutateAsync(ordered);
  }

  async function handleQuickSlot(clipId: string, hoursAhead: number) {
    const dt = new Date(Date.now() + hoursAhead * 3600_000);
    dt.setUTCMinutes(0, 0, 0);
    const res = await scheduleMut.mutateAsync({
      clipId,
      scheduledFor: dt.toISOString(),
      targetPlatform,
    });
    pushToast({
      title: `Quick-rescheduled (+${hoursAhead}h)`,
      detail: `${res.clip.title} · Pre-Flight ${res.compliance.score}/100`,
      tone: res.compliance.passed ? "emerald" : "amber",
    });
  }

  async function handleLivePublish(clipId: string) {
    const res = await publishMut.mutateAsync({ clipId, targetPlatform, live: true });
    if (res.status === "awaiting_approval" && res.approvalGate) {
      setPendingGateInfo({ id: res.approvalGate.id, previewSummary: res.approvalGate.previewSummary });
      setCopilotOpen(true);
      pushToast({
        title: "ASK Approval Required for Live Publish",
        detail: `Gate ${res.approvalGate.id} opened in Copilot Drawer.`,
        tone: "amber",
      });
      return;
    }
    pushToast({ title: "Clip Published", detail: res.clip.title, tone: "emerald" });
  }

  return (
    <div className="p-5 space-y-5">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Schedule & Compliance Pre-Flight Queue"
          detail="Every scheduled or live publish runs Duration, >60s Content ID, Originality, and ASA/FTC Disclosure checks"
        />

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 text-xs">
          <select
            aria-label="Select clip to schedule"
            value={targetId}
            onChange={(e) => setSelectedClipId(e.target.value)}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          >
            {items.map((item) => (
              <option key={item.clip.id} value={item.clip.id}>
                {item.clip.title} ({item.clip.publishStatus})
              </option>
            ))}
          </select>

          <select
            aria-label="Target distribution platform"
            value={targetPlatform}
            onChange={(e) => setTargetPlatform(e.target.value as DistributionPlatformId)}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          >
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <input
            aria-label="Scheduled publish date and time"
            type="datetime-local"
            value={scheduleTime}
            onChange={(e) => setScheduleTime(e.target.value)}
            className="h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          />

          <button
            type="button"
            disabled={!targetId || scheduleMut.isPending}
            onClick={() => void handleSchedule()}
            className="h-9 px-3.5 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>Schedule w/ Pre-Flight</span>
          </button>
        </div>

        {pendingGateInfo && (
          <div className="p-3 rounded-xs border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-xs text-[#F59E0B] flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>
                <strong>ASK Gate {pendingGateInfo.id}:</strong> {pendingGateInfo.previewSummary}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setCopilotOpen(true)}
              className="px-2.5 py-1 rounded-xs bg-[#F59E0B] text-[#0B0E14] font-semibold"
            >
              Review in Copilot
            </button>
          </div>
        )}
      </section>

      <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[11px] text-slate-500">
                <th className="py-2.5 px-3">Order</th>
                <th className="py-2.5 px-3">Clip</th>
                <th className="py-2.5 px-3">Status / Slot</th>
                <th className="py-2.5 px-3">Compliance Pre-Flight</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E2432]">
              {items.map((item, idx) => (
                <tr key={item.clip.id} className="hover:bg-[#F3F5F8]/60 dark:hover:bg-[#1A202C]/50">
                  <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <span>#{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => void handleMove(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${item.clip.title} up in queue`}
                        className="p-0.5 text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleMove(idx, 1)}
                        disabled={idx === items.length - 1}
                        aria-label={`Move ${item.clip.title} down in queue`}
                        className="p-0.5 text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold">{item.clip.title}</div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {item.clip.sourcePlatform} · {item.clip.durationSec}s · {item.clip.niche || "general"}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">
                    <span
                      className={`px-1.5 py-0.5 rounded-xs ${
                        item.clip.publishStatus === "published"
                          ? "bg-[#10B981]/15 text-[#10B981]"
                          : item.clip.publishStatus === "scheduled"
                            ? "bg-sky-500/15 text-sky-400"
                            : "bg-slate-500/15 text-slate-400"
                      }`}
                    >
                      {item.clip.publishStatus}
                    </span>
                    {item.clip.scheduledFor && (
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {item.clip.scheduledFor.slice(0, 16).replace("T", " ")}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-1.5 font-mono text-[11px]">
                      {item.compliance.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5 text-[#F59E0B]" />
                      )}
                      <span>{item.compliance.score}/100</span>
                      {!item.compliance.disclosurePresent && (
                        <button
                          type="button"
                          onClick={() =>
                            void disclosureMut.mutateAsync({ clipId: item.clip.id, jurisdiction: "UK" })
                          }
                          className="ml-1 px-1.5 py-0.5 rounded-xs bg-[#F59E0B]/15 text-[#F59E0B] text-[10px] hover:bg-[#F59E0B]/25"
                        >
                          + Fix #ad
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                      <button
                        type="button"
                        disabled={scheduleMut.isPending}
                        onClick={() => void handleQuickSlot(item.clip.id, 2)}
                        title="Reschedule +2 hours ahead"
                        className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[10px] font-mono hover:border-[#E1392B]"
                      >
                        +2h
                      </button>
                      <button
                        type="button"
                        disabled={scheduleMut.isPending}
                        onClick={() => void handleQuickSlot(item.clip.id, 6)}
                        title="Reschedule to next 6h peak window"
                        className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[10px] font-mono hover:border-emerald-500"
                      >
                        Peak
                      </button>
                      <button
                        type="button"
                        onClick={() => setReadinessClipId(item.clip.id)}
                        className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[#E1392B]"
                      >
                        <ShieldCheck className="w-3 h-3 text-emerald-700 dark:text-[#10B981]" />
                        <span>Readiness</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setGoldenHourClipId(item.clip.id)}
                        className="h-7 px-2 rounded-xs border border-[#F59E0B]/50 text-[#F59E0B] text-[11px] font-semibold hover:bg-[#F59E0B]/10"
                      >
                        Golden Hour
                      </button>
                      <button
                        type="button"
                        disabled={publishMut.isPending}
                        onClick={() => void handleLivePublish(item.clip.id)}
                        className="h-7 px-2.5 rounded-xs bg-[#E1392B] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>Publish Live (ASK)</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <PrePublishReadinessDrawer
        clipId={readinessClipId}
        targetPlatform={targetPlatform}
        onClose={() => setReadinessClipId(null)}
      />
      <GoldenHourKitDrawer
        clipId={goldenHourClipId}
        onClose={() => setGoldenHourClipId(null)}
      />
    </div>
  );
}
