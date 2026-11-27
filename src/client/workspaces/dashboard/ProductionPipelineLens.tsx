import { ArrowRight, Calendar, Film, Kanban, LayoutGrid, Table2 } from "lucide-react";
import { useMemo, useState } from "react";
import type {
  ContentFormat,
  DashboardPipelineClipItem,
  DashboardSummaryResponse,
  PublishStatus,
} from "../../../shared/types";
import { useQuickUpdateClipStatusMutation } from "../../api/dashboard";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";

type PipelineViewMode = "cards" | "board" | "table" | "calendar";

const STAGES: Array<{ id: PublishStatus; label: string; next: PublishStatus | null }> = [
  { id: "draft", label: "Draft", next: "ready" },
  { id: "ready", label: "Ready", next: "scheduled" },
  { id: "scheduled", label: "Scheduled", next: "published" },
  { id: "published", label: "Published", next: null },
];

function healthColor(score: number | null): string {
  if (score == null) return "bg-slate-400";
  if (score >= 80) return "bg-[#10B981]";
  if (score >= 60) return "bg-[#F59E0B]";
  return "bg-[#E1392B]";
}

export function ProductionPipelineLens({
  data,
  compact,
}: {
  data: DashboardSummaryResponse;
  compact: boolean;
}) {
  const [viewMode, setViewMode] = useState<PipelineViewMode>("cards");
  const [formatFilter, setFormatFilter] = useState<"all" | ContentFormat>("all");
  const { setSelectedEntity } = useUiStore();
  const { setSelectedClipId } = useStudioStore();
  const quickStatus = useQuickUpdateClipStatusMutation();

  const filteredClips = useMemo(() => {
    if (formatFilter === "all") return data.pipeline.clips;
    return data.pipeline.clips.filter((c) => c.contentFormat === formatFilter);
  }, [data.pipeline.clips, formatFilter]);

  const selectClip = (clip: DashboardPipelineClipItem) => {
    setSelectedClipId(clip.id);
    setSelectedEntity({ id: clip.id, type: "clip", label: clip.title });
  };

  const promoteClip = (clip: DashboardPipelineClipItem) => {
    const stageMeta = STAGES.find((s) => s.id === clip.publishStatus);
    if (!stageMeta?.next) return;
    quickStatus.mutate({
      clipId: clip.id,
      publishStatus: stageMeta.next,
    });
  };

  return (
    <div className={`${compact ? "p-3.5 space-y-3.5" : "p-5 space-y-5"} flex-1`}>
      {/* Controls */}
      <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: `All (${data.pipeline.clips.length})` },
            { id: "short_video", label: "Shorts (9:16)" },
            { id: "carousel_4x5", label: "Carousels (4:5)" },
            { id: "long_form", label: `10m+ Long-Form (${data.pipeline.longForm.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFormatFilter(tab.id as typeof formatFilter)}
              className={`h-7 px-2.5 rounded-xs text-[11px] font-semibold border transition-colors ${
                formatFilter === tab.id
                  ? "bg-[#E1392B] border-[#E1392B] text-white"
                  : "border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-slate-600 dark:text-slate-300"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center p-0.5 rounded-xs bg-[#E6EAF0] dark:bg-[#080A0F] border border-[#CDD5E0] dark:border-[#252C3B]">
          {[
            { id: "cards", label: "Cards", Icon: LayoutGrid },
            { id: "board", label: "Kanban Board", Icon: Kanban },
            { id: "table", label: "Table", Icon: Table2 },
            { id: "calendar", label: "Calendar", Icon: Calendar },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setViewMode(id as PipelineViewMode)}
              className={`h-7 px-2.5 text-[11px] font-semibold rounded-[2px] inline-flex items-center gap-1.5 ${
                viewMode === id
                  ? "bg-white dark:bg-[#151922] text-[#0B1120] dark:text-[#F8FAFC] shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* View Mode Bodies */}
      {viewMode === "cards" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredClips.map((clip) => {
            const nextStage = STAGES.find((s) => s.id === clip.publishStatus)?.next;
            return (
              <div
                key={clip.id}
                onClick={() => selectClip(clip)}
                className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] hover:border-[#E1392B] cursor-pointer space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] text-slate-500 uppercase">
                      {clip.sourcePlatform} · {clip.durationSec}s · {clip.niche || "general"}
                    </div>
                    <h4 className="font-display text-sm font-bold text-[#0B1120] dark:text-[#F8FAFC] truncate mt-0.5">
                      {clip.title}
                    </h4>
                  </div>
                  <span className="px-1.5 py-0.5 rounded-[2px] bg-[#F3F5F8] dark:bg-[#0E1117] border border-[#CDD5E0] dark:border-[#252C3B] font-mono text-[10px] uppercase font-semibold shrink-0">
                    {clip.publishStatus}
                  </span>
                </div>

                {/* Clip Health Gauge */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-500">Clip Health</span>
                    <span className="font-semibold tabular-nums">
                      {clip.clipHealthScore != null ? `${clip.clipHealthScore}/100` : "Unscored"}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-[1px] bg-[#E2E8F0] dark:bg-[#080A0F] overflow-hidden">
                    <div
                      className={`h-full ${healthColor(clip.clipHealthScore)}`}
                      style={{ width: `${Math.max(8, clip.clipHealthScore ?? 18)}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 text-[11px] font-mono">
                  <span className="text-slate-500 tabular-nums">
                    {clip.views.toLocaleString()} views · QA {clip.qaStatus}
                  </span>
                  {nextStage && (
                    <button
                      type="button"
                      disabled={quickStatus.isPending}
                      onClick={(e) => {
                        e.stopPropagation();
                        promoteClip(clip);
                      }}
                      className="h-6 px-2 rounded-xs bg-[#10B981]/15 text-[#10B981] font-semibold hover:bg-[#10B981]/25 inline-flex items-center gap-1"
                    >
                      <span>Move → {nextStage}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === "board" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {STAGES.map((stage) => {
            const items = filteredClips.filter((c) => c.publishStatus === stage.id);
            return (
              <div
                key={stage.id}
                className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-3 space-y-2.5"
              >
                <div className="flex items-center justify-between pb-2 border-b border-[#DCE2EC] dark:border-[#252C3B]">
                  <span className="font-display text-xs font-bold uppercase tracking-wide">
                    {stage.label}
                  </span>
                  <span className="font-mono text-[11px] text-[#E1392B] font-bold tabular-nums">
                    {items.length}
                  </span>
                </div>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {items.map((clip) => (
                    <div
                      key={clip.id}
                      onClick={() => selectClip(clip)}
                      className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] hover:border-[#E1392B] cursor-pointer space-y-1.5"
                    >
                      <div className="text-xs font-semibold truncate">{clip.title}</div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                        <span>{clip.sourcePlatform} · {clip.durationSec}s</span>
                        {stage.next && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              promoteClip(clip);
                            }}
                            className="text-[#10B981] hover:underline inline-flex items-center gap-0.5"
                          >
                            <span>{stage.next}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {items.length === 0 && (
                    <div className="text-[11px] text-slate-500 py-4 text-center">
                      No clips in {stage.label}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === "table" && (
        <div className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[10px] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Title</th>
                <th className="px-3 py-2.5">Format</th>
                <th className="px-3 py-2.5">Platform</th>
                <th className="px-3 py-2.5">Health</th>
                <th className="px-3 py-2.5">QA</th>
                <th className="px-3 py-2.5">Stage</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE2EC] dark:divide-[#1C222F]">
              {filteredClips.map((clip) => {
                const nextStage = STAGES.find((s) => s.id === clip.publishStatus)?.next;
                return (
                  <tr
                    key={clip.id}
                    onClick={() => selectClip(clip)}
                    className="hover:bg-[#F8FAFC] dark:hover:bg-[#0E1117] cursor-pointer"
                  >
                    <td className="px-3 py-2 font-semibold max-w-[260px] truncate">{clip.title}</td>
                    <td className="px-3 py-2 font-mono text-[11px]">{clip.contentFormat}</td>
                    <td className="px-3 py-2 font-mono text-[11px]">{clip.sourcePlatform}</td>
                    <td className="px-3 py-2 font-mono text-[11px] tabular-nums">
                      {clip.clipHealthScore != null ? `${clip.clipHealthScore}%` : "—"}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px]">{clip.qaStatus}</td>
                    <td className="px-3 py-2 font-mono text-[11px] uppercase">{clip.publishStatus}</td>
                    <td className="px-3 py-2 text-right">
                      {nextStage ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            promoteClip(clip);
                          }}
                          className="h-6 px-2 rounded-xs bg-[#10B981]/15 text-[#10B981] font-mono text-[10px] font-semibold"
                        >
                          Promote → {nextStage}
                        </button>
                      ) : (
                        <span className="font-mono text-[10px] text-slate-400">Live</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {viewMode === "calendar" && (
        <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-3">
          <StudioSectionHeader
            zone="telemetry"
            title="Scheduled & Recently Updated Slots"
            detail={`${filteredClips.filter((c) => c.scheduledFor).length} explicitly scheduled`}
          />
          <div className="space-y-1.5">
            {filteredClips.map((clip) => (
              <div
                key={clip.id}
                onClick={() => selectClip(clip)}
                className="px-3 py-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-center justify-between gap-2 text-xs cursor-pointer hover:border-[#E1392B]"
              >
                <span className="font-semibold truncate">{clip.title}</span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                  {clip.scheduledFor ? `Scheduled ${clip.scheduledFor.slice(0, 16)}` : `Updated ${clip.updatedAt.slice(0, 10)}`} · {clip.publishStatus}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 10m+ Long-Form Blueprints Strip */}
      <section className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-4 space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="10m+ Long-Form Graduation Queue"
          detail={`${data.pipeline.longForm.length} blueprints`}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {data.pipeline.longForm.map((lf) => (
            <div
              key={lf.id}
              onClick={() => setSelectedEntity({ id: lf.id, type: "long_form", label: lf.longFormTitle })}
              className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] cursor-pointer hover:border-[#E1392B] space-y-1"
            >
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Film className="w-3 h-3 text-[#E1392B]" />
                  {lf.targetDurationMin}m target
                </span>
                <span className="uppercase font-semibold">{lf.status}</span>
              </div>
              <div className="text-xs font-bold truncate">{lf.longFormTitle}</div>
              <div className="font-mono text-[11px] text-[#10B981]">
                Est RPM ${lf.estLongFormRpmUsd.toFixed(2)} · from "{lf.sourceShortTitle}"
              </div>
            </div>
          ))}
          {data.pipeline.longForm.length === 0 && (
            <div className="text-xs text-slate-500 py-4">
              No 10m+ long-form blueprints queued yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
