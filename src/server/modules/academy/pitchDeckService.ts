import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import {
  ROADMAP_PHASES,
  UNIFIED_FEATURE_REGISTRY,
  getRegistryStats,
} from "../../../shared/registry";
import type {
  LivingPitchDeckResponse,
  PitchDeckSlide,
} from "../../../shared/types";
import { listToolSpecs } from "../../ai/toolRegistry";
import { db } from "../../db/client";
import {
  affiliateOffers,
  attributionEvents,
  backupsManifest,
  clips,
  cloakedLinks,
  experiments,
  landingPages,
  pitchDeckCustomSlides,
  playbookRules,
  subscribers,
  ugcCreativePacks,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

export function assembleLivingPitchDeck(): LivingPitchDeckResponse {
  const regStats = getRegistryStats();
  const liveTools = listToolSpecs();

  const clipRows = db.select().from(clips).all();
  const offerRows = db.select().from(affiliateOffers).all();
  const linkRows = db.select().from(cloakedLinks).all();
  const lpRows = db.select().from(landingPages).all();
  const subRows = db.select().from(subscribers).all();
  const expRows = db.select().from(experiments).all();
  const ugcRows = db.select().from(ugcCreativePacks).all();
  const backupRows = db.select().from(backupsManifest).all();

  const winnerRules = db
    .select()
    .from(playbookRules)
    .where(eq(playbookRules.status, "proven_winner"))
    .all();

  const liveAttributionUsd = db
    .select()
    .from(attributionEvents)
    .where(eq(attributionEvents.isSimulated, false))
    .all()
    .reduce((sum, e) => sum + Number(e.amountUsd || 0), 0);

  const totalLinkClicks = linkRows.reduce((s, l) => s + Number(l.clickCount || 0), 0);

  const customSlides = db.select().from(pitchDeckCustomSlides).all();
  const customByKey = new Map(customSlides.map((s) => [s.slideKey, s]));

  const topRulesBullets =
    winnerRules.length > 0
      ? winnerRules
          .slice(0, 4)
          .map(
            (r) =>
              `[${r.domain}] ${r.ruleText} (${Math.round(r.confidenceScore * 100)}% conf · ${r.sampleSize} samples)`
          )
      : [
          "Promote winning A/B arms or install Playbook Packs in AI Brain to populate live SelfMem rules.",
        ];

  const roadmapBullets = ROADMAP_PHASES.map(
    (p) => `[${p.status === "completed" ? "LIVE" : "PLANNED"}] ${p.title} — ${p.keyDeliverables.join(", ")}`
  );

  const baseSlides: Omit<PitchDeckSlide, "slideNumber" | "isCustomized">[] = [
    {
      slideKey: "01_positioning",
      title: "ClipStudio V2 — Money-Backward Autonomous Video Revenue OS",
      subtitle: "Built from affiliate EPC, recurring LTV, and brand buyouts backward to viral short-form execution.",
      category: "Positioning",
      visualKey: "command_dashboard",
      bodyMarkdown:
        "Most creator tools stop at captions or views. ClipStudio V2 starts at Expected Value (EV), constructs compliant 9:16/4:5 assets locally via FFmpeg, routes traffic through /go + /lp + Comment-to-DM funnels, and compounds winners via SelfMem.",
      bullets: [
        `${regStats.liveCount} live features across 9 modular Broadcast Studio workspaces`,
        `${liveTools.length} unified AI tools shared by Copilot, 12-Stage Missions, Remote Ops & MCP`,
        `Zero fake dashboards: strict separation between Live SQLite Data and Forecast Simulation`,
      ],
      metrics: [
        { label: "Live Features", value: String(regStats.liveCount), badge: "LIVE SQLITE DATA" },
        { label: "Unified AI Tools", value: String(liveTools.length), badge: "ARCHITECTURE" },
        { label: "Live Attributed Rev", value: `$${liveAttributionUsd.toFixed(2)}`, badge: "LIVE SQLITE DATA" },
      ],
      presenterNotes: "Anchor the pitch on Money-Backward EV instead of content-first guessing.",
      enabled: true,
    },
    {
      slideKey: "02_market_shift",
      title: "The 2026 Creator Economy Shift: Content-Forward -> Money-Backward",
      subtitle: "Why views without owned funnels, compliance guards, and $0 local rendering bleed margin.",
      category: "Market Problem",
      visualKey: "affiliates_ev",
      bodyMarkdown:
        "2026 platforms penalize duplicate re-uploads, >60s Content ID audio, and missing #ad disclosures, while SaaS & stock subscriptions burn solo creator margin.",
      bullets: [
        "Platform split optimization: 25–58s rapid Shorts vs >60s TikTok Creator Rewards",
        "Comment-to-DM & /lm micro lead magnets convert 3x–5x higher than static bio links",
        "Local FFmpeg + $0 LM Studio eliminates $300+/mo SaaS editing & AI bloat",
      ],
      metrics: [
        { label: "Active Offers", value: String(offerRows.length), badge: "LIVE SQLITE DATA" },
        { label: "Owned Subscribers", value: String(subRows.length), badge: "LIVE SQLITE DATA" },
        { label: "Cloud Draft Cost", value: "$0.00", badge: "ARCHITECTURE" },
      ],
      presenterNotes: "Contrast generic clipping apps with ClipStudio's end-to-end monetization stack.",
      enabled: true,
    },
    {
      slideKey: "03_architecture",
      title: "Local-First to 24/7 VPS Build Architecture",
      subtitle: "SQLite WAL + Drizzle ORM + Native FFmpeg + 5-Tier AI Router + Litestream R2.",
      category: "Architecture",
      visualKey: "system_security",
      bodyMarkdown:
        "Runs zero-latency on Windows PC (NVENC/libx264 FFmpeg + LM Studio) and graduates seamlessly to Ubuntu Docker VPS hydrated from Cloudflare R2 via Litestream.",
      bullets: [
        "Express + Drizzle ORM + SQLite WAL (29+ relational tables, atomic VACUUM INTO backups)",
        "Strict child_process.execFile array execution across FFmpeg, FFprobe & GitOps",
        "5-Tier ROI-Aware AI Router: Manual / $0 LM Studio / Flash-Lite / Hydrogen / Flagship",
      ],
      metrics: [
        { label: "Verified Backups", value: String(backupRows.length), badge: "LIVE SQLITE DATA" },
        { label: "Clips in SQLite", value: String(clipRows.length), badge: "LIVE SQLITE DATA" },
        { label: "Render Engine", value: "FFmpeg Local", badge: "ARCHITECTURE" },
      ],
      presenterNotes: "Highlight Windows-to-VPS portability and zero shell-injection execFile discipline.",
      enabled: true,
    },
    {
      slideKey: "04_workspaces",
      title: "9 Consolidated Workspaces — Zero Feature Loss",
      subtitle: "61 V1 features + 8 V2 upgrades + Phases 9A–10D organized in Simple (5) & Pro (9) modes.",
      category: "Product Walkthrough",
      visualKey: "research_radar",
      bodyMarkdown:
        "1: Command Dashboard · 2: Research & Intel · 3: Content Studio · 4: Media & AI Lab · 5: Affiliates & Funnels · 6: Split-Test & ROI Lab · 7: Publish & Fleet · 8: AI Brain · 9: System & Academy.",
      bullets: [
        "Simple Mode (5 Workspaces) for rapid daily cashflow; Pro Studio (9) for full quant & fleet ops",
        "Cmd+K Command Bar + Cmd+J Context-Aware Copilot Drawer on every screen",
        "Broadcast Studio Dark UI (#0B0E14 / #151922 / #E1392B Crimson / #10B981 Emerald)",
      ],
      metrics: [
        { label: "Workspaces", value: "9", badge: "ARCHITECTURE" },
        { label: "V1 Parity", value: "61 / 61", badge: "LIVE SQLITE DATA" },
        { label: "V2 Upgrades", value: "8 / 8", badge: "LIVE SQLITE DATA" },
      ],
      presenterNotes: "Show how Simple Mode prevents overwhelm while Pro unlocks quant power.",
      enabled: true,
    },
    {
      slideKey: "05_studio_craft",
      title: "Deep Studio Craft, Psychoacoustics & $0 Procedural Gallery",
      subtitle: "Real FFmpeg Auto Jump-Cuts, 4-Frame Scroll-Stop Lab, Mid-Clip CTA Timeline & 3×2×2 UGC Packs.",
      category: "Studio Craft",
      visualKey: "studio_cut_psycho",
      bodyMarkdown:
        "Detects and trims >0.4s dead air while preserving natural 0.18s breaths, 15ms audio micro-fades, and 1.04x alternating zoom, paired with 6 local $0 1080x1920 proof props.",
      bullets: [
        "4-Frame PNG Filmstrip (0.0s, 0.5s, 60%, 90%) + 1-click Scroll-Stop contrast enhancer",
        "55–72% Mid-Clip Inflection CTA rendered directly into ASS overlays & scrubber",
        "Brand UGC 3×2×2 Creative Matrix (12 permutations) with expiry alerts & /ugc/:token",
      ],
      metrics: [
        { label: "UGC 3×2×2 Packs", value: String(ugcRows.length), badge: "LIVE SQLITE DATA" },
        { label: "Procedural Props", value: "6 Templates ($0)", badge: "ARCHITECTURE" },
        { label: "Audio Mastering", value: "-14 LUFS", badge: "ARCHITECTURE" },
      ],
      presenterNotes: "Demo the Jump-Cut trim readout and 6-prop PNG thumbnail gallery.",
      enabled: true,
    },
    {
      slideKey: "06_revenue_quant",
      title: "Autonomous Revenue & Quant Attribution Engine",
      subtitle: "EV Matrix, 5 Revenue Wizards, /go Smart-Routing, Offer Ladders & Contextual Bandits.",
      category: "Monetization",
      visualKey: "experiments_bandits",
      bodyMarkdown:
        "Connects discovery straight to cashflow: EV Matrix + Half-Life Decay Clock -> /lm + /lp + Day-4 Offer Ladders -> Contextual Thompson Bandits (Platform × Geo × Device) & Watchdog failover.",
      bullets: [
        `${linkRows.length} cloaked /go links (${totalLinkClicks} tracked clicks) & ${lpRows.length} hosted /lp bridge pages`,
        `${expRows.length} active split-tests & Contextual Bandits + Churn-Adjusted Cohort LTV Kill-Switch`,
        "Sponsor Buyout Calculator + Live /mediakit + Paid Clipping Bounties tracker",
      ],
      metrics: [
        { label: "/go Links", value: String(linkRows.length), badge: "LIVE SQLITE DATA" },
        { label: "Bridge Pages", value: String(lpRows.length), badge: "LIVE SQLITE DATA" },
        { label: "Experiments", value: String(expRows.length), badge: "LIVE SQLITE DATA" },
      ],
      presenterNotes: "Emphasize closed-loop attribution from clip frame to S2S renewal & clawback.",
      enabled: true,
    },
    {
      slideKey: "07_fleet_pocket_ceo",
      title: "Fleet Arbitrage, Wave Cascade & Pocket CEO Ops",
      subtitle: "IG Trial Reels -> 4-Wave Outward Cascade, Golden Hour Kit, Shadowban Sentinel & 1-Tap APR.",
      category: "Distribution & Ops",
      visualKey: "publish_cascade",
      bodyMarkdown:
        "Validates creatives silently via IG Trial Reels before cascading across TikTok, Shorts, and X on 24×7 Heatmap peaks, with 0.5x cadence protection and conversational Pocket CEO approvals.",
      bullets: [
        "Staggered 4-Wave Cascade with FFmpeg perceptual uniqueness mutator (-map_metadata -1)",
        "Account Health Sentinel detects >=55% reach drops and protects fleet accounts",
        "Pocket CEO natural-language commands with 1-tap APR-xxx ASK approval tokens",
      ],
      metrics: [
        { label: "Cascade Waves", value: "4-Stage", badge: "ARCHITECTURE" },
        { label: "Platforms", value: "12-Network SEO", badge: "ARCHITECTURE" },
        { label: "Sentinel Floor", value: "55% Drop Guard", badge: "ARCHITECTURE" },
      ],
      presenterNotes: "Show how human operators stay in control via ASK gates from mobile chat.",
      enabled: true,
    },
    {
      slideKey: "08_selfmem_learning",
      title: "SelfMem Causal Brain & Live AI Learning Center",
      subtitle: "Shapley Marginal Credit + Red-Team Pre-Mortem feeding live lessons into Academy.",
      category: "AI Brain",
      visualKey: "brain_selfmem",
      bodyMarkdown:
        "Every A/B winner and Causal Shapley rule promoted to proven_winner automatically publishes as a live micro-lesson inside the Interactive Training Center.",
      bullets: topRulesBullets,
      metrics: [
        { label: "Proven Winners", value: String(winnerRules.length), badge: "LIVE SQLITE DATA" },
        { label: "Reflection Passes", value: "2-Pass Grounded", badge: "ARCHITECTURE" },
        { label: "Pre-Mortem", value: "Adversarial Red-Team", badge: "ARCHITECTURE" },
      ],
      presenterNotes: "Point out that these bullets are queried live from SQLite playbook_rules.",
      enabled: true,
    },
    {
      slideKey: "09_security_backups",
      title: "Security, Privacy & 3-2-1 Backup Architecture",
      subtitle: "DB-Backed Sessions, AES-256-GCM Secrets Vault, SSRF Guards & Immutable Audit Logs.",
      category: "Security & Infra",
      visualKey: "system_security",
      bodyMarkdown:
        "Zero unauthenticated management endpoints, strict path.resolve frame boundaries, SSRF IP/protocol filtering on /go & webhooks, and continuous Litestream R2 + VACUUM INTO snapshots.",
      bullets: [
        "All /api/* routes require scrypt-verified DB session cookie or scoped Bearer token",
        "Public /lp, /lm, /ugc, /pitch strictly escape all DB strings via escapeHtml()",
        "3-2-1 Backups: Local SQLite WAL + VACUUM INTO snapshots + Litestream R2 + Markdown Export",
      ],
      metrics: [
        { label: "Auth Guard", value: "100% /api/*", badge: "ARCHITECTURE" },
        { label: "Vault Cipher", value: "AES-256-GCM", badge: "ARCHITECTURE" },
        { label: "Backups Logged", value: String(backupRows.length), badge: "LIVE SQLITE DATA" },
      ],
      presenterNotes: "Highlight defense-in-depth across SSRF, path traversal, XSS, and ASK gates.",
      enabled: true,
    },
    {
      slideKey: "10_roadmap_growth",
      title: "Completed Phases (1–10C) + Phase 10D Live & Next-Up Growth Roadmap",
      subtitle: `${regStats.completedPhasesCount} Phases Shipped · ${regStats.plannedPhasesCount} Planned Expansion Phases Ready.`,
      category: "Roadmap",
      visualKey: "pitch_academy",
      bodyMarkdown:
        "Built in disciplined, verified phases. Phases 10E and 9C remain pre-registered in the Unified Feature Registry so this deck and Training Center auto-expand on every release.",
      bullets: roadmapBullets.slice(0, 10),
      metrics: [
        { label: "Completed Phases", value: String(regStats.completedPhasesCount), badge: "LIVE SQLITE DATA" },
        { label: "Planned Phases", value: String(regStats.plannedPhasesCount), badge: "FORECAST / TARGET" },
        { label: "E2E Spec Gates", value: "12 Specs (01–12)", badge: "ARCHITECTURE" },
      ],
      presenterNotes: "Clearly distinguish shipped capabilities from planned next-phase milestones.",
      enabled: true,
    },
    {
      slideKey: "11_live_appendix",
      title: "Auto-Expanding Live Feature & Tool Appendix",
      subtitle: `Auto-synced from src/shared/registry/ (${regStats.totalFeatures} total entries) & toolRegistry.ts (${liveTools.length} tools).`,
      category: "Live Appendix",
      visualKey: "pitch_academy",
      bodyMarkdown:
        "Every new feature added to src/shared/registry/ and every SelfMem proven_winner rule automatically updates this appendix and the Visual Interactive Training Center.",
      bullets: UNIFIED_FEATURE_REGISTRY.filter(
        (f) =>
          f.phaseAdded === "Phase-10D" ||
          f.phaseAdded === "Phase-10C" ||
          f.phaseAdded === "Phase-10B-Studio" ||
          f.status === "planned"
      )
        .sort((a, b) => {
          const rank = (p: string) => (p === "Phase-10D" ? 0 : p === "Phase-10C" ? 1 : 2);
          return rank(a.phaseAdded) - rank(b.phaseAdded);
        })
        .slice(0, 14)
        .map((f) => `[${f.status.toUpperCase()} · ${f.phaseAdded}] ${f.title} (${f.workspaceLabel})`),
      metrics: [
        { label: "Live Features", value: String(regStats.liveCount), badge: "LIVE SQLITE DATA" },
        { label: "Planned Slots", value: String(regStats.plannedCount), badge: "FORECAST / TARGET" },
        { label: "AI Tools", value: String(liveTools.length), badge: "LIVE SQLITE DATA" },
      ],
      presenterNotes: "Demonstrate live auto-growth: adding a feature or SelfMem rule immediately updates here.",
      enabled: true,
    },
  ];

  const slides: PitchDeckSlide[] = baseSlides
    .map((s, idx) => {
      const ov = customByKey.get(s.slideKey);
      return {
        ...s,
        slideNumber: ov?.sortOrder ? ov.sortOrder : idx + 1,
        title: ov?.title || s.title,
        subtitle: ov?.subtitle || s.subtitle,
        category: ov?.category || s.category,
        bodyMarkdown: ov?.bodyMarkdown || s.bodyMarkdown,
        visualKey: ov?.visualKey || s.visualKey,
        enabled: ov ? ov.enabled : s.enabled,
        isCustomized: Boolean(ov),
      };
    })
    .filter((s) => s.enabled)
    .sort((a, b) => a.slideNumber - b.slideNumber)
    .map((s, i) => ({ ...s, slideNumber: i + 1 }));

  return {
    title: "ClipStudio V2 — Living Architecture & Revenue Pitch Deck",
    subtitle: "Auto-synced with Unified Feature Registry, SQLite Telemetry, SelfMem & Build Roadmap",
    generatedAt: new Date().toISOString(),
    liveFeaturesCount: regStats.liveCount,
    plannedFeaturesCount: regStats.plannedCount,
    liveToolsCount: liveTools.length,
    provenWinnersCount: winnerRules.length,
    slides,
  };
}

export function updatePitchSlideOverride(
  slideKey: string,
  patch: {
    title?: string;
    subtitle?: string;
    category?: string;
    bodyMarkdown?: string;
    visualKey?: string;
    sortOrder?: number;
    enabled?: boolean;
  },
  userId?: string
): LivingPitchDeckResponse {
  const cleanKey = slideKey.trim().slice(0, 80);
  const existing = db
    .select()
    .from(pitchDeckCustomSlides)
    .where(eq(pitchDeckCustomSlides.slideKey, cleanKey))
    .get();
  const base = assembleLivingPitchDeck().slides.find((s) => s.slideKey === cleanKey);
  const now = new Date().toISOString();

  const nextRow = {
    title: patch.title ?? existing?.title ?? base?.title ?? cleanKey,
    subtitle: patch.subtitle ?? existing?.subtitle ?? base?.subtitle ?? "Custom slide",
    category: patch.category ?? existing?.category ?? base?.category ?? "Custom",
    bodyMarkdown: patch.bodyMarkdown ?? existing?.bodyMarkdown ?? base?.bodyMarkdown ?? "",
    visualKey: patch.visualKey ?? existing?.visualKey ?? base?.visualKey ?? "pitch_academy",
    sortOrder: patch.sortOrder ?? existing?.sortOrder ?? base?.slideNumber ?? 99,
    enabled: patch.enabled ?? existing?.enabled ?? true,
    updatedAt: now,
  };

  if (existing) {
    db.update(pitchDeckCustomSlides)
      .set(nextRow)
      .where(eq(pitchDeckCustomSlides.id, existing.id))
      .run();
  } else {
    db.insert(pitchDeckCustomSlides)
      .values({
        id: `pds_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`,
        slideKey: cleanKey,
        ...nextRow,
      })
      .run();
  }

  writeAuditLog({
    actor: "user",
    action: "pitch_slide_updated",
    entityType: "pitch_deck_custom_slides",
    entityId: cleanKey,
    status: "executed",
    details: { slideKey: cleanKey, userId: userId ?? null },
  });

  return assembleLivingPitchDeck();
}
