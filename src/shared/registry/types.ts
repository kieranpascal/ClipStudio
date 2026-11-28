import type { WorkspaceId } from "../types";

export type RegistryPhaseId =
  | "V1-Core"
  | "V2-Core"
  | "Phase-9A"
  | "Phase-9B.5"
  | "Phase-10A"
  | "Phase-10B"
  | "Phase-10B-Studio"
  | "Phase-10C"
  | "Phase-10D"
  | "Phase-10E"
  | "Phase-9C";

export type VisualDiagramKey =
  | "command_dashboard"
  | "research_radar"
  | "studio_cut_psycho"
  | "ugc_matrix"
  | "media_ai_lab"
  | "affiliates_ev"
  | "funnels_dm"
  | "experiments_bandits"
  | "publish_cascade"
  | "brain_selfmem"
  | "system_security"
  | "pitch_academy"
  | "dm_bandit_lm"
  | "watchdog_autoheal"
  | "upsell_funnel_diag"
  | "wave_sentinel_auto"
  | "geo_fleet_arbitrage"
  | "pocket_ceo_tokens"
  | "net_margin_ledger"
  | "omnibus_provider_bridge"
  | "omnibus_atomizer_rss"
  | "omnibus_convergence_bus"
  | "omnibus_source_roi"
  | "living_learning_radar";

export interface FeatureUseCase {
  scenarioTitle: string;
  setup: string;
  workflow: string;
  revenueOutcome: string;
}

export interface InteractiveGuideStep {
  stepIndex: number;
  stepTitle: string;
  instruction: string;
  expectedOutcome: string;
  targetWorkspace: WorkspaceId;
  targetSubView?: string;
  liveActionKey?: string;
}

export interface FeatureRegistryEntry {
  id: string;
  title: string;
  workspace: WorkspaceId;
  workspaceLabel: string;
  subView: string;
  category: string;
  engine: string;
  phaseAdded: RegistryPhaseId;
  status: "live" | "planned";
  summary: string;
  monetizationAngle: string;
  visualDiagramKey: VisualDiagramKey;
  useCaseExamples: FeatureUseCase[];
  interactiveGuideSteps: InteractiveGuideStep[];
}

export interface RoadmapPhaseEntry {
  phase: RegistryPhaseId;
  title: string;
  status: "completed" | "planned";
  focus: string;
  keyDeliverables: string[];
}

export interface FeatureSeed {
  id: string;
  title: string;
  workspace: WorkspaceId;
  workspaceLabel: string;
  subView: string;
  targetSubView?: string;
  category: string;
  engine: string;
  phaseAdded: RegistryPhaseId;
  status?: "live" | "planned";
  summary: string;
  monetizationAngle: string;
  visualDiagramKey: VisualDiagramKey;
  useCaseExamples?: FeatureUseCase[];
  interactiveGuideSteps?: InteractiveGuideStep[];
}

const DOMAIN_DEFAULTS: Record<WorkspaceId, { setupA: string; setupB: string; outcomeA: string; outcomeB: string }> = {
  dashboard: {
    setupA: "Switch to Live Data mode and open the Command or Money & Affiliates lens.",
    setupB: "Run Morning CEO Briefing and review top $/hr portfolio allocations.",
    outcomeA: "Eliminates wasted edits on low-EV niches; redirects output to highest $/hr recurring SaaS plays.",
    outcomeB: "Unblocks pending ASK approval gates within 60 seconds so revenue workflows ship on schedule.",
  },
  research: {
    setupA: "Pick a target niche (e.g. tech-ai or finance) and run TrendPulse / Rival X-Ray.",
    setupB: "Extract Format DNA from a winning competitor URL or comment sentiment thread.",
    outcomeA: "Finds low-competition outlier topics with proven DM keywords & affiliate monetization before filming.",
    outcomeB: "Converts buyer objections in rival comments into high-intent hooks and /lp bridge angles.",
  },
  studio: {
    setupA: "Select an active clip in Media Bin and open 9:16 Cut Studio or 4:5 Carousel Builder.",
    setupB: "Run Psychoacoustic Scan + Auto Jump-Cut + 4-Frame Scroll-Stop verification.",
    outcomeA: "Lifts 3-second hold & watch-through retention so mid-clip /go & DM CTAs reach 2x more buyers.",
    outcomeB: "Ships 12-permutation UGC ad packs & 4:5 carousels locally at $0 cloud render cost.",
  },
  "media-lab": {
    setupA: "Select an active clip and open Media & AI Lab ($0 Procedural Props / Audio DSP).",
    setupB: "Synthesize a 1080x1920 proof card or -14 LUFS voiceover and inject into Cut Studio.",
    outcomeA: "Replaces $300/mo stock/motion subscriptions with $0 local FFmpeg proof props that boost CTR.",
    outcomeB: "Broadcast-grade -14 LUFS audio keeps viewers past the 55% mid-clip monetization bridge.",
  },
  affiliates: {
    setupA: "Create or select a high-LTV recurring offer or Clipping Bounty pool in Offer Vault.",
    setupB: "Attach a /go/:slug cloaked link, /lm/:slug micro lead magnet, and /lp/:slug bridge page.",
    outcomeA: "Captures owned email leads + recurring SaaS MRR instead of losing clicks to raw bio links.",
    outcomeB: "Recovers missed revenue automatically via Day-4 Offer Ladder downsells & Watchdog failovers.",
  },
  experiments: {
    setupA: "Attach a Thompson Sampling Bandit or A/B test to a Hook, /lp, or /go slug.",
    setupB: "Inspect Contextual Slices (Platform x Geo x Device) and Cohort LTV Kill-Switch alerts.",
    outcomeA: "Routes live traffic automatically to winning offers by country/device, lifting EPC +20–45%.",
    outcomeB: "Pauses negative-ROI offers before ad or creator production hours are wasted.",
  },
  publish: {
    setupA: "Pass Compliance Pre-Flight (duration split + #ad disclosure) and prepare a Wave Cascade.",
    setupB: "Generate the Golden Hour Launch Kit and verify Channel Sentinel health scores.",
    outcomeA: "Tests IG Trial Reels first and cascades proven winners across TikTok/Shorts with zero duplicate flags.",
    outcomeB: "Protects channel reach with automatic 0.5x cadence throttling when shadowban risk appears.",
  },
  brain: {
    setupA: "Open AI Brain -> SelfMem Playbook or 12-Stage Missions and run Red-Team Pre-Mortem.",
    setupB: "Install a Business-Model Playbook Pack and sync Shapley Causal Credit weights.",
    outcomeA: "Locks proven hook/CTA winners into system prompts while pruning noisy anti-patterns.",
    outcomeB: "Catches retention cliffs & compliance risks before a single minute of rendering runs.",
  },
  system: {
    setupA: "Configure ROI Compute Throttler ($0 LM Studio vs Flagship cloud) and 3-2-1 Backups.",
    setupB: "Launch Interactive Training Center guides or shareable /pitch & Pocket CEO commands.",
    outcomeA: "Keeps AI inference cost near $0 for drafts while reserving Flagship models for high-EV winners.",
    outcomeB: "Ensures zero data loss via VACUUM INTO + Litestream R2 and fast team onboarding via /pitch.",
  },
};

export function hydrateFeature(seed: FeatureSeed): FeatureRegistryEntry {
  const status = seed.status ?? "live";
  const def = DOMAIN_DEFAULTS[seed.workspace];
  const targetSub = seed.targetSubView;

  const useCaseExamples: FeatureUseCase[] = seed.useCaseExamples ?? [
    {
      scenarioTitle: `${seed.title} -> Recurring SaaS Funnel`,
      setup: def.setupA,
      workflow: `Open ${seed.workspaceLabel} (${seed.subView}), run ${seed.title}, and route output into a tracked /go or /lp link.`,
      revenueOutcome: def.outcomeA,
    },
    {
      scenarioTitle: `${seed.title} -> Paid Bounties & Brand Deals`,
      setup: def.setupB,
      workflow: `Execute ${seed.title} via ${seed.engine}, verify compliance/telemetry, and attach proof to Media Kit or Bounty submission.`,
      revenueOutcome: def.outcomeB,
    },
  ];

  const interactiveGuideSteps: InteractiveGuideStep[] = seed.interactiveGuideSteps ?? [
    {
      stepIndex: 0,
      stepTitle: `Open ${seed.subView}`,
      instruction: `Navigate to ${seed.workspaceLabel} -> ${seed.subView} in Pro Studio mode.`,
      expectedOutcome: `The ${seed.title} controls and SQLite-backed metrics load cleanly.`,
      targetWorkspace: seed.workspace,
      targetSubView: targetSub,
      liveActionKey: `${seed.id}_open`,
    },
    {
      stepIndex: 1,
      stepTitle: `Configure & Run ${seed.title}`,
      instruction: `Provide your niche/clip/offer parameters and execute ${seed.title} (${seed.engine}).`,
      expectedOutcome: `Output persists to SQLite WAL with an immutable audit_logs entry.`,
      targetWorkspace: seed.workspace,
      targetSubView: targetSub,
      liveActionKey: `${seed.id}_run`,
    },
    {
      stepIndex: 2,
      stepTitle: `Verify Monetization & Telemetry`,
      instruction: `Inspect the resulting score, /go or /lp attribution bridge, and promote winning rules to SelfMem.`,
      expectedOutcome: `${seed.monetizationAngle}`,
      targetWorkspace: seed.workspace,
      targetSubView: targetSub,
      liveActionKey: `${seed.id}_verify`,
    },
  ];

  return {
    id: seed.id,
    title: seed.title,
    workspace: seed.workspace,
    workspaceLabel: seed.workspaceLabel,
    subView: seed.subView,
    category: seed.category,
    engine: seed.engine,
    phaseAdded: seed.phaseAdded,
    status,
    summary: seed.summary,
    monetizationAngle: seed.monetizationAngle,
    visualDiagramKey: seed.visualDiagramKey,
    useCaseExamples,
    interactiveGuideSteps,
  };
}
