import { Eraser, Film, Loader2, Plus, Scissors, Sparkles } from "lucide-react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ClipRecord, VodMoment, VodSessionRecord } from "../../../shared/types";
import {
  useBuildVodMontageMutation,
  useCreateVodSessionMutation,
  usePromoteVodMomentMutation,
  useScrubVodFillersMutation,
  useVodSearchMutation,
  useVodSessionsQuery,
} from "../../api/vodLongform";
import { useUiStore } from "../../stores/uiStore";

export function VodSlicerSubView({
  clips,
  onOpenClip,
}: {
  clips: ClipRecord[];
  onOpenClip: (clip: ClipRecord) => void;
}) {
  const [selectedVodId, setSelectedVodId] = useState("");
  const [showIngest, setShowIngest] = useState(false);
  const [title, setTitle] = useState("");
  const [sourceUrl, setSourceUrl] = useState("https://www.twitch.tv/videos/2199011220");
  const [transcript, setTranscript] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [padContextArc, setPadContextArc] = useState(true);
  const [searchResults, setSearchResults] = useState<VodMoment[]>([]);
  const [montageIds, setMontageIds] = useState<string[]>(() =>
    clips.slice(0, 2).map((c) => c.id)
  );

  const { pushToast } = useUiStore();
  const sessionsQuery = useVodSessionsQuery();
  const createVod = useCreateVodSessionMutation();
  const searchVod = useVodSearchMutation();
  const scrubFillers = useScrubVodFillersMutation();
  const promoteMoment = usePromoteVodMomentMutation();
  const buildMontage = useBuildVodMontageMutation();

  const sessions: VodSessionRecord[] = sessionsQuery.data?.sessions || [];
  const activeVod =
    sessions.find((s) => s.id === selectedVodId) || sessions[0] || null;
  const energySeries = (
    Array.isArray(activeVod?.energySeries) ? activeVod.energySeries : []
  ) as Array<{ label: string; energy: number }>;
  const moments =
    searchResults.length > 0
      ? searchResults
      : ((Array.isArray(activeVod?.moments) ? activeVod.moments : []) as VodMoment[]);

  async function handleIngest(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !transcript.trim()) return;
    const res = await createVod.mutateAsync({
      title: title.trim(),
      sourceUrl: sourceUrl.trim() || undefined,
      transcript: transcript.trim(),
    });
    setSelectedVodId(res.session.id);
    setTitle("");
    setTranscript("");
    setShowIngest(false);
    pushToast({ title: "VOD session analyzed", detail: res.session.title, tone: "emerald" });
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!activeVod || !searchQuery.trim()) return;
    const res = await searchVod.mutateAsync({
      vodId: activeVod.id,
      query: searchQuery.trim(),
      padContextArc,
    });
    setSearchResults(res.moments);
  }

  async function handlePromote(m: VodMoment) {
    if (!activeVod) return;
    const res = await promoteMoment.mutateAsync({
      vodId: activeVod.id,
      title: m.title,
      startSec: m.startSec,
      endSec: m.endSec,
      hookBanner: m.hookBanner,
      transcriptExcerpt: m.transcriptExcerpt,
    });
    pushToast({
      title: "Moment sent to Cut Studio",
      detail: res.clip.title,
      tone: "emerald",
    });
    onOpenClip(res.clip);
  }

  return (
    <div className="p-5 space-y-5 text-xs">
      <div className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select VOD session"
            value={activeVod?.id || ""}
            onChange={(e) => {
              setSelectedVodId(e.target.value);
              setSearchResults([]);
            }}
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-semibold max-w-xs"
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} ({Math.round(s.durationSec / 60)}m)
              </option>
            ))}
          </select>
          {activeVod && (
            <button
              type="button"
              disabled={scrubFillers.isPending}
              onClick={async () => {
                const res = await scrubFillers.mutateAsync(activeVod.id);
                pushToast({
                  title: `Scrubbed ${res.removedCount} filler word(s)`,
                  tone: "emerald",
                });
              }}
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] hover:border-[#E1392B] inline-flex items-center gap-1"
            >
              <Eraser className="w-3.5 h-3.5 text-[#E1392B]" />
              <span>Scrub Fillers</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowIngest((v) => !v)}
          className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Ingest VOD</span>
        </button>
      </div>

      {showIngest && (
        <form
          onSubmit={handleIngest}
          className="p-4 rounded-xs border border-[#E1392B]/40 bg-white dark:bg-[#151922] space-y-3"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VOD stream or podcast title..."
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
            />
            <input
              type="text"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="Twitch / YouTube URL..."
              className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
            />
          </div>
          <textarea
            rows={3}
            required
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Paste VOD transcript or highlight timestamps..."
            className="w-full p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={createVod.isPending}
              className="h-8 px-4 rounded-xs bg-[#E1392B] text-white font-semibold"
            >
              {createVod.isPending ? "Analyzing..." : "Analyze VOD Highlights"}
            </button>
          </div>
        </form>
      )}

      {activeVod && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7 space-y-4">
            <form
              onSubmit={handleSearch}
              className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-[#E1392B] font-semibold">
                  CLIPANYTHING SEMANTIC MOMENT SEARCH
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-mono">
                  <input
                    type="checkbox"
                    checked={padContextArc}
                    onChange={(e) => setPadContextArc(e.target.checked)}
                    className="accent-[#E1392B]"
                  />
                  <span>+2s Context Arc Guard</span>
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder='Search moments (e.g. "bounty clutch", "pricing breakdown")...'
                  className="flex-1 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
                />
                <button
                  type="submit"
                  disabled={searchVod.isPending}
                  className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1.5"
                >
                  {searchVod.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>Find Moments</span>
                </button>
              </div>
            </form>

            {energySeries.length > 0 && (
              <div className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2">
                <div className="font-mono text-[10px] text-slate-500">VOD ENERGY RADAR</div>
                <div className="h-28 w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <AreaChart data={energySeries}>
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#94A3B8" }} />
                      <YAxis domain={[0, 100]} hide />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="energy"
                        stroke="#E1392B"
                        fill="#E1392B"
                        fillOpacity={0.2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              {moments.map((m) => (
                <div
                  key={m.id}
                  className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1 max-w-xl">
                    <div className="font-mono text-[10px] text-[#E1392B] font-semibold">
                      {m.startSec}s → {m.endSec}s · Energy {m.peakEnergy}/100 · {m.hookBanner}
                    </div>
                    <div className="font-display text-sm font-bold">{m.title}</div>
                    <p className="text-[11px] text-slate-500 line-clamp-2">
                      {m.transcriptExcerpt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePromote(m)}
                    className="h-8 px-3 rounded-xs bg-[#10B981] text-white font-semibold inline-flex items-center gap-1.5"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Send Moment to Cut Studio</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="xl:col-span-5 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-mono text-[10px] text-[#10B981] font-semibold inline-flex items-center gap-1">
                <Film className="w-3.5 h-3.5" />
                <span>HIGHLIGHT MONTAGE BUILDER</span>
              </div>
              <button
                type="button"
                disabled={montageIds.length < 2 || buildMontage.isPending}
                onClick={async () => {
                  const res = await buildMontage.mutateAsync({
                    clipIds: montageIds,
                    queueRender: true,
                  });
                  pushToast({
                    title: `Montage Queued (${res.montage.clipIds.length} clips)`,
                    detail: `Job ${res.montage.renderJobId || res.montage.id}`,
                    tone: "emerald",
                  });
                }}
                className="h-7 px-2.5 rounded-xs bg-[#E1392B] disabled:opacity-40 text-white font-semibold"
              >
                Queue Montage Render
              </button>
            </div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {clips.map((c) => {
                const checked = montageIds.includes(c.id);
                return (
                  <label
                    key={c.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] cursor-pointer"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setMontageIds((prev) =>
                            checked ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                          )
                        }
                        className="accent-[#E1392B]"
                      />
                      <span className="truncate font-semibold">{c.title}</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">{c.durationSec}s</span>
                  </label>
                );
              })}
            </div>
            {buildMontage.data && (
              <pre className="p-2.5 rounded-xs bg-[#0E1117] text-[10px] font-mono text-slate-300 overflow-x-auto">
                {buildMontage.data.montage.ffmpegCommandPreview}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
