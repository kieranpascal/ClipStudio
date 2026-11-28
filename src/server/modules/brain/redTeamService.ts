import { eq } from "drizzle-orm";
import type {
  AuditActor,
  RedTeamFailureMode,
  RedTeamPreMortemResult,
} from "../../../shared/types";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import { clips, missions } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { extractLooseJson } from "../research/helpers";
import { computeEvMatrix } from "../revenue/evMatrixService";

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export async function runRedTeamPreMortem(
  input: {
    missionId?: string;
    clipId?: string;
    draftBrief?: string;
    niche?: string;
    platform?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<RedTeamPreMortemResult> {
  const missionRow = input.missionId
    ? db.select().from(missions).where(eq(missions.id, input.missionId)).get()
    : undefined;
  const targetClipId = input.clipId || missionRow?.activeClipId || undefined;
  const clipRow = targetClipId
    ? db.select().from(clips).where(eq(clips.id, targetClipId)).get()
    : undefined;

  const niche = input.niche || clipRow?.niche || missionRow?.nicheFocus || "tech-ai";
  const platform = input.platform || clipRow?.sourcePlatform || "YouTube Shorts";
  const brief =
    input.draftBrief ||
    missionRow?.prompt ||
    (clipRow ? `${clipRow.title}\n${clipRow.transcript || ""}` : "Short-form affiliate clip brief");
  const targetLabel = clipRow?.title || missionRow?.prompt.slice(0, 64) || brief.slice(0, 64);

  const evPlays = computeEvMatrix({ niche, limit: 3 }).plays;
  const topDecayPlay = evPlays[0];

  const hasDisclosure = /#ad|affiliate|paid partnership|disclosure/i.test(
    `${brief} ${clipRow?.transcript || ""} ${JSON.stringify(clipRow?.layoutJson || {})}`
  );
  const hasCtaBridge = /\/go\/|\/lp\/|comment|link|dm/i.test(
    `${brief} ${clipRow?.transcript || ""} ${JSON.stringify(clipRow?.seoJson || {})}`
  );
  const hookWords = String(
    (clipRow?.layoutJson as Record<string, unknown> | null)?.hookBannerText || brief.split("\n")[0] || ""
  )
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const fallbackModes: RedTeamFailureMode[] = [
    {
      id: "rt_retention",
      category: "retention_cliff",
      severity: hookWords > 8 ? "crimson" : "amber",
      title: "0–3s Scroll-Past & Mid-Clip Retention Cliff",
      critique:
        hookWords > 8
          ? `Opening banner/hook is ${hookWords} words — too dense for mobile thumbs; viewers swipe before payoff.`
          : "Cold open risks generic setup if visual proof does not appear in frame 1 (0.0–1.5s).",
      preMortemFix:
        "Compress hook banner to <= 5 punchy words and insert a pattern-interrupt proof frame at t=0.0s and t=12s.",
      riskScore: hookWords > 8 ? 78 : 56,
    },
    {
      id: "rt_monetization",
      category: "weak_monetization_bridge",
      severity: hasCtaBridge ? "amber" : "crimson",
      title: "Abrupt or Missing Monetization Bridge",
      critique: hasCtaBridge
        ? "CTA exists, but placement only at the final 2 seconds leaks 65% of drop-off viewers."
        : "No tracked /lp bridge, /go slug, or Comment-to-DM keyword detected in script/SEO metadata.",
      preMortemFix:
        "Insert a 55–72% mid-clip soft bridge CTA + Comment-to-DM keyword leading to a /lm lead magnet before affiliate redirect.",
      riskScore: hasCtaBridge ? 48 : 84,
    },
    {
      id: "rt_decay",
      category: "trend_decay_risk",
      severity: topDecayPlay?.windowStatus === "expired_skip" ? "crimson" : "amber",
      title: "Trend Half-Life & Saturation Decay Risk",
      critique: topDecayPlay
        ? `Top niche EV play "${topDecayPlay.signalTitle.slice(0, 42)}" is ${topDecayPlay.windowStatus || "prime_window"} (${topDecayPlay.peakWindowRemainingHours ?? 48}h remaining vs ${topDecayPlay.productionLeadHours ?? 3.5}h lead time).`
        : "Topic could commoditize quickly unless anchored to an evergreen recurring SaaS/problem hook.",
      preMortemFix:
        "Pair the timely angle with an evergreen workflow bottleneck so views still convert after the 48h spike fades.",
      riskScore: topDecayPlay?.windowStatus === "expired_skip" ? 82 : 44,
    },
    {
      id: "rt_compliance",
      category: "compliance_hazard",
      severity: hasDisclosure ? "amber" : "crimson",
      title: "UK ASA / US FTC Disclosure & Platform Policy Hazard",
      critique: hasDisclosure
        ? "Disclosure present; verify >60s Content ID music clearance and no baked-subtitle collision."
        : "Missing explicit upfront #ad / affiliate notice — risks platform demonetization and regulator takedown.",
      preMortemFix:
        "Enable 1-click UK/US #ad overlay in Studio Compliance Guard and verify royalty-free audio stem before render.",
      riskScore: hasDisclosure ? 35 : 79,
    },
  ];

  const completion = await generateCopilotCompletion({
    systemPrompt:
      "You are an Adversarial Red-Team Pre-Mortem Skeptic for ClipStudio V2. Assume this clip or campaign FAILED at 1,200 views with $0 revenue. Return ONLY JSON with keys: failureModes (array of {category, severity, title, critique, preMortemFix, riskScore}), topFixChecklist (string[]).",
    userPrompt: `Target: ${targetLabel}\nNiche: ${niche}\nPlatform: ${platform}\nBrief/Transcript:\n${brief.slice(0, 1200)}`,
    preferredTier: "windows-pc-local",
    fallbackText: JSON.stringify({
      failureModes: fallbackModes,
      topFixChecklist: fallbackModes.map((m) => m.preMortemFix),
    }),
  });

  const parsed = extractLooseJson<{
    failureModes?: Array<Partial<RedTeamFailureMode>>;
    topFixChecklist?: string[];
  }>(completion.text);

  const validCategories = new Set([
    "retention_cliff",
    "weak_monetization_bridge",
    "trend_decay_risk",
    "compliance_hazard",
  ]);

  const failureModes: RedTeamFailureMode[] =
    Array.isArray(parsed?.failureModes) && parsed.failureModes.length >= 2
      ? parsed.failureModes.slice(0, 5).map((m, i) => {
          const fb = fallbackModes[i % fallbackModes.length];
          return {
            id: `rt_${i + 1}`,
            category: validCategories.has(String(m.category))
              ? (m.category as RedTeamFailureMode["category"])
              : fb.category,
            severity: m.severity === "crimson" ? "crimson" : fb.severity,
            title: String(m.title || fb.title),
            critique: String(m.critique || fb.critique),
            preMortemFix: String(m.preMortemFix || fb.preMortemFix),
            riskScore: clamp(Number(m.riskScore ?? fb.riskScore), 15, 98),
          };
        })
      : fallbackModes;

  failureModes.sort((a, b) => b.riskScore - a.riskScore);
  const overallRiskScore = Math.round(
    failureModes.reduce((s, m) => s + m.riskScore, 0) / Math.max(1, failureModes.length)
  );
  const survivalVerdict: RedTeamPreMortemResult["survivalVerdict"] =
    overallRiskScore >= 72
      ? "high_failure_risk"
      : overallRiskScore >= 52
        ? "fix_before_render"
        : "ship_ready";

  const topFixChecklist =
    Array.isArray(parsed?.topFixChecklist) && parsed.topFixChecklist.length > 0
      ? parsed.topFixChecklist.map((s) => String(s).trim()).filter(Boolean).slice(0, 5)
      : failureModes.slice(0, 4).map((m) => m.preMortemFix);

  writeAuditLog({
    actor,
    action: "red_team_premortem_run",
    entityType: clipRow ? "clip" : missionRow ? "mission" : "draft_brief",
    entityId: clipRow?.id || missionRow?.id || null,
    status: "executed",
    details: {
      overallRiskScore,
      survivalVerdict,
      modesCount: failureModes.length,
      userId: userId ?? null,
    },
  });

  return {
    targetLabel,
    missionId: missionRow?.id ?? input.missionId ?? null,
    clipId: clipRow?.id ?? input.clipId ?? null,
    overallRiskScore,
    survivalVerdict,
    failureModes,
    topFixChecklist,
    provider: completion.provider,
    analyzedAt: new Date().toISOString(),
  };
}
