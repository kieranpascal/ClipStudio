import type { VisualDiagramKey } from "./types";

const DIAGRAM_META: Record<
  VisualDiagramKey,
  { badge: string; title: string; accent: string; nodes: [string, string, string]; kpi: string }
> = {
  command_dashboard: {
    badge: "01 · COMMAND DECK",
    title: "5-Lens Live Telemetry & Morning CEO Briefing",
    accent: "#E1392B",
    nodes: ["SQLite WAL Telemetry", "ASK Gate Inbox", "$/hr Capital Allocator"],
    kpi: "60s Executive Pulse · Live vs Forecast",
  },
  research_radar: {
    badge: "02 · RESEARCH & INTEL",
    title: "TrendPulse, Rival X-Ray & Cross-Niche Format DNA",
    accent: "#38BDF8",
    nodes: ["Outlier & Gap Scan", "Rival X-Ray (DM/SaaS)", "Cross-Niche DNA Port"],
    kpi: "Novelty Score + Half-Life Decay Clock",
  },
  studio_cut_psycho: {
    badge: "03 · DEEP STUDIO CRAFT",
    title: "FFmpeg Auto Jump-Cut, 4-Frame Lab & Mid-Clip CTA",
    accent: "#E1392B",
    nodes: ["silencedetect (>0.4s)", "0.18s Breath + 1.04x Zoom", "55–72% Mid-Clip CTA"],
    kpi: "Local FFmpeg MP4 + 4 PNG Scroll-Stop Frames",
  },
  ugc_matrix: {
    badge: "03 · UGC MATRIX STUDIO",
    title: "Brand UGC 3×2×2 Ad Pack & Usage Rights Tracker",
    accent: "#10B981",
    nodes: ["3 Scroll-Stop Hooks", "2 Proof Bodies", "2 Direct-Response CTAs"],
    kpi: "12 Modular Permutations · /ugc/:token",
  },
  media_ai_lab: {
    badge: "04 · $0 MEDIA & AI LAB",
    title: "6-Prop Procedural Hook Gallery & -14 LUFS DSP",
    accent: "#F59E0B",
    nodes: ["6 Procedural Props ($0)", "PNG Poster Gallery", "1-Click Clip Cue Inject"],
    kpi: "1080×1920 MP4 + PNG Thumbnails ($0 Cloud)",
  },
  affiliates_ev: {
    badge: "05 · EV & OFFER LADDERS",
    title: "Money-Backward EV Matrix, Bounties & Day-4 Downsells",
    accent: "#10B981",
    nodes: ["EV = P(Dist)×Views×LTV", "Day-4 Downsell Pivot", "Sponsor Buyout Floor"],
    kpi: "Recurring MRR + Clipping Bounties + Media Kit",
  },
  funnels_dm: {
    badge: "05 · DM & BRIDGE FUNNELS",
    title: "Comment-to-DM Triggers, /lm Magnets & /go Smart Routing",
    accent: "#38BDF8",
    nodes: ["Keyword DM Trigger", "/lm Printable + /lp Opt-In", "Geo/Device /go Failover"],
    kpi: "Watchdog Leak Guard + Sandbox Drip",
  },
  experiments_bandits: {
    badge: "06 · QUANT & BANDIT LAB",
    title: "Contextual Thompson Bandits & Churn-Adjusted LTV",
    accent: "#A855F7",
    nodes: ["Platform×Geo×Device", "Beta(a,b) Traffic Shift", "Kill-Switch Holdout"],
    kpi: "Immutable Attribution Sankey + 24×7 Heatmap",
  },
  publish_cascade: {
    badge: "07 · WAVE CASCADE FLEET",
    title: "Staggered 4-Wave Cascade, Golden Hour & Sentinel",
    accent: "#F59E0B",
    nodes: ["Wave 1 IG Trial Reel", "Perceptual Mutator", "0.5x Shadowban Sentinel"],
    kpi: "ASA/FTC Disclosure + 12-Platform Expansion",
  },
  brain_selfmem: {
    badge: "08 · SELFMEM & RED-TEAM",
    title: "Causal Shapley Credit, Red-Team & 12-Stage Missions",
    accent: "#E1392B",
    nodes: ["Shapley Rule Credit", "Red-Team Pre-Mortem", "Auto-Promoted Playbook"],
    kpi: "Feeds Live Lessons to AI Learning Center",
  },
  system_security: {
    badge: "09 · INFRA, VAULT & POCKET CEO",
    title: "ROI Compute Throttler, Pocket CEO & 3-2-1 Backups",
    accent: "#10B981",
    nodes: ["$0 LM Studio Throttler", "1-Tap APR-xxx Pocket CEO", "VACUUM + Litestream R2"],
    kpi: "AES-256-GCM Vault + >=24 MCP Tools",
  },
  pitch_academy: {
    badge: "09 · LIVING PITCH & ACADEMY",
    title: "Auto-Growing Interactive Training Center & /pitch Deck",
    accent: "#E1392B",
    nodes: ["Unified Feature Registry", "SQLite Step Mastery", "Live /pitch + SelfMem Feed"],
    kpi: "Auto-Expands With Every Phase & AI Rule",
  },
  dm_bandit_lm: {
    badge: "10C · DM & /LM BANDITS",
    title: "Comment-to-DM Multi-Variant & /lm Split-Test Bandits",
    accent: "#38BDF8",
    nodes: ["Platform×Geo×Device", "Beta(a,b) DM Script", "/lm -> /go Attribution Lift"],
    kpi: "Contextual DM Reply Routing + Split-Test Lift",
  },
  watchdog_autoheal: {
    badge: "10C · WATCHDOG AUTO-HEAL",
    title: "SSRF-Guarded Destination Probe & 1-Click Auto-Heal",
    accent: "#E1392B",
    nodes: ["Strict Public URL Probe", "watchdog_probe_logs", "Highest-EPC Fallback Switch"],
    kpi: "Zero Revenue Leaks · ASK-Gated Autonomous Heal",
  },
  upsell_funnel_diag: {
    badge: "10C · UPSELL & DIAGNOSTICS",
    title: "Post-Purchase Upsell Ladder & 7-Stage Funnel Audit",
    accent: "#10B981",
    nodes: ["S2S / Coupon Conversion", "Upsell + Day-4 Downsell", "7-Stage Drop-Off Fixes"],
    kpi: "Closed-Loop Upsell Recovery + Actionable Fix Buttons",
  },
  wave_sentinel_auto: {
    badge: "10D · CASCADE & SENTINEL JOBS",
    title: "Scheduled Wave Cascade Tick & Shadowban Sentinel",
    accent: "#F59E0B",
    nodes: ["wave_cascade_tick Job", "Perceptual Mutator + Heatmap", "0.5x Sentinel Auto-Pause"],
    kpi: "Recurring SQLite Automation · ASK-Gated Live Publish",
  },
  geo_fleet_arbitrage: {
    badge: "10D · GEO-ARBITRAGE FLEET",
    title: "Cross-Language Geo-Arbitrage Fleet Pipeline",
    accent: "#38BDF8",
    nodes: ["DE/FR/ES/JP/BR/GB/US Clone", "Regional Fleet + /go Geo", "ASK-Gated Wave Cascade"],
    kpi: "Phase 9B.5 Resurrection -> 12-Locale CPM Arbitrage",
  },
  pocket_ceo_tokens: {
    badge: "10D · POCKET CEO TOKENS",
    title: "Live APR-xxx 1-Tap Token Loop & Ops Digest Dispatch",
    accent: "#E1392B",
    nodes: ["pocket_ceo_approval_tokens", "24h TTL + Replay Guard", "SSRF Discord/TG Digest"],
    kpi: "Live approval_gates Execution · Dry-Run + ASK Safe",
  },
  net_margin_ledger: {
    badge: "10D · NET MARGIN LEDGER",
    title: "Per-Clip & Per-Mission Net Profit Margin Ledger",
    accent: "#10B981",
    nodes: ["Real Attribution Revenue", "- Compute & Media Spend", "ROI Throttler Savings"],
    kpi: "Live SQLite Profit Math · Per-Clip & Per-Mission P&L",
  },
  omnibus_provider_bridge: {
    badge: "10E · 30+ PROVIDER BRIDGE",
    title: "Postiz, Upload-Post, Buffer & Native Bridges",
    accent: "#E1392B",
    nodes: ["SSRF-Safe HTTPS + Vault", "2026 Quota Advisories", "ASK-Gated Live Dispatch"],
    kpi: "12 Pluggable Adapters · 30+ Channels · Zero Plaintext Keys",
  },
  omnibus_atomizer_rss: {
    badge: "10E · 5-MODALITY ATOMIZER & RSS",
    title: "12 Video + 6 Carousels + Community + SEO + Podcast RSS",
    accent: "#38BDF8",
    nodes: ["1 Clip -> 5 Modalities", "SEO Blog + /lp Canonical", "/feed/podcast.xml + clips.xml"],
    kpi: "Strictly XML-Escaped RSS 2.0 + iTunes Syndication",
  },
  omnibus_convergence_bus: {
    badge: "10E · MULTI-SOURCE CONVERGENCE",
    title: "13-Connector Data Bus & Breakout Convergence Radar",
    accent: "#10B981",
    nodes: ["OPML + Zero-Key Packs", "emerging_2x / breakout_3x", "SaaS Launch -> 1-Click Clip"],
    kpi: "Cross-Ecosystem Dedupe · Feed EV Matrix & Affiliate Vault",
  },
  omnibus_source_roi: {
    badge: "10E · AI SOURCE-ROI PRUNER",
    title: "Revenue-Per-Signal Scorer & Noise Auto-Pruner",
    accent: "#F59E0B",
    nodes: ["Sources -> Signals -> Clips", "attribution_events Join", "1-Click Pause Zero-ROI Feeds"],
    kpi: "Eliminates Noisy Feeds · Focuses Compute on High-ROI Sources",
  },
  living_learning_radar: {
    badge: "10E · LIVING LEARNING ENGINE",
    title: "Policy Radar, Auto-Briefings & Skill-Gap Coach",
    accent: "#A855F7",
    nodes: ["ASK Compliance Guard Patch", "Markdown + $0 Audio Digest", "Funnel Bottleneck -> Guide"],
    kpi: "Auto-Syncs Directly to Living /pitch & Training Center",
  },
};

export function renderVisualDiagramSvg(key: VisualDiagramKey): string {
  const m = DIAGRAM_META[key] || DIAGRAM_META.command_dashboard;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 240" width="640" height="240" role="img" aria-label="${m.title}">
  <rect width="640" height="240" rx="6" fill="#0B0E14"/>
  <rect x="12" y="12" width="616" height="216" rx="4" fill="#151922" stroke="#252C3B" stroke-width="1.5"/>
  <rect x="12" y="12" width="616" height="4" fill="${m.accent}"/>
  <text x="28" y="42" fill="${m.accent}" font-family="monospace" font-size="11" font-weight="700" letter-spacing="1">${m.badge}</text>
  <text x="28" y="68" fill="#F8FAFC" font-family="sans-serif" font-size="17" font-weight="700">${m.title}</text>
  <rect x="28" y="92" width="176" height="74" rx="4" fill="#0E1117" stroke="#252C3B"/>
  <text x="40" y="114" fill="#94A3B8" font-family="monospace" font-size="10">STAGE 01</text>
  <text x="40" y="138" fill="#F8FAFC" font-family="sans-serif" font-size="12" font-weight="600">${m.nodes[0]}</text>
  <path d="M208 129 L228 129" stroke="${m.accent}" stroke-width="2" marker-end="url(#arr)"/>
  <rect x="232" y="92" width="176" height="74" rx="4" fill="#0E1117" stroke="${m.accent}" stroke-opacity="0.7"/>
  <text x="244" y="114" fill="${m.accent}" font-family="monospace" font-size="10">ENGINE</text>
  <text x="244" y="138" fill="#F8FAFC" font-family="sans-serif" font-size="12" font-weight="600">${m.nodes[1]}</text>
  <path d="M412 129 L432 129" stroke="#10B981" stroke-width="2"/>
  <rect x="436" y="92" width="176" height="74" rx="4" fill="#0E1117" stroke="#10B981" stroke-opacity="0.6"/>
  <text x="448" y="114" fill="#10B981" font-family="monospace" font-size="10">REVENUE / OUTCOME</text>
  <text x="448" y="138" fill="#F8FAFC" font-family="sans-serif" font-size="12" font-weight="600">${m.nodes[2]}</text>
  <rect x="28" y="182" width="584" height="30" rx="3" fill="#0B0E14" stroke="#252C3B"/>
  <circle cx="44" cy="197" r="4" fill="#10B981"/>
  <text x="58" y="201" fill="#CBD5E1" font-family="monospace" font-size="11">${m.kpi}</text>
</svg>`;
}

export function getVisualDiagramDataUri(key: VisualDiagramKey): string {
  const svg = renderVisualDiagramSvg(key);
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
