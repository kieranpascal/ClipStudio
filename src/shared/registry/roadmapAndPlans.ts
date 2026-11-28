import {
  type FeatureRegistryEntry,
  type FeatureSeed,
  type RoadmapPhaseEntry,
  hydrateFeature,
} from "./types";

const PLANNED_SEEDS: FeatureSeed[] = [
  {
    id: "plan-9c-01",
    title: "Planned · Security Hardening, RBAC Audit & Penetration Suite",
    workspace: "system",
    workspaceLabel: "09 · System & Academy",
    subView: "Security & API Vault",
    category: "Phase 9C Planned",
    engine: "Planned Phase 9C",
    phaseAdded: "Phase-9C",
    status: "planned",
    visualDiagramKey: "system_security",
    summary: "Planned Phase 9C multi-seat RBAC scopes, CSP/HSTS headers, key rotation workflows, and automated E2E security suite.",
    monetizationAngle: "Enables safe agency/team delegation without exposing owner payout keys or vault secrets.",
  },
];

export const PLANNED_ROADMAP_FEATURES: FeatureRegistryEntry[] = PLANNED_SEEDS.map(hydrateFeature);

export const ROADMAP_PHASES: RoadmapPhaseEntry[] = [
  {
    phase: "V1-Core",
    title: "Phases 1–8 · V2 Modular Rebuild & 61-Feature Lossless Parity",
    status: "completed",
    focus: "SQLite WAL + Drizzle 22-table core, DB auth/AES vault, 9 workspaces, FFmpeg NVENC/x264 muxer, /go + /lp + Bandits, SelfMem, 3-2-1 Backups.",
    keyDeliverables: ["All 61 V1 features (f01–f61)", "8 Core V2 upgrades (v2-01–v2-08)", "Unified Tool Registry + MCP server"],
  },
  {
    phase: "Phase-9A",
    title: "Phase 9A · Studio Portability, Range Streaming & SelfMem Lineage",
    status: "completed",
    focus: "Clip variant fork/diff, preset packs, HTTP 206 Range streaming, EPC CTA injector, SelfMem lineage.",
    keyDeliverables: ["ClipVariantDiffDrawer", "HTTP 206 media streamer", "Grounded Prompt Compiler"],
  },
  {
    phase: "Phase-9B.5",
    title: "Phase 9B.5 · Autonomous Revenue Engine ('Money-First Autopilot')",
    status: "completed",
    focus: "EV Matrix, 5 Revenue Wizards, Scheduled Money Daemon, Comment-to-DM + /lm, Watchdog + Geo /go, 5-Persona & Uniqueness Mutator.",
    keyDeliverables: ["EV Matrix + Daemon", "/lm & /ugc/:token public routes", "Watchdog leak guard"],
  },
  {
    phase: "Phase-10A",
    title: "Phase 10A · Deep Intelligence, Causal Brain & Psychoacoustic Scanner",
    status: "completed",
    focus: "Morning CEO Briefing, Half-Life Decay Clock, Rival X-Ray, Cross-Niche DNA, Shapley Credit, Red-Team Pre-Mortem, FFmpeg Scan & $0 Motion Cards.",
    keyDeliverables: ["$/hr Capital Allocator", "Shapley + Red-Team", "Psychoacoustic Scan + Motion Cards"],
  },
  {
    phase: "Phase-10B",
    title: "Phase 10B · Quant Conversion Machines, Bandits & Wave Cascade Fleet",
    status: "completed",
    focus: "Offer Ladders, Sponsor Buyout Calculator, Contextual Bandits, Cohort LTV Kill-Switch, 4-Wave Cascade, Golden Hour Kit, Sentinel & Pocket CEO.",
    keyDeliverables: ["Platform×Geo×Device Bandits", "Wave Cascade + Sentinel", "ROI Throttler + Pocket CEO"],
  },
  {
    phase: "Phase-10B-Studio",
    title: "Phase 10B-Studio · Deep Studio Craft, Living Pitch Deck & Visual Academy",
    status: "completed",
    focus: "FFmpeg Auto Jump-Cut execution, 4-Frame PNG Filmstrip & Scroll-Stop Enhancer, Mid-Clip CTA Timeline, UGC 3×2×2 Studio, 6-Prop Gallery, /pitch & Training Center.",
    keyDeliverables: ["jumpCutRenderer + frameStripService", "ugc_creative_packs 3×2×2", "Auto-Growing Registry + /pitch + Academy"],
  },
  {
    phase: "Phase-10C",
    title: "Phase 10C · APEX 3 — Conversion Machines, Comment-to-DM, Watchdog & Bandits",
    status: "completed",
    focus: "Comment-to-DM & /lm Contextual Bandits, SSRF-guarded Watchdog Probe + 1-Click Auto-Heal, Full Post-Purchase Upsell + Downsell Ladders, and 7-Stage Conversion Diagnostics.",
    keyDeliverables: ["dmVariantBandit + leadMagnetBandit", "Watchdog SSRF Probe + Auto-Heal", "Upsell Ladders + Funnel Diagnostics"],
  },
  {
    phase: "Phase-10D",
    title: "Phase 10D · APEX 4 — Fleet Arbitrage, Wave Cascade Automation, ROI Margin Ledger & Pocket CEO",
    status: "completed",
    focus: "Automated Wave Cascade & Sentinel scheduler jobs, Cross-Language Geo-Arbitrage Fleet pipeline, Live APR-xxx Pocket CEO token resolution + Ops Digest, and SQLite Net Profit Margin Ledger.",
    keyDeliverables: ["wave_cascade_tick & channel_sentinel_scan", "Geo-Arbitrage Fleet + /go geo", "Pocket CEO APR tokens + Net Margin Ledger"],
  },
  {
    phase: "Phase-10E",
    title: "Phase 10E · APEX 5 — Omni-Channel 30+ Bridge, 5-Modality Atomizer, Omnibus Bus & Living Learning",
    status: "completed",
    focus: "30+ Platform Multi-Provider Bridge, 5-Modality Content Atomizer + Public RSS 2.0 Feeds, 13-Connector Omnibus Bus + Convergence + Source-ROI Pruner, Policy Radar, Intelligence Briefings & Skill-Gap Coach.",
    keyDeliverables: ["Provider Bridge + 5-Modality Atomizer + /feed/*.xml", "13-Connector Omnibus Bus + Convergence + ROI Pruner", "Policy Radar + Briefings + Skill-Gap Coach"],
  },
  {
    phase: "Phase-9C",
    title: "Phase 9C · Multi-Seat RBAC, Key Rotation & Security Hardening",
    status: "planned",
    focus: "Editor/client scoped roles, CSP/HSTS tightening, automated secret rotation, and security audit tests.",
    keyDeliverables: ["Scoped multi-seat RBAC", "Security hardening & audit suite"],
  },
];
