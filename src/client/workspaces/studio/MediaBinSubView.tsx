import {
  CheckCircle2,
  Film,
  Loader2,
  Plus,
  Scissors,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import type {
  ClipHealthScore,
  ClipRecord,
  ComplianceCheckResult,
} from "../../../shared/types";
import {
  useClipHealthMutation,
  useClipQaMutation,
  useCreateClipMutation,
  useDeleteClipMutation,
} from "../../api/studio";
import { useStudioStore } from "../../stores/studioStore";
import { useUiStore } from "../../stores/uiStore";
import { DataExportButton } from "../../components/chrome/DataExportButton";
import { MediaBinBatchBar } from "./MediaBinBatchBar";

const QA_BADGE_MAP: Record<string, string> = {
  approved: "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40",
  passed: "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/40",
  review: "bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40",
  rejected: "bg-[#E1392B]/15 text-[#E1392B] border-[#E1392B]/40",
  pending: "bg-slate-500/15 text-slate-400 border-slate-500/30",
};

export function MediaBinSubView({
  clips,
  onOpenClip,
}: {
  clips: ClipRecord[];
  onOpenClip: (clip: ClipRecord) => void;
}) {
  const [formatFilter, setFormatFilter] = useState<string>("all");
  const [qaFilter, setQaFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState("YouTube Shorts");
  const [niche, setNiche] = useState("tech-ai");
  const [durationSec, setDurationSec] = useState(38);
  const [transcript, setTranscript] = useState("");
  const [batchSelectedIds, setBatchSelectedIds] = useState<string[]>([]);

  const { selectedClipId } = useStudioStore();
  const { pushToast } = useUiStore();
  const createClip = useCreateClipMutation();
  const deleteClip = useDeleteClipMutation();
  const scoreHealth = useClipHealthMutation();
  const runQa = useClipQaMutation();

  const filtered = useMemo(() => {
    return clips.filter((c) => {
      if (formatFilter !== "all" && c.contentFormat !== formatFilter) return false;
      if (qaFilter !== "all" && c.qaStatus !== qaFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !c.title.toLowerCase().includes(q) &&
          !(c.niche || "").toLowerCase().includes(q) &&
          !c.sourcePlatform.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [clips, formatFilter, qaFilter, search]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const res = await createClip.mutateAsync({
      title: title.trim(),
      sourcePlatform: platform,
      niche,
      durationSec,
      transcript: transcript.trim() || undefined,
    });
    setTitle("");
    setTranscript("");
    setShowNew(false);
    pushToast({ title: "Clip added to Media Bin", detail: res.clip.title, tone: "emerald" });
    onOpenClip(res.clip);
  }

  return (
    <div className="p-5 space-y-4">
      <div className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter clips by title, niche, platform..."
            className="h-8 w-64 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs"
          />
          <select
            aria-label="Filter format"
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs"
          >
            <option value="all">All Formats ({clips.length})</option>
            <option value="short_video">9:16 Shorts</option>
            <option value="carousel_4x5">4:5 Carousels</option>
            <option value="long_form">10m+ Long-Form</option>
          </select>
          <select
            aria-label="Filter QA status"
            value={qaFilter}
            onChange={(e) => setQaFilter(e.target.value)}
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] text-xs"
          >
            <option value="all">All QA States</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending</option>
            <option value="review">Needs Review</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <DataExportButton entity="clips" label="Clips" />
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="h-8 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Studio Clip</span>
          </button>
        </div>
      </div>

      {showNew && (
        <form
          onSubmit={handleCreate}
          className="p-4 rounded-xs border border-[#E1392B]/40 bg-white dark:bg-[#151922] space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Clip title / hook concept..."
              className="md:col-span-2 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
            />
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
            >
              <option value="YouTube Shorts">YouTube Shorts</option>
              <option value="TikTok">TikTok</option>
              <option value="Instagram Reels">Instagram Reels</option>
            </select>
            <div className="flex gap-2">
              <select
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                className="flex-1 h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
              >
                <option value="tech-ai">tech-ai</option>
                <option value="gaming">gaming</option>
                <option value="finance">finance</option>
                <option value="podcasts">podcasts</option>
              </select>
              <input
                type="number"
                min={5}
                max={180}
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value) || 35)}
                className="w-16 h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
              />
            </div>
          </div>
          <textarea
            rows={2}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Optional transcript or voiceover hook notes..."
            className="w-full p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="h-8 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createClip.isPending}
              className="h-8 px-3.5 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5"
            >
              {createClip.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Create &amp; Open in Cut Studio</span>
            </button>
          </div>
        </form>
      )}

      <MediaBinBatchBar
        totalCount={filtered.length}
        selectedIds={batchSelectedIds.filter((id) => filtered.some((c) => c.id === id))}
        onToggleSelectAll={() => {
          const filteredIds = filtered.map((c) => c.id);
          const allPicked =
            filteredIds.length > 0 && filteredIds.every((id) => batchSelectedIds.includes(id));
          setBatchSelectedIds(allPicked ? [] : filteredIds);
        }}
        onClearSelection={() => setBatchSelectedIds([])}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {filtered.map((clip) => {
          const health = clip.clipHealth as unknown as ClipHealthScore | null;
          const comp = clip.complianceFlags as unknown as ComplianceCheckResult | null;
          const overall = Number(health?.overallScore ?? health?.overall ?? 0);
          const isSelected = clip.id === selectedClipId;
          const isBatchChecked = batchSelectedIds.includes(clip.id);
          const qaClass = QA_BADGE_MAP[clip.qaStatus] || QA_BADGE_MAP.pending;

          return (
            <div
              key={clip.id}
              className={`p-4 rounded-xs border bg-white dark:bg-[#151922] space-y-3 transition-colors ${
                isSelected
                  ? "border-[#E1392B]"
                  : "border-[#CDD5E0] dark:border-[#252C3B] hover:border-[#E1392B]/60"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={isBatchChecked}
                    onChange={() =>
                      setBatchSelectedIds((prev) =>
                        isBatchChecked ? prev.filter((id) => id !== clip.id) : [...prev, clip.id]
                      )
                    }
                    aria-label={`Select clip ${clip.title}`}
                    className="mt-1 accent-[#E1392B] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] text-slate-500 uppercase flex items-center gap-1.5 flex-wrap">
                      <Film className="w-3 h-3 text-[#E1392B]" />
                      <span>
                        {clip.sourcePlatform} · {clip.durationSec}s · {clip.contentFormat}
                      </span>
                      {clip.variantLabel && (
                        <span className="px-1 py-0.2 rounded-[2px] bg-sky-500/15 text-sky-500 font-semibold">
                          {clip.variantLabel}
                        </span>
                      )}
                    </div>
                    <h4 className="font-display text-sm font-bold truncate mt-1">{clip.title}</h4>
                    {Array.isArray(clip.tags) && clip.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {clip.tags.slice(0, 4).map((t) => (
                          <span
                            key={t}
                            className="px-1.5 py-0.2 rounded-[2px] bg-[#F3F5F8] dark:bg-[#0E1117] border border-[#CDD5E0] dark:border-[#252C3B] font-mono text-[9px] text-slate-500"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <span className={`px-1.5 py-0.5 rounded-[2px] border font-mono text-[10px] uppercase shrink-0 ${qaClass}`}>
                  {clip.qaStatus}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 p-2 rounded-xs bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[10px] tabular-nums">
                <div>
                  <div className="text-slate-500">HOOK</div>
                  <div className="font-bold">{health?.hookPillar ?? overall ?? "—"}</div>
                </div>
                <div>
                  <div className="text-slate-500">PACING</div>
                  <div className="font-bold">{health?.pacingPillar ?? overall ?? "—"}</div>
                </div>
                <div>
                  <div className="text-slate-500">MONETIZE</div>
                  <div className="font-bold text-[#10B981]">
                    {health?.monetizationPillar ?? overall ?? "—"}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                {comp ? (
                  <span
                    className={`inline-flex items-center gap-1 ${
                      comp.passed ? "text-[#10B981]" : "text-[#F59E0B]"
                    }`}
                  >
                    {comp.passed ? (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    ) : (
                      <ShieldAlert className="w-3.5 h-3.5" />
                    )}
                    Compliance {comp.score}/100
                  </span>
                ) : (
                  <span className="text-slate-500">Compliance: unverified</span>
                )}
                <span className="text-slate-500 tabular-nums">
                  {overall > 0 ? `Health ${overall}/100` : "Unscored"}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E2E8F0] dark:border-[#252C3B]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await scoreHealth.mutateAsync(clip.id);
                      pushToast({
                        title: `Health ${res.clipHealth.overallScore}/100 (${res.clipHealth.grade})`,
                        detail: res.clipHealth.summary,
                        tone: "emerald",
                      });
                    }}
                    className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-medium hover:border-[#E1392B] inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3 text-[#E1392B]" />
                    <span>Health</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await runQa.mutateAsync(clip.id);
                      pushToast({
                        title: `QA ${res.clip.qaStatus.toUpperCase()}`,
                        detail: clip.title,
                        tone: res.clip.qaStatus === "approved" ? "emerald" : "amber",
                      });
                    }}
                    className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] font-medium hover:border-[#10B981] inline-flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3 h-3 text-[#10B981]" />
                    <span>QA</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Delete clip"
                    onClick={() => deleteClip.mutate(clip.id)}
                    className="h-7 w-7 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-slate-400 hover:text-[#E1392B] inline-flex items-center justify-center"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenClip(clip)}
                  className="h-7 px-2.5 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                >
                  <Scissors className="w-3 h-3" />
                  <span>Cut Studio</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
