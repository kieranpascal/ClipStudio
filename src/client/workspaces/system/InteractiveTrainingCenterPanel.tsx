import { BookOpen, Brain, CheckCircle2, ChevronDown, ChevronUp, Search, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import {
  type FeatureRegistryEntry,
  UNIFIED_FEATURE_REGISTRY,
  getVisualDiagramDataUri,
} from "../../../shared/registry";
import { useAcademyCatalogQuery } from "../../api/studioAcademyPitch";
import { FeatureGuideDrawer } from "./FeatureGuideDrawer";
import { TrainingPolicyBriefingFeed } from "./TrainingPolicyBriefingFeed";

export function InteractiveTrainingCenterPanel() {
  const catalogQuery = useAcademyCatalogQuery();
  const catalog = catalogQuery.data;

  const [workspaceFilter, setWorkspaceFilter] = useState("all");
  const [phaseFilter, setPhaseFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "live" | "planned">("all");
  const [search, setSearch] = useState("");
  const [activeFeatureId, setActiveFeatureId] = useState<string | null>(null);
  const [expandedUseCaseId, setExpandedUseCaseId] = useState<string | null>(null);

  const phases = useMemo(
    () => Array.from(new Set(UNIFIED_FEATURE_REGISTRY.map((f) => f.phaseAdded))),
    []
  );

  const filteredFeatures = useMemo(() => {
    const q = search.trim().toLowerCase();
    return UNIFIED_FEATURE_REGISTRY.filter((f) => {
      if (workspaceFilter !== "all" && f.workspace !== workspaceFilter) return false;
      if (phaseFilter !== "all" && f.phaseAdded !== phaseFilter) return false;
      if (statusFilter !== "all" && f.status !== statusFilter) return false;
      if (!q) return true;
      return (
        f.id.toLowerCase().includes(q) ||
        f.title.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q) ||
        f.monetizationAngle.toLowerCase().includes(q)
      );
    });
  }, [workspaceFilter, phaseFilter, statusFilter, search]);

  const activeFeature: FeatureRegistryEntry | null = activeFeatureId
    ? UNIFIED_FEATURE_REGISTRY.find((f) => f.id === activeFeatureId) || null
    : null;

  return (
    <div className="space-y-4">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] text-[#E1392B] font-bold">
              AUTO-GROWING VISUAL TRAINING CENTER · ALL PHASES (V1–10E + ROADMAP)
            </div>
            <h3 className="font-display text-base font-bold">
              Mastery Progress: {catalog?.completedFeaturesCount ?? 0} / {catalog?.totalLiveFeaturesCount ?? UNIFIED_FEATURE_REGISTRY.filter((f) => f.status === "live").length} Live Features ({catalog?.masteryPct ?? 0}%)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="px-2 py-1 rounded-xs bg-[#10B981]/15 text-[#10B981] font-bold">
              {catalog?.liveToolCount ?? 40}+ AI TOOLS LIVE
            </span>
            <span className="px-2 py-1 rounded-xs bg-[#F59E0B]/15 text-[#F59E0B] font-bold">
              {catalog?.totalPlannedFeaturesCount ?? 5} PLANNED ROADMAP
            </span>
          </div>
        </div>

        <div className="w-full h-2 rounded-full bg-[#E2E8F0] dark:bg-[#0B0E14] overflow-hidden">
          <div
            className="h-full bg-[#10B981] transition-all"
            style={{ width: `${Math.max(2, catalog?.masteryPct ?? 0)}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
          <select
            aria-label="Filter by workspace"
            value={workspaceFilter}
            onChange={(e) => setWorkspaceFilter(e.target.value)}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
          >
            <option value="all">All 9 Workspaces</option>
            {(catalog?.workspaceMastery || []).map((w) => (
              <option key={w.workspace} value={w.workspace}>
                {w.label} ({w.completedFeatures}/{w.totalFeatures})
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by phase"
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          >
            <option value="all">All Build Phases</option>
            {phases.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "live" | "planned")}
            className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
          >
            <option value="all">Status: Live + Planned</option>
            <option value="live">Live Only</option>
            <option value="planned">Planned Next Only</option>
          </select>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              aria-label="Search Training Center features"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search feature, phase, or monetization..."
              className="w-full h-8 pl-8 pr-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117]"
            />
          </div>
        </div>
      </section>

      <section className="p-4 rounded-xs border border-[#10B981]/35 bg-white dark:bg-[#151922] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-[11px] font-bold text-[#10B981] inline-flex items-center gap-1.5">
            <Brain className="w-4 h-4" />
            <span>AI LEARNING CENTER AUTO-FEED (LIVE SELFMEM PROVEN WINNERS)</span>
          </div>
          <span className="font-mono text-[10px] text-slate-500">
            Auto-syncs every time SelfMem promotes a proven_winner rule
          </span>
        </div>
        {(catalog?.aiLearningFeed || []).length === 0 ? (
          <div className="text-xs text-slate-500">
            Promote an A/B winner or add a proven_winner rule in AI Brain to populate live micro-lessons here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {(catalog?.aiLearningFeed || []).slice(0, 6).map((item) => (
              <div
                key={item.ruleId}
                className="p-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-1"
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="text-[#10B981] font-bold uppercase">{item.domain}</span>
                  <span className="text-slate-500">{Math.round(item.confidenceScore * 100)}% conf · n={item.sampleSize}</span>
                </div>
                <div className="font-medium line-clamp-2">{item.ruleText}</div>
              </div>
            ))}
          </div>
        )}
        <TrainingPolicyBriefingFeed
          alerts={catalog?.policyRadarAlerts || []}
          latestBriefing={catalog?.latestBriefing ?? null}
        />
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredFeatures.map((feat) => {
          const prog = catalog?.progressByFeatureId[feat.id];
          const doneCount = prog?.completedSteps.length ?? 0;
          const totalSteps = feat.interactiveGuideSteps.length;
          const isExpanded = expandedUseCaseId === feat.id;

          return (
            <article
              key={feat.id}
              className="rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="bg-[#0B0E14] border-b border-[#252C3B]">
                  <img
                    src={getVisualDiagramDataUri(feat.visualDiagramKey)}
                    alt={feat.title}
                    className="w-full h-36 object-cover"
                  />
                </div>
                <div className="p-3.5 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                    <span className="text-[#E1392B] font-bold">{feat.id} · {feat.phaseAdded}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-[2px] font-bold ${
                        feat.status === "live"
                          ? "bg-[#10B981]/15 text-[#10B981]"
                          : "bg-[#F59E0B]/15 text-[#F59E0B]"
                      }`}
                    >
                      {feat.status}
                    </span>
                  </div>
                  <h4 className="font-display font-bold text-sm leading-snug">{feat.title}</h4>
                  <p className="text-slate-500 line-clamp-2">{feat.summary}</p>
                  <div className="p-2 rounded-xs bg-[#F8FAFC] dark:bg-[#0E1117] border border-[#DCE2EC] dark:border-[#252C3B] text-[11px] text-[#10B981]">
                    <Sparkles className="w-3 h-3 inline mr-1" />
                    {feat.monetizationAngle}
                  </div>
                  {isExpanded && (
                    <div className="space-y-1.5 pt-1">
                      {feat.useCaseExamples.map((uc) => (
                        <div key={uc.scenarioTitle} className="p-2 rounded-xs bg-[#0E1117] border border-[#252C3B] text-[11px]">
                          <div className="font-semibold text-white">{uc.scenarioTitle}</div>
                          <div className="text-slate-400 mt-0.5">{uc.workflow}</div>
                          <div className="text-[#10B981] mt-0.5">{uc.revenueOutcome}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-3.5 pb-3.5 pt-1 flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setExpandedUseCaseId(isExpanded ? null : feat.id)}
                  className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] inline-flex items-center gap-1"
                >
                  <span>Use Cases</span>
                  {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFeatureId(feat.id)}
                  className="h-7 px-2.5 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold text-[11px] inline-flex items-center gap-1"
                >
                  {prog?.status === "completed" ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <BookOpen className="w-3.5 h-3.5" />
                  )}
                  <span>Interactive Guide ({doneCount}/{totalSteps})</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <FeatureGuideDrawer
        feature={activeFeature}
        progress={activeFeature ? catalog?.progressByFeatureId[activeFeature.id] : undefined}
        onClose={() => setActiveFeatureId(null)}
      />
    </div>
  );
}
