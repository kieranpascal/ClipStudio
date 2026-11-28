import { UNIFIED_FEATURE_REGISTRY } from "../../../shared/registry";
import type { PitchDeckSlide } from "../../../shared/types";
import { db } from "../../db/client";
import {
  distributionProviders,
  ingestionSources,
  intelligenceBriefings,
  narrativeClusters,
  policyRadarAlerts,
} from "../../db/schema";

export function buildOmnibusLearningPitchSlide(): Omit<PitchDeckSlide, "slideNumber" | "isCustomized"> {
  const providersCount = db.select({ id: distributionProviders.id }).from(distributionProviders).all().length;
  const sourcesCount = db.select({ id: ingestionSources.id }).from(ingestionSources).all().length;
  const clusters = db.select().from(narrativeClusters).all();
  const breakoutCount = clusters.filter((c) => c.convergenceBadge === "breakout_convergence").length;
  const alerts = db.select().from(policyRadarAlerts).all();
  const briefings = db.select().from(intelligenceBriefings).all();
  const latestBrief = briefings[briefings.length - 1];

  const bullets: string[] = [
    `30+ Platform Bridge & 5-Modality Atomizer synced to public /feed/podcast.xml & /feed/clips.xml`,
    `${sourcesCount} multi-source intelligence connectors (${breakoutCount} breakout convergence cluster(s)) + Source-ROI Pruner`,
    ...alerts
      .slice(0, 2)
      .map((a) => `[POLICY RADAR · ${a.severity.toUpperCase()}] ${a.platform}: ${a.title} (${a.status})`),
    latestBrief
      ? `[LATEST BRIEFING] ${latestBrief.title} -> ${latestBrief.exportPath}`
      : "Run Intelligence Briefing generator in AI Brain to sync daily Markdown + $0 WAV digests.",
  ];

  return {
    slideKey: "09b_omnibus_learning",
    title: "Phase 10E · Omni-Channel 30+ Bridge, Omnibus Bus & Living Learning",
    subtitle: "5-Modality Atomization, Public RSS 2.0, Narrative Convergence, Policy Radar & Skill-Gap Coach.",
    category: "Omni-Distribution & Learning",
    visualKey: "omnibus_provider_bridge",
    bodyMarkdown:
      "Every winning clip atomizes into 12 short-video formats, 6 carousel decks, 5 community broadcasts, SEO blog + Quora/GBP briefs, and Podcast RSS while Policy Radar & Skill-Gap Coach continuously adapt compliance & SelfMem.",
    bullets,
    metrics: [
      { label: "Providers / Sources", value: `${providersCount} / ${sourcesCount}`, badge: "LIVE SQLITE DATA" },
      { label: "Policy Radar Alerts", value: String(alerts.length), badge: "LIVE SQLITE DATA" },
      { label: "Intel Briefings", value: String(briefings.length), badge: "LIVE SQLITE DATA" },
    ],
    presenterNotes: "Policy Radar alerts and Intelligence Briefings sync live into this slide and Workspace 9.",
    enabled: true,
  };
}

export function buildLiveLearningAppendixBullets(): string[] {
  const rank = (p: string) =>
    p === "Phase-10E" ? 0 : p === "Phase-10D" ? 1 : p === "Phase-10C" ? 2 : 3;

  return UNIFIED_FEATURE_REGISTRY.filter(
    (f) =>
      f.phaseAdded === "Phase-10E" ||
      f.phaseAdded === "Phase-10D" ||
      f.phaseAdded === "Phase-10C" ||
      f.phaseAdded === "Phase-10B-Studio" ||
      f.status === "planned"
  )
    .sort((a, b) => rank(a.phaseAdded) - rank(b.phaseAdded))
    .slice(0, 22)
    .map((f) => `[${f.status.toUpperCase()} · ${f.phaseAdded}] ${f.title} (${f.workspaceLabel})`);
}
