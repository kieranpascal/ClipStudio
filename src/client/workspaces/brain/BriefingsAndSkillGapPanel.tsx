import { ArrowRight, BookOpen, Brain, FileText, Loader2, Send, Sparkles } from "lucide-react";
import { useState } from "react";
import type { WorkspaceId } from "../../../shared/types";
import {
  useApplySkillGapHypothesisMutation,
  useGenerateBriefingMutation,
  useIntelligenceBriefingsQuery,
  usePushBriefingRemoteMutation,
  useSkillGapsQuery,
} from "../../api/omnibusLearning";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";

export function BriefingsAndSkillGapPanel() {
  const { pushToast, setActiveWorkspace, setUiMode } = useUiStore();
  const briefingsQuery = useIntelligenceBriefingsQuery(true);
  const genMut = useGenerateBriefingMutation();
  const pushMut = usePushBriefingRemoteMutation();
  const skillGapsQuery = useSkillGapsQuery(true);
  const hypMut = useApplySkillGapHypothesisMutation();

  const [cadence, setCadence] = useState<"daily" | "weekly">("daily");
  const [includeAudioWav, setIncludeAudioWav] = useState(true);
  const [pushPreview, setPushPreview] = useState<string | null>(null);

  const briefings = briefingsQuery.data?.briefings || [];
  const latest = briefings[0] || null;
  const gaps = skillGapsQuery.data;

  return (
    <div className="space-y-5">
      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Daily / Weekly Intelligence Briefings & External Knowledge Sync"
          detail="Exports clean Markdown digests to data/exports/intelligence/ (Obsidian / NotebookLM / Git) + optional $0 Audio Briefing WAV"
          rightSlot={
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                aria-label="Briefing cadence"
                value={cadence}
                onChange={(e) => setCadence(e.target.value as "daily" | "weekly")}
                className="h-8 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F3F5F8] dark:bg-[#0E1117] font-mono"
              >
                <option value="daily">Daily Digest</option>
                <option value="weekly">Weekly Digest</option>
              </select>
              <label className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                <input
                  type="checkbox"
                  checked={includeAudioWav}
                  onChange={(e) => setIncludeAudioWav(e.target.checked)}
                />
                <span>$0 WAV</span>
              </label>
              <button
                type="button"
                disabled={genMut.isPending}
                onClick={async () => {
                  const res = await genMut.mutateAsync({ cadence, includeAudioWav });
                  pushToast({
                    title: `Generated ${res.briefing.cadence} briefing`,
                    detail: res.briefing.exportPath,
                    tone: "emerald",
                  });
                }}
                className="h-8 px-3 rounded-xs bg-[#E1392B] hover:bg-[#c83024] text-white font-semibold inline-flex items-center gap-1.5"
              >
                {genMut.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                <span>Generate Briefing</span>
              </button>
            </div>
          }
        />

        {latest ? (
          <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display font-bold text-sm">{latest.title}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    const out = await pushMut.mutateAsync({
                      id: latest.id,
                      provider: "discord",
                      dryRun: true,
                    });
                    setPushPreview(out.previewText);
                    pushToast({ title: "Discord Briefing Dry-Run Ready", tone: "emerald" });
                  }}
                  className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] inline-flex items-center gap-1"
                >
                  <Send className="w-3 h-3 text-[#10B981]" />
                  <span>Push Discord (Dry-Run)</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const out = await pushMut.mutateAsync({
                      id: latest.id,
                      provider: "telegram",
                      dryRun: true,
                    });
                    setPushPreview(out.previewText);
                    pushToast({ title: "Telegram Briefing Dry-Run Ready", tone: "emerald" });
                  }}
                  className="h-7 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] inline-flex items-center gap-1"
                >
                  <Send className="w-3 h-3 text-sky-400" />
                  <span>Push Telegram (Dry-Run)</span>
                </button>
              </div>
            </div>
            <div className="font-mono text-[10px] text-[#10B981] break-all">
              Export: {latest.exportPath}
              {latest.audioAssetId ? ` · Audio Asset: ${latest.audioAssetId}` : ""}
            </div>
            <pre className="p-2.5 rounded-xs bg-white dark:bg-[#151922] border border-[#CDD5E0] dark:border-[#252C3B] text-[11px] whitespace-pre-wrap font-mono max-h-48 overflow-y-auto">
              {latest.markdownContent}
            </pre>
            {pushPreview && (
              <div className="p-2 rounded-xs border border-[#10B981]/35 bg-[#10B981]/10 font-mono text-[10px]">
                REMOTE OPS PREVIEW READY ({pushPreview.length} chars)
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 text-center text-xs text-slate-500 border border-dashed border-[#CDD5E0] dark:border-[#252C3B] rounded-xs">
            Click <strong>Generate Briefing</strong> to export a Markdown + $0 Audio digest and sync it to Training Center &amp; /pitch.
          </div>
        )}
      </section>

      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
        <StudioSectionHeader
          zone="action"
          title="Dynamic Human + AI Skill-Gap Coach"
          detail="Analyzes real SQLite funnel telemetry (Hook Grade -> Persona -> /go CTR -> /lp Opt-In -> Email Click -> Revenue)"
        />

        {gaps && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-xs border border-[#E1392B]/45 bg-[#E1392B]/10 space-y-1">
              <div className="font-mono text-[10px] font-bold text-[#E1392B]">
                #1 LIVE MONEY BOTTLENECK · {gaps.bottleneckTitle}
              </div>
              <div className="text-slate-700 dark:text-slate-200">{gaps.bottleneckSummary}</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {gaps.stages.map((st) => (
                <div
                  key={st.stageKey}
                  className={`p-2.5 rounded-xs border ${
                    st.status === "bottleneck"
                      ? "border-[#E1392B]/60 bg-[#E1392B]/5"
                      : "border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
                  } space-y-1`}
                >
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="font-bold">{st.label}</span>
                    <span
                      className={
                        st.status === "bottleneck"
                          ? "text-[#E1392B] font-bold"
                          : st.status === "healthy"
                            ? "text-[#10B981]"
                            : "text-[#F59E0B]"
                      }
                    >
                      {st.status.toUpperCase()}
                    </span>
                  </div>
                  <div className="font-mono text-sm font-bold">{st.observedValue}</div>
                  <div className="text-[10px] text-slate-500">Target: {st.benchmarkValue}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2">
                <div className="font-mono text-[10px] font-bold text-[#10B981] inline-flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>PRESCRIBED TRAINING CENTER GUIDES</span>
                </div>
                {gaps.recommendedGuides.map((g) => (
                  <div key={g.featureId} className="flex items-center justify-between gap-2 py-1 border-b border-[#E2E8F0] dark:border-[#1E2432] last:border-0">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{g.title}</div>
                      <div className="text-[10px] text-slate-500 truncate">{g.reason}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUiMode("pro");
                        setActiveWorkspace(g.workspace as WorkspaceId);
                      }}
                      className="h-7 px-2 rounded-xs bg-[#E1392B] text-white text-[10px] font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      <span>Open</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2">
                <div className="font-mono text-[10px] font-bold text-sky-400 inline-flex items-center gap-1">
                  <Brain className="w-3.5 h-3.5" />
                  <span>SWIPE FILE &amp; 1-CLICK SELFMEM HYPOTHESIS</span>
                </div>
                {gaps.swipeFileTeardowns.slice(0, 2).map((sw) => (
                  <div key={sw.id} className="text-[11px] text-slate-600 dark:text-slate-300">
                    <span className="font-mono text-[10px] text-[#10B981] uppercase mr-1">[{sw.domain}]</span>
                    {sw.contentText}
                  </div>
                ))}
                <div className="p-2 rounded-xs border border-[#10B981]/35 bg-[#10B981]/5 space-y-1.5">
                  <div className="font-medium text-[11px]">{gaps.recommendedHypothesis.ruleText}</div>
                  <button
                    type="button"
                    disabled={hypMut.isPending}
                    onClick={async () => {
                      const res = await hypMut.mutateAsync(gaps.recommendedHypothesis);
                      pushToast({
                        title: "SelfMem Hypothesis Queued",
                        detail: `${res.ruleId} added to Playbook`,
                        tone: "emerald",
                      });
                    }}
                    className="h-7 px-2.5 rounded-xs bg-[#10B981] text-[#080A0F] font-bold text-[11px] inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Add SelfMem Hypothesis</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
