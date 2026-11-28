import { type FeatureRegistryEntry, type FeatureSeed, hydrateFeature } from "./types";

const OMNIBUS_LEARNING_SEEDS: FeatureSeed[] = [
  {
    id: "p10e-01",
    title: "30+ Platform Multi-Provider Distribution Bridge",
    workspace: "publish",
    workspaceLabel: "07 · Publish & Fleet",
    subView: "30+ Providers & Atomizer",
    targetSubView: "providers",
    category: "Phase 10E Omni-Distribution",
    engine: "providerBridgeService + SSRF Guard + secrets_vault",
    phaseAdded: "Phase-10E",
    visualDiagramKey: "omnibus_provider_bridge",
    summary:
      "Pluggable bridge for Postiz (30+ channels), Upload-Post (22 channels), Buffer, Post-Bridge, Ayrshare, Webhooks, Telegram, Discord, Bluesky (ATProto), Mastodon, WordPress, and Beehiiv with 2026 quota advisories & ASK-gated live dispatch.",
    monetizationAngle:
      "Distributes every winning clip across 30+ owned & social surfaces while avoiding X $0.20 URL fees and YouTube >60s Content ID blocks.",
    useCaseExamples: [
      {
        scenarioTitle: "1-Click Multi-Channel SaaS Funnel Drop",
        setup: "Save a Postiz or Bluesky provider endpoint with Vault-encrypted token and dry-run test.",
        workflow: "Preview payload + 2026 quota advisories offline, then approve the ASK gate for live multi-channel dispatch.",
        revenueOutcome: "30+ distribution touchpoints with /go & /lp links routed to reply #1 on X and native cards elsewhere.",
      },
      {
        scenarioTitle: "Owned Community & Newsletter Sync",
        setup: "Connect Telegram Channel, Discord Announcements, and Beehiiv/WordPress draft adapters.",
        workflow: "Dispatch clip teardowns simultaneously to paid/owned communities without third-party app review bottlenecks.",
        revenueOutcome: "Compounds subscriber LTV and recurring SaaS conversions outside volatile social algorithms.",
      },
    ],
    interactiveGuideSteps: [
      {
        stepIndex: 0,
        stepTitle: "Open 30+ Providers & Atomizer",
        instruction: "Navigate to Publish & Fleet -> 30+ Providers & Atomizer in Pro Studio mode.",
        expectedOutcome: "Provider Bridge table, 2026 Quota Advisories, and Vault status load cleanly.",
        targetWorkspace: "publish",
        targetSubView: "providers",
      },
      {
        stepIndex: 1,
        stepTitle: "Register Provider & Test Connection",
        instruction: "Add an HTTPS provider (e.g. Postiz or Bluesky) with encrypted Vault token and run Dry-Run Test.",
        expectedOutcome: "SSRF guard validates public HTTPS endpoint and saves masked token preview.",
        targetWorkspace: "publish",
        targetSubView: "providers",
      },
      {
        stepIndex: 2,
        stepTitle: "Preview Dry-Run vs ASK-Gated Live Dispatch",
        instruction: "Run Dry-Run Preview first, then trigger Live Dispatch to observe server-side ASK gate creation.",
        expectedOutcome: "Live external posts always require explicit human approval via approval_gates.",
        targetWorkspace: "publish",
        targetSubView: "providers",
      },
    ],
  },
  {
    id: "p10e-02",
    title: "5-Modality Content Atomizer & Public Podcast/Clip RSS Feeds",
    workspace: "publish",
    workspaceLabel: "07 · Publish & Fleet",
    subView: "30+ Providers & Atomizer",
    targetSubView: "providers",
    category: "Phase 10E Atomizer & RSS",
    engine: "atomizerService + rssFeedRoutes (/feed/podcast.xml, /feed/clips.xml)",
    phaseAdded: "Phase-10E",
    visualDiagramKey: "omnibus_atomizer_rss",
    summary:
      "Atomizes any Clip or Long-Form Blueprint into 5 ready-to-publish modalities (12 short-video platforms, 6 carousel decks, 5 owned community broadcasts, SEO blog + Quora/GBP, and micro-podcast audio) synced to strictly XML-escaped RSS 2.0 feeds.",
    monetizationAngle:
      "Turns 1 edited video into 25+ search, social, newsletter, and Apple/Spotify podcast assets pointing to canonical /lp & /go funnels.",
    useCaseExamples: [
      {
        scenarioTitle: "Video -> SEO Blog + Podcast RSS Authority Loop",
        setup: "Select a high-converting clip or 10m+ Long-Form Blueprint and attach your /lp slug.",
        workflow: "Click Atomize 5 Modalities to generate a WordPress/Ghost/Medium SEO article and publish audio to /feed/podcast.xml.",
        revenueOutcome: "Captures compounding Google & podcast search intent on autopilot at $0 marginal cost.",
      },
      {
        scenarioTitle: "Carousel & Community Drip Repurposing",
        setup: "Pick any winning short clip and run 5-Modality Atomization.",
        workflow: "Copy 4:5 Instagram/LinkedIn carousel slides and Telegram/Discord/Beehiiv community drops.",
        revenueOutcome: "Captures +81% carousel save intent and owned newsletter clicks from one production effort.",
      },
    ],
    interactiveGuideSteps: [
      {
        stepIndex: 0,
        stepTitle: "Select Clip or Blueprint",
        instruction: "Open Publish & Fleet -> 30+ Providers & Atomizer and pick an active clip.",
        expectedOutcome: "Atomizer controls and public RSS feed links appear.",
        targetWorkspace: "publish",
        targetSubView: "providers",
      },
      {
        stepIndex: 1,
        stepTitle: "Generate 5-Modality Pack",
        instruction: "Click Atomize 5 Modalities to build Video, Carousels, Community, SEO, and Audio packs.",
        expectedOutcome: "All 5 modalities render with /go & /lp CTAs and compliance notes.",
        targetWorkspace: "publish",
        targetSubView: "providers",
      },
      {
        stepIndex: 2,
        stepTitle: "Inspect Public RSS 2.0 Feeds",
        instruction: "Open /feed/podcast.xml and /feed/clips.xml to verify strict XML-escaped syndication.",
        expectedOutcome: "Valid RSS 2.0 + iTunes XML serves clips and audio briefings publicly.",
        targetWorkspace: "publish",
        targetSubView: "providers",
      },
    ],
  },
  {
    id: "p10e-03",
    title: "Resilient Multi-Source Data Bus, OPML Import & Narrative Convergence",
    workspace: "research",
    workspaceLabel: "02 · Research & Intel",
    subView: "Data Bus & Convergence",
    targetSubView: "omnibus",
    category: "Phase 10E Intelligence Bus",
    engine: "connectorsService + opmlParser + convergenceService",
    phaseAdded: "Phase-10E",
    visualDiagramKey: "omnibus_convergence_bus",
    summary:
      "13-connector zero-key intelligence bus (YouTube Atom, Google News/Trends, HN Algolia, Product Hunt, GitHub Releases, Bluesky, Wikipedia, ArXiv, Changelogs) with SSRF-safe OPML bulk import, cross-platform convergence clustering, and SaaS Launch Radar.",
    monetizationAngle:
      "Spots stories breaking across 2–3+ independent ecosystems early and spins up 20–40% recurring SaaS affiliate offers + clips in 1 click.",
    useCaseExamples: [
      {
        scenarioTitle: "Early-Mover SaaS Affiliate Launch Jacking",
        setup: "Run Omnibus Ingest Cycle across Product Hunt & GitHub Releases starter packs.",
        workflow: "Inspect SaaS Launch Radar and click Add to Affiliate Vault & Spin Up Clip.",
        revenueOutcome: "Locks in 25–30% recurring SaaS affiliate reviews before search competition saturates.",
      },
      {
        scenarioTitle: "Breakout Convergence Priority Queueing",
        setup: "Import custom niche OPML feeds and run the Convergence Engine.",
        workflow: "Filter breakout_convergence (3+ platforms) stories pushed straight into Research Signals.",
        revenueOutcome: "Focuses studio render hours strictly on topics with multi-ecosystem momentum.",
      },
    ],
    interactiveGuideSteps: [
      {
        stepIndex: 0,
        stepTitle: "Open Data Bus & Convergence",
        instruction: "Navigate to Research & Intel -> Data Bus & Convergence.",
        expectedOutcome: "Zero-key starter packs, OPML importer, and convergence clusters load.",
        targetWorkspace: "research",
        targetSubView: "omnibus",
      },
      {
        stepIndex: 1,
        stepTitle: "Run Ingest Cycle or Import OPML",
        instruction: "Click Run Ingest Cycle (Dry-Run) or paste a public HTTPS OPML pack.",
        expectedOutcome: "Items deduplicate and tag emerging_2x & breakout_convergence clusters.",
        targetWorkspace: "research",
        targetSubView: "omnibus",
      },
      {
        stepIndex: 2,
        stepTitle: "Spin Up SaaS Launch Offer & Clip",
        instruction: "Click Add to Affiliate Vault & Spin Up Clip on a Launch Radar card.",
        expectedOutcome: "Creates an evergreen_recurring offer and draft clip linked to the source.",
        targetWorkspace: "research",
        targetSubView: "omnibus",
      },
    ],
  },
  {
    id: "p10e-04",
    title: "AI Source-ROI Scorer & Zero-ROI Noise Auto-Pruner",
    workspace: "research",
    workspaceLabel: "02 · Research & Intel",
    subView: "Data Bus & Convergence",
    targetSubView: "omnibus",
    category: "Phase 10E Source ROI",
    engine: "sourceRoiService (SQLite Attribution Join)",
    phaseAdded: "Phase-10E",
    visualDiagramKey: "omnibus_source_roi",
    summary:
      "Joins ingestion_sources -> research_signals -> clips -> real attribution_events to score Revenue-Per-Signal and Clip-Conversion-Rate per feed, flagging noisy zero-ROI feeds for 1-click pruning.",
    monetizationAngle:
      "Eliminates noisy feeds that waste research attention and keeps only signal sources proven to spawn revenue-generating clips.",
    useCaseExamples: [
      {
        scenarioTitle: "Weekly Feed Hygiene & Signal-to-Cash Audit",
        setup: "Open the AI Source-ROI table after running a week of Omnibus ingest cycles.",
        workflow: "Click Pause Low-ROI Sources to deactivate feeds with zero spawned clips and $0 revenue.",
        revenueOutcome: "Raises Commander Deck signal-to-noise ratio and reduces wasted research triage time.",
      },
      {
        scenarioTitle: "Double Down on Highest $/Signal Sources",
        setup: "Sort ingestion sources by ROI Score and Revenue-Per-Signal.",
        workflow: "Add adjacent OPML feeds in the same category as your top-converting source.",
        revenueOutcome: "Compounds clip conversion rate and real attributed affiliate revenue.",
      },
    ],
    interactiveGuideSteps: [
      {
        stepIndex: 0,
        stepTitle: "Inspect Source-ROI Leaderboard",
        instruction: "Scroll to the AI Source-ROI Scorer table inside Research -> Data Bus & Convergence.",
        expectedOutcome: "Every feed displays signals ingested, clips spawned, real $, and ROI score.",
        targetWorkspace: "research",
        targetSubView: "omnibus",
      },
      {
        stepIndex: 1,
        stepTitle: "Prune Noisy Low-ROI Feeds",
        instruction: "Click Pause Low-ROI Sources to pause zero-ROI feeds.",
        expectedOutcome: "Flagged feeds switch to paused and write an immutable audit_logs entry.",
        targetWorkspace: "research",
        targetSubView: "omnibus",
      },
    ],
  },
  {
    id: "p10e-05",
    title: "Living Learning Engine: Policy Radar, Auto-Briefings & Skill-Gap Coach",
    workspace: "brain",
    workspaceLabel: "08 · AI Brain & Training",
    subView: "Policy Radar, Briefings & Coach",
    targetSubView: "learning",
    category: "Phase 10E Living Learning",
    engine: "policyRadarService + briefingDigestService + skillGapService",
    phaseAdded: "Phase-10E",
    visualDiagramKey: "living_learning_radar",
    summary:
      "Detects platform monetization/disclosure policy shifts with ASK-gated Compliance Guard patches, exports Markdown + $0 WAV Intelligence Briefings, and pinpoints the #1 live funnel bottleneck with prescribed Training Center guides & SelfMem hypotheses.",
    monetizationAngle:
      "Prevents sudden demonetization/Content ID blocks, exports daily intelligence to Obsidian/NotebookLM, and directs operator effort to the highest-leverage funnel leak.",
    useCaseExamples: [
      {
        scenarioTitle: "Zero-Demonetization Policy Patch Loop",
        setup: "Run Policy Radar Scan in AI Brain -> Policy Radar, Briefings & Coach.",
        workflow: "Inspect the proposed Compliance Pre-Flight patch and approve the ASK gate to update guard defaults + SelfMem.",
        revenueOutcome: "Prevents >60s Content ID blocks and #ad disclosure takedowns across all queued clips.",
      },
      {
        scenarioTitle: "Bottleneck-Guided Revenue Sprint",
        setup: "Review the Skill-Gap Coach 6-stage funnel readout (Hook -> Persona -> /go -> /lp -> Email -> Revenue).",
        workflow: "Click the prescribed Training Center guide and 1-click Add SelfMem Hypothesis.",
        revenueOutcome: "Fixes the exact stage leaking conversions instead of randomly tweaking thumbnails.",
      },
    ],
    interactiveGuideSteps: [
      {
        stepIndex: 0,
        stepTitle: "Open Policy Radar, Briefings & Coach",
        instruction: "Navigate to AI Brain & Training -> Policy Radar, Briefings & Coach.",
        expectedOutcome: "Policy alerts, Briefing generator, and 6-stage Skill-Gap Coach load.",
        targetWorkspace: "brain",
        targetSubView: "learning",
      },
      {
        stepIndex: 1,
        stepTitle: "Scan Policy Radar & Stage ASK Patch",
        instruction: "Click Scan Policy Radar and trigger Apply Patch to Guard on an alert.",
        expectedOutcome: "Server creates an ASK approval_gate before modifying compliance defaults.",
        targetWorkspace: "brain",
        targetSubView: "learning",
      },
      {
        stepIndex: 2,
        stepTitle: "Generate Briefing & Apply Skill-Gap Hypothesis",
        instruction: "Generate a Daily Intelligence Briefing (Markdown + $0 WAV) and click Add SelfMem Hypothesis.",
        expectedOutcome: "Exports Markdown + WAV and syncs live alerts/briefings to Training Center & /pitch.",
        targetWorkspace: "brain",
        targetSubView: "learning",
      },
    ],
  },
];

export const OMNIBUS_LEARNING_FEATURES: FeatureRegistryEntry[] =
  OMNIBUS_LEARNING_SEEDS.map(hydrateFeature);
