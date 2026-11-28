import {
  ArrowRight,
  Kanban,
  LayoutGrid,
  Loader2,
  Pin,
  Radar,
  ScatterChart as ScatterIcon,
  Search,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import type {
  CommanderStage,
  CounterClipResult,
  ResearchSignalRecord,
} from "../../../shared/types";
import {
  useDeepScanMutation,
  usePatchSignalMutation,
  useResearchSignals,
} from "../../api/research";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";
import { SignalInspectorPanel } from "./SignalInspectorPanel";

interface CommanderDeckSubViewProps {
  onClipCreated: (result: CounterClipResult) => void;
}

type DeckViewMode = "cards" | "board" | "matrix";

const BOARD_COLUMNS: Array<{ stage: CommanderStage; label: string; next: CommanderStage | null }> = [
  { stage: "inbox", label: "Inbox", next: "shortlisted" },
  { stage: "shortlisted", label: "Shortlisted", next: "in_production" },
  { stage: "in_production", label: "In Production", next: "archived" },
  { stage: "archived", label: "Archived", next: null },
];

export function CommanderDeckSubView({ onClipCreated }: CommanderDeckSubViewProps) {
  const pushToast = useUiStore((s) => s.pushToast);
  const setSelectedEntity = useUiStore((s) => s.setSelectedEntity);

  const [viewMode, setViewMode] = useState<DeckViewMode>("cards");
  const [scanQuery, setScanQuery] = useState("Local AI editing tools & retention hooks");
  const [scanNiche, setScanNiche] = useState("tech-ai");
  const [scanPlatform, setScanPlatform] = useState("YouTube Shorts");

  const [filters, setFilters] = useState({
    type: "all",
    niche: "all",
    platform: "all",
    status: "all",
    q: "",
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const signalsQuery = useResearchSignals(true, filters);
  const deepScanMutation = useDeepScanMutation();
  const patchMutation = usePatchSignalMutation();

  const signals = signalsQuery.data?.signals || [];
  const selectedSignal =
    signals.find((s) => s.id === selectedId) || signals[0] || null;

  useEffect(() => {
    if (selectedSignal) {
      setSelectedEntity({
        id: selectedSignal.id,
        type: "signal",
        label: selectedSignal.title,
      });
    }
  }, [selectedSignal?.id, selectedSignal?.title, setSelectedEntity]);

  const handleDeepScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanQuery.trim() || deepScanMutation.isPending) return;
    deepScanMutation.mutate(
      {
        query: scanQuery.trim(),
        niche: scanNiche,
        platform: scanPlatform,
        autoPinTop: true,
        maxResults: 4,
      },
      {
        onSuccess: (res) => {
          if (res.signals[0]) setSelectedId(res.signals[0].id);
          pushToast({
            title: `Deep Scan persisted ${res.signals.length} signals`,
            detail: res.executiveBrief,
            tone: "emerald",
          });
        },
      }
    );
  };

  const matrixData = signals.map((s) => ({
    id: s.id,
    title: s.title,
    velocity: s.velocityScore,
    estRpm: s.estRpmUsd,
    gap: s.gapScore,
  }));

  return (
    <div className="p-5 space-y-5">
      {/* Deep Scan Bar */}
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="action"
          title="Deep Research & Outlier Radar"
          detail="Hybrid AI Router + SelfMem Prompt Compiler -> SQLite research_signals"
        />
        <form onSubmit={handleDeepScan} className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
          <div className="md:col-span-6 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={scanQuery}
              onChange={(e) => setScanQuery(e.target.value)}
              placeholder="Enter niche, pain point, or keyword to scan..."
              className="w-full h-9 pl-8 pr-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
          </div>
          <select
            value={scanNiche}
            onChange={(e) => setScanNiche(e.target.value)}
            className="md:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="tech-ai">AI & Tech</option>
            <option value="finance">Finance</option>
            <option value="gaming">Gaming</option>
            <option value="podcasts">Podcasts</option>
            <option value="faceless-doc">Faceless Doc</option>
            <option value="sports-irl">Sports & IRL</option>
          </select>
          <select
            value={scanPlatform}
            onChange={(e) => setScanPlatform(e.target.value)}
            className="md:col-span-2 h-9 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
          >
            <option value="YouTube Shorts">YouTube Shorts</option>
            <option value="TikTok">TikTok</option>
            <option value="Instagram Reels">Instagram Reels</option>
          </select>
          <button
            type="submit"
            disabled={deepScanMutation.isPending || !scanQuery.trim()}
            className="md:col-span-2 h-9 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] disabled:opacity-50 text-white font-semibold inline-flex items-center justify-center gap-1.5"
          >
            {deepScanMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Radar className="w-3.5 h-3.5" />
            )}
            <span>{deepScanMutation.isPending ? "Scanning..." : "Run Deep Scan"}</span>
          </button>
        </form>
      </section>

      {/* Filter & View Switcher Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            placeholder="Filter signals..."
            className="h-8 w-44 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
          />
          <select
            value={filters.type}
            onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value }))}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
          >
            <option value="all">All Types</option>
            <option value="deep_finding">Deep Finding</option>
            <option value="library_gap">Library Gap</option>
            <option value="competitor_gap">Competitor Gap</option>
            <option value="format_dna">Format DNA</option>
            <option value="trend_pulse">TrendPulse</option>
            <option value="outlier_brief">Outlier Brief</option>
          </select>
          <select
            value={filters.niche}
            onChange={(e) => setFilters((f) => ({ ...f, niche: e.target.value }))}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
          >
            <option value="all">All Niches</option>
            <option value="tech-ai">tech-ai</option>
            <option value="finance">finance</option>
            <option value="gaming">gaming</option>
            <option value="podcasts">podcasts</option>
          </select>
          <select
            value={filters.platform}
            onChange={(e) => setFilters((f) => ({ ...f, platform: e.target.value }))}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
          >
            <option value="all">All Platforms</option>
            <option value="YouTube Shorts">YouTube Shorts</option>
            <option value="TikTok">TikTok</option>
            <option value="Instagram Reels">Instagram Reels</option>
          </select>
          <select
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
          >
            <option value="all">All Stages</option>
            <option value="inbox">Inbox</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="in_production">In Production</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="inline-flex rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] p-0.5">
          {(
            [
              { id: "cards", label: "Cards", icon: LayoutGrid },
              { id: "board", label: "Board", icon: Kanban },
              { id: "matrix", label: "Matrix", icon: ScatterIcon },
            ] as const
          ).map((mode) => {
            const Icon = mode.icon;
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className={`h-7 px-2.5 rounded-[2px] text-[11px] font-semibold inline-flex items-center gap-1 ${
                  active
                    ? "bg-[#E1392B] text-white"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content + Sticky Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 min-w-0">
          {signals.length === 0 ? (
            <div className="p-8 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] text-center text-xs text-slate-500">
              No signals match your current filters. Run a Deep Scan above to ingest ranked outlier opportunities into SQLite.
            </div>
          ) : viewMode === "cards" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {signals.map((sig: ResearchSignalRecord) => {
                const isSelected = selectedSignal?.id === sig.id;
                return (
                  <article
                    key={sig.id}
                    onClick={() => setSelectedId(sig.id)}
                    className={`cursor-pointer p-3.5 rounded-xs border transition-colors space-y-2.5 ${
                      isSelected
                        ? "border-[#E1392B] bg-[#E1392B]/[0.04] dark:bg-[#E1392B]/[0.08]"
                        : "border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] hover:border-slate-400"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="px-1.5 py-0.5 rounded-xs bg-[#0E1117] text-slate-200 uppercase">
                        {sig.signalType.replace(/_/g, " ")}
                      </span>
                      <div className="flex items-center gap-2">
                        {sig.pinned && <Pin className="w-3 h-3 text-[#E1392B]" />}
                        <span className="text-[#10B981] font-semibold tabular-nums">
                          VEL {sig.velocityScore} · ${sig.estRpmUsd.toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <h4 className="font-display text-sm font-bold text-[#0B1120] dark:text-[#F8FAFC] leading-snug">
                      {sig.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {sig.hookMechanic}
                    </p>
                    <div className="flex items-center justify-between pt-2 border-t border-[#DCE2EC] dark:border-[#252C3B] text-[10px] font-mono text-slate-500">
                      <span>{sig.platform || "Multi-platform"}</span>
                      <span className="uppercase text-slate-400">{sig.stage}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : viewMode === "board" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {BOARD_COLUMNS.map((col) => {
                const colSignals = signals.filter((s) => s.stage === col.stage);
                return (
                  <div
                    key={col.stage}
                    className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#EEF1F6] dark:bg-[#080A0F] p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono font-semibold px-1">
                      <span>{col.label}</span>
                      <span className="text-[#E1392B] tabular-nums">{colSignals.length}</span>
                    </div>
                    <div className="space-y-2">
                      {colSignals.map((sig) => (
                        <div
                          key={sig.id}
                          onClick={() => setSelectedId(sig.id)}
                          className={`cursor-pointer p-2.5 rounded-xs border text-xs space-y-1.5 ${
                            selectedSignal?.id === sig.id
                              ? "border-[#E1392B] bg-white dark:bg-[#151922]"
                              : "border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                          }`}
                        >
                          <div className="font-semibold text-[#0B1120] dark:text-[#F8FAFC] line-clamp-2">
                            {sig.title}
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
                            <span className="text-[#10B981]">VEL {sig.velocityScore}</span>
                            {col.next && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  patchMutation.mutate({ id: sig.id, status: col.next! });
                                }}
                                className="inline-flex items-center gap-0.5 text-[#E1392B] hover:underline"
                              >
                                <span>Advance</span>
                                <ArrowRight className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-2">
              <div className="text-[11px] font-mono text-slate-500">
                VELOCITY SCORE (X) VS EST. RPM USD (Y) — CLICK ANY POINT TO INSPECT
              </div>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <ScatterChart margin={{ top: 12, right: 16, bottom: 12, left: 0 }}>
                    <CartesianGrid stroke="#252C3B" strokeDasharray="3 3" opacity={0.35} />
                    <XAxis type="number" dataKey="velocity" name="Velocity" domain={[30, 100]} />
                    <YAxis type="number" dataKey="estRpm" name="Est RPM $" />
                    <ZAxis type="number" dataKey="gap" range={[70, 260]} name="Gap Score" />
                    <Tooltip
                      cursor={{ strokeDasharray: "3 3" }}
                      contentStyle={{
                        backgroundColor: "#151922",
                        border: "1px solid #252C3B",
                        fontSize: "11px",
                        color: "#F8FAFC",
                      }}
                    />
                    <Scatter
                      data={matrixData}
                      fill="#E1392B"
                      onClick={(point) => {
                        const id = (point as { id?: string })?.id;
                        if (id) setSelectedId(id);
                      }}
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

        <div className="xl:col-span-4">
          <SignalInspectorPanel signal={selectedSignal} onClipCreated={onClipCreated} />
        </div>
      </div>
    </div>
  );
}
