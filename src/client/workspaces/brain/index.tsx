import { lazy, Suspense, useEffect, useState } from "react";
import { useBrainApprovals } from "../../api/brain";
import { useMissionsList } from "../../api/missions";
import {
  useBrainFeedback,
  usePlaybookRules,
  useSwipeFile,
} from "../../api/playbook";
import {
  StudioKpiStrip,
  StudioPageHeader,
  StudioSubNavBar,
} from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";
import { MissionsSubView } from "./MissionsSubView";
import { PlaybookSubView } from "./PlaybookSubView";
import { PolicyVoiceSubView } from "./PolicyVoiceSubView";
import { TrainingStudioSubView } from "./TrainingStudioSubView";

const MoneyDaemonPanel = lazy(() =>
  import("../affiliates/autopilot/MoneyDaemonPanel").then((m) => ({
    default: m.MoneyDaemonPanel,
  }))
);

const LivingLearningSubView = lazy(() =>
  import("./LivingLearningSubView").then((m) => ({
    default: m.LivingLearningSubView,
  }))
);

type BrainTabId = "missions" | "playbook" | "training" | "policy" | "daemon" | "learning";

export function BrainWorkspace() {
  const { activeSubView, pendingMissionDraft } = useUiStore();
  const [tab, setTab] = useState<BrainTabId>(
    activeSubView === "playbook" ||
      activeSubView === "training" ||
      activeSubView === "policy" ||
      activeSubView === "daemon" ||
      activeSubView === "learning"
      ? activeSubView
      : "missions"
  );

  useEffect(() => {
    if (pendingMissionDraft) {
      setTab("missions");
    } else if (
      activeSubView === "missions" ||
      activeSubView === "playbook" ||
      activeSubView === "training" ||
      activeSubView === "policy" ||
      activeSubView === "daemon" ||
      activeSubView === "learning"
    ) {
      setTab(activeSubView);
    }
  }, [activeSubView, pendingMissionDraft]);

  const missionsQuery = useMissionsList(true);
  const rulesQuery = usePlaybookRules(true);
  const feedbackQuery = useBrainFeedback(true);
  const swipeQuery = useSwipeFile(true);
  const approvalsQuery = useBrainApprovals(true, "pending");

  const missions = missionsQuery.data?.missions || [];
  const rules = rulesQuery.data?.rules || [];
  const provenCount = rules.filter((r) => r.status === "proven_winner").length;
  const hypothesisCount = rules.filter((r) => r.status === "hypothesis").length;
  const pendingGates = approvalsQuery.data?.approvals.length ?? 0;
  const swipeCount = swipeQuery.data?.entries.length ?? 0;
  const feedbackCount = feedbackQuery.data?.feedback.length ?? 0;

  return (
    <div className="min-h-full flex flex-col">
      <StudioPageHeader
        section="08 · AI Brain & Training"
        title="SelfMem Playbook, Reflection & 12-Stage Missions"
        subtitle="Auditable Playbook rules, Prompt Compiler preview, 2-pass Grounded Reflection, Swipe File Vault, and autonomous SQLite-backed missions."
        metaItems={[
          {
            label: `${provenCount} PROVEN WINNERS`,
            emphasis: "emerald",
          },
          {
            label: `${pendingGates} PENDING ASK GATES`,
            emphasis: pendingGates > 0 ? "crimson" : "default",
          },
          {
            label: `${missions.length} MISSIONS`,
          },
        ]}
      />

      <StudioKpiStrip
        items={[
          {
            id: "missions",
            label: "Autonomous Missions",
            value: `${missions.length}`,
            subtext: `${missions.filter((m) => m.status === "completed").length} completed · ${missions.filter((m) => m.status === "awaiting_approval").length} awaiting gate`,
            tone: "default",
          },
          {
            id: "rules",
            label: "SelfMem Playbook Rules",
            value: `${rules.length}`,
            subtext: `${provenCount} proven_winner · ${hypothesisCount} hypothesis`,
            tone: "emerald",
          },
          {
            id: "swipe",
            label: "Swipe File & Feedback",
            value: `${swipeCount} / ${feedbackCount}`,
            subtext: "Benchmarks injected into Prompt Compiler",
            tone: "default",
          },
          {
            id: "gates",
            label: "Pending ASK Gates",
            value: `${pendingGates}`,
            subtext: "Hard server-side approval enforcement",
            tone: pendingGates > 0 ? "crimson" : "emerald",
          },
        ]}
      />

      <StudioSubNavBar
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "missions", label: "12-Stage Missions", count: missions.length },
          { id: "playbook", label: "SelfMem Playbook", count: rules.length },
          { id: "training", label: "Training Studio & Swipe File", count: swipeCount },
          { id: "policy", label: "Scheduled Learning & Brand Voice", count: hypothesisCount },
          { id: "daemon", label: "Money Daemon" },
          { id: "learning", label: "Policy Radar, Briefings & Coach" },
        ]}
      />

      <div className="flex-1">
        {tab === "missions" && <MissionsSubView />}
        {tab === "playbook" && <PlaybookSubView />}
        {tab === "training" && <TrainingStudioSubView />}
        {tab === "policy" && <PolicyVoiceSubView />}
        {tab === "daemon" && (
          <div className="p-5">
            <Suspense
              fallback={
                <div className="p-6 text-xs font-mono text-slate-500">
                  Loading Money Daemon Console...
                </div>
              }
            >
              <MoneyDaemonPanel />
            </Suspense>
          </div>
        )}
        {tab === "learning" && (
          <Suspense
            fallback={
              <div className="p-6 text-xs font-mono text-slate-500">
                Loading Living Learning Engine...
              </div>
            }
          >
            <LivingLearningSubView />
          </Suspense>
        )}
      </div>
    </div>
  );
}
