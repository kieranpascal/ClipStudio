import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Download,
  Grid,
  Maximize2,
  Minimize2,
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useUiStore } from "../../stores/uiStore";
import { V2_FEATURE_ATLAS } from "./academyAtlas";
import { V2_ACADEMY_CHAPTERS } from "./academyData";
import { InteractiveTrainingCenterPanel } from "./InteractiveTrainingCenterPanel";
import { LivingPitchDeckPanel } from "./LivingPitchDeckPanel";
import { MoneySimulatorChecklistCard } from "./MoneySimulatorChecklistCard";

export function AcademyAtlasSubView() {
  const { setActiveWorkspace, setUiMode } = useUiStore();
  const [viewMode, setViewMode] = useState<
    "chapters" | "atlas" | "simulator" | "training" | "pitch"
  >("chapters");
  const [activeId, setActiveId] = useState(V2_ACADEMY_CHAPTERS[0].id);
  const [search, setSearch] = useState("");
  const [presenter, setPresenter] = useState(false);
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("clipstudio_v2_academy_done");
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  function toggleDone(id: string) {
    setCompletedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem("clipstudio_v2_academy_done", JSON.stringify(next));
      } catch {
        // ignore storage error
      }
      return next;
    });
  }

  const filteredChapters = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return V2_ACADEMY_CHAPTERS;
    return V2_ACADEMY_CHAPTERS.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q)
    );
  }, [search]);

  const filteredAtlas = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return V2_FEATURE_ATLAS;
    return V2_FEATURE_ATLAS.filter(
      (f) =>
        f.id.toLowerCase().includes(q) ||
        f.name.toLowerCase().includes(q) ||
        f.workspaceLabel.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [search]);

  const chapter = filteredChapters.find((c) => c.id === activeId) || filteredChapters[0] || V2_ACADEMY_CHAPTERS[0];
  const masteryPct = Math.round((completedIds.length / V2_ACADEMY_CHAPTERS.length) * 100);

  function exportPlaybookMd() {
    const body = V2_ACADEMY_CHAPTERS.map(
      (c) => `## ${c.number}. ${c.title}\n*${c.subtitle}*\n\n${c.summary}\n\n- **V2 Upgrade:** ${c.v2UpgradeNote}\n`
    ).join("\n");
    const atlas = V2_FEATURE_ATLAS.map(
      (f) => `| ${f.id} | ${f.name} | ${f.workspaceLabel} | ${f.engine} |`
    ).join("\n");
    const md = `# ClipStudio V2 Academy & 61-Feature Parity Atlas\n\n${body}\n## Feature Atlas (${V2_FEATURE_ATLAS.length})\n| ID | Feature | Workspace | Engine |\n|---|---|---|---|\n${atlas}\n`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "clipstudio-v2-academy-atlas.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  function jumpToWorkspace(workspace: (typeof chapter)["workspace"]) {
    setUiMode("pro");
    setActiveWorkspace(workspace);
    setPresenter(false);
  }

  return (
    <div className={presenter ? "fixed inset-0 z-50 bg-[#0E1117] overflow-y-auto p-5 space-y-4" : "p-5 space-y-4"}>
      <div className="p-3.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <BookOpen className="w-4 h-4 text-[#E1392B]" />
          <span className="font-display font-bold text-sm">ClipStudio V2 Training Academy &amp; Parity Atlas</span>
          <span className="font-mono text-[11px] text-[#10B981]">
            {completedIds.length}/{V2_ACADEMY_CHAPTERS.length} ({masteryPct}%)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex p-0.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]">
            <button
              type="button"
              onClick={() => setViewMode("chapters")}
              className={`h-7 px-2.5 rounded-xs inline-flex items-center gap-1 ${
                viewMode === "chapters" ? "bg-[#E1392B] text-white font-semibold" : "text-slate-500"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>20 Chapters</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("atlas")}
              className={`h-7 px-2.5 rounded-xs inline-flex items-center gap-1 ${
                viewMode === "atlas" ? "bg-[#E1392B] text-white font-semibold" : "text-slate-500"
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>All {V2_FEATURE_ATLAS.length} Features</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("simulator")}
              className={`h-7 px-2.5 rounded-xs inline-flex items-center gap-1 ${
                viewMode === "simulator" ? "bg-[#E1392B] text-white font-semibold" : "text-slate-500"
              }`}
            >
              <span>Money Playbook &amp; Checklist</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("training")}
              className={`h-7 px-2.5 rounded-xs inline-flex items-center gap-1 ${
                viewMode === "training" ? "bg-[#E1392B] text-white font-semibold" : "text-slate-500"
              }`}
            >
              <span>Interactive Training Center</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("pitch")}
              className={`h-7 px-2.5 rounded-xs inline-flex items-center gap-1 ${
                viewMode === "pitch" ? "bg-[#E1392B] text-white font-semibold" : "text-slate-500"
              }`}
            >
              <span>Living Pitch Deck</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chapter or f01-f61..."
              className="h-8 pl-8 pr-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
            />
          </div>

          <button
            type="button"
            onClick={exportPlaybookMd}
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5 text-[#E1392B]" />
            <span>Export .md</span>
          </button>

          <button
            type="button"
            onClick={() => setPresenter((p) => !p)}
            className="h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1"
          >
            {presenter ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{presenter ? "Exit" : "Presenter"}</span>
          </button>
        </div>
      </div>

      {viewMode === "training" ? (
        <InteractiveTrainingCenterPanel />
      ) : viewMode === "pitch" ? (
        <LivingPitchDeckPanel />
      ) : viewMode === "simulator" ? (
        <MoneySimulatorChecklistCard />
      ) : viewMode === "atlas" ? (
        <div className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono text-[11px] text-slate-500">
                  <th className="py-2.5 px-3">ID</th>
                  <th className="py-2.5 px-3">Feature / Module</th>
                  <th className="py-2.5 px-3">V2 Workspace</th>
                  <th className="py-2.5 px-3">Engine</th>
                  <th className="py-2.5 px-3 text-right">Launch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E2432]">
                {filteredAtlas.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 px-3 font-mono text-[11px] text-[#E1392B] font-semibold">{item.id}</td>
                    <td className="py-2 px-3 font-semibold">
                      <div>{item.name}</div>
                      <div className="text-[10px] font-normal text-slate-500">{item.category}</div>
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px]">{item.workspaceLabel}</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-slate-500">{item.engine}</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => jumpToWorkspace(item.workspace)}
                        className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] hover:border-[#E1392B] inline-flex items-center gap-1"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <aside className="lg:col-span-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] max-h-[560px] overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#1E2432]">
            {filteredChapters.map((ch) => {
              const active = ch.id === chapter.id;
              const done = completedIds.includes(ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setActiveId(ch.id)}
                  className={`w-full px-3.5 py-2.5 text-left flex items-start gap-2.5 text-xs ${
                    active ? "bg-[#E1392B]/10" : "hover:bg-[#F3F5F8] dark:hover:bg-[#0E1117]"
                  }`}
                >
                  <span className="font-mono font-bold text-[#E1392B]">{ch.number}</span>
                  <span className="flex-1 font-semibold">{ch.title}</span>
                  {done && <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0" />}
                </button>
              );
            })}
          </aside>

          <section className="lg:col-span-8 p-5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-mono text-[11px] text-[#E1392B] font-semibold">
                  CHAPTER {chapter.number} · {chapter.category.toUpperCase()}
                </div>
                <h3 className="font-display text-xl font-bold mt-0.5">{chapter.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">{chapter.subtitle}</p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => toggleDone(chapter.id)}
                  className="h-8 px-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] inline-flex items-center gap-1.5"
                >
                  {completedIds.includes(chapter.id) ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                  ) : (
                    <Circle className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>{completedIds.includes(chapter.id) ? "Mastered" : "Mark Complete"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => jumpToWorkspace(chapter.workspace)}
                  className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1"
                >
                  <span>Open Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="aspect-video max-h-60 w-full overflow-hidden rounded-xs border border-[#252C3B] bg-[#0B0E14]">
              <img src={chapter.heroImage} alt={chapter.title} className="w-full h-full object-cover" />
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{chapter.summary}</p>

            <div className="p-3 rounded-xs border border-[#10B981]/30 bg-[#10B981]/10 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
              {chapter.v2UpgradeNote}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              {chapter.workflow.map((step, i) => (
                <div
                  key={step}
                  className="p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
                >
                  <div className="font-mono text-[10px] text-[#E1392B] font-semibold">STEP 0{i + 1}</div>
                  <div className="mt-0.5 font-semibold">{step}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
