import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { UNIFIED_FEATURE_REGISTRY } from "../../../shared/registry";
import type {
  SkillGapDiagnosisResponse,
  SkillGapStageMetric,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  attributionEvents,
  clips,
  cloakedLinks,
  emailDeliveries,
  playbookRules,
  subscribers,
  trainingFeedback,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

const STAGE_GUIDE_MAP: Record<
  string,
  {
    featureIds: string[];
    domain: string;
    ruleText: string;
    rationale: string;
  }
> = {
  hook_grade: {
    featureIds: ["p10b-01", "p10b-02", "p10b-03"],
    domain: "hook",
    ruleText:
      "Lead with a 0.5s visual scroll-stop contrast boost + dead-air jump-cut (<0.4s) before pitching any link.",
    rationale: "Skill-Gap Coach flagged 3-second Hook Grade as primary retention leak.",
  },
  persona_score: {
    featureIds: ["p9b5-05", "p10b-04", "p10a-05"],
    domain: "voiceover",
    ruleText:
      "Target -14 LUFS voiceover pacing with a concrete proof prop card at 20% runtime to satisfy skeptical buyer personas.",
    rationale: "Skill-Gap Coach identified Persona Panel / audio conviction below benchmark.",
  },
  go_ctr: {
    featureIds: ["p10c-01", "p10c-02", "p10b-03"],
    domain: "cta_placement",
    ruleText:
      "Place Mid-Clip Inflection CTA at 58–68% runtime pointing to a geo/device-routed /go slug or Comment-to-DM keyword.",
    rationale: "Skill-Gap Coach detected low /go link CTR relative to views & leads.",
  },
  lp_optin: {
    featureIds: ["p10c-01", "p10c-04", "f33"],
    domain: "landing_page",
    ruleText:
      "Pair every /go offer with a single-benefit /lm micro lead magnet before the /lp email opt-in gate.",
    rationale: "Skill-Gap Coach detected /lp opt-in conversion below 22% benchmark.",
  },
  email_click: {
    featureIds: ["p10c-03", "f35"],
    domain: "email_subject",
    ruleText:
      "Use curiosity-gap subject lines + Day-4 Offer Ladder downsell pivots when subscribers do not click Day-0.",
    rationale: "Skill-Gap Coach detected email click-through below 15% benchmark.",
  },
  revenue_conversion: {
    featureIds: ["p10e-01", "p10e-02", "p10c-03"],
    domain: "affiliate_offer",
    ruleText:
      "Prioritize 30%+ recurring SaaS offers & attach post-purchase upsell/downsell ladders to every /lp funnel.",
    rationale: "Skill-Gap Coach detected downstream revenue conversion as highest-leverage bottleneck.",
  },
};

export function diagnoseSkillGaps(): SkillGapDiagnosisResponse {
  const clipRows = db.select().from(clips).all();
  const linkRows = db.select().from(cloakedLinks).all();
  const subRows = db.select().from(subscribers).all();
  const delivRows = db.select().from(emailDeliveries).all();
  const realEvents = db
    .select()
    .from(attributionEvents)
    .where(eq(attributionEvents.isSimulated, false))
    .all();

  const hookScores = clipRows
    .map((c) => Number((c.hookGradeJson as Record<string, unknown> | null)?.overallScore ?? 0))
    .filter((n) => n > 0);
  const avgHook = hookScores.length
    ? Math.round(hookScores.reduce((a, b) => a + b, 0) / hookScores.length)
    : 64;

  const personaScores = clipRows
    .map((c) => Number((c.clipHealthJson as Record<string, unknown> | null)?.score ?? 0))
    .filter((n) => n > 0);
  const avgPersona = personaScores.length
    ? Math.round(personaScores.reduce((a, b) => a + b, 0) / personaScores.length)
    : 68;

  const totalViews = Math.max(
    1,
    clipRows.reduce((s, c) => s + Number(c.views || 0), 0)
  );
  const totalClicks = Math.max(
    realEvents.filter((e) => e.eventType === "link_click").length,
    linkRows.reduce((s, l) => s + Number(l.clickCount || 0), 0)
  );
  const goCtrPct = Number(Math.min(100, (totalClicks / Math.max(100, totalViews / 100)) * 100).toFixed(1));

  const lpViews = Math.max(1, realEvents.filter((e) => e.eventType === "lp_view").length);
  const optins = Math.max(
    realEvents.filter((e) => e.eventType === "email_optin").length,
    subRows.length
  );
  const lpOptInPct = Number(Math.min(100, (optins / lpViews) * 100).toFixed(1));

  const sentEmails = Math.max(1, delivRows.length);
  const emailClicks = Math.max(
    realEvents.filter((e) => e.eventType === "email_click").length,
    delivRows.filter((d) => Boolean(d.clickedAt)).length
  );
  const emailClickPct = Number(Math.min(100, (emailClicks / sentEmails) * 100).toFixed(1));

  const realRevenue = Number(
    realEvents.reduce((s, e) => s + Number(e.amountUsd || 0), 0).toFixed(2)
  );
  const revScorePct = Math.min(100, Math.round((realRevenue / 250) * 100));

  const rawStages: Array<Omit<SkillGapStageMetric, "status">> = [
    {
      stageKey: "hook_grade",
      label: "1. Hook Grade (3s Hold)",
      observedValue: `${avgHook}/100`,
      benchmarkValue: ">=78/100",
      scorePct: Math.min(100, Math.round((avgHook / 78) * 100)),
    },
    {
      stageKey: "persona_score",
      label: "2. Persona / Health Score",
      observedValue: `${avgPersona}/100`,
      benchmarkValue: ">=76/100",
      scorePct: Math.min(100, Math.round((avgPersona / 76) * 100)),
    },
    {
      stageKey: "go_ctr",
      label: "3. /go Link CTR",
      observedValue: `${totalClicks} clicks (${goCtrPct}%)`,
      benchmarkValue: ">=4.0% CTR",
      scorePct: Math.min(100, Math.round((Math.max(0.5, goCtrPct) / 4.0) * 100)),
    },
    {
      stageKey: "lp_optin",
      label: "4. /lp Bridge Opt-In %",
      observedValue: `${optins} leads (${lpOptInPct}%)`,
      benchmarkValue: ">=22%",
      scorePct: Math.min(100, Math.round((lpOptInPct / 22) * 100)),
    },
    {
      stageKey: "email_click",
      label: "5. Email Click-Through %",
      observedValue: `${emailClicks}/${delivRows.length} (${emailClickPct}%)`,
      benchmarkValue: ">=15%",
      scorePct: Math.min(100, Math.round((emailClickPct / 15) * 100)),
    },
    {
      stageKey: "revenue_conversion",
      label: "6. Real Attributed Revenue",
      observedValue: `$${realRevenue.toFixed(2)}`,
      benchmarkValue: ">=$250/cycle",
      scorePct: revScorePct,
    },
  ];

  const lowest = [...rawStages].sort((a, b) => a.scorePct - b.scorePct)[0];
  const stages: SkillGapStageMetric[] = rawStages.map((s) => ({
    ...s,
    status:
      s.stageKey === lowest.stageKey
        ? "bottleneck"
        : s.scorePct >= 75
          ? "healthy"
          : "watch",
  }));

  const mapping = STAGE_GUIDE_MAP[lowest.stageKey] || STAGE_GUIDE_MAP.go_ctr;
  const recommendedGuides = mapping.featureIds
    .map((fid) => UNIFIED_FEATURE_REGISTRY.find((f) => f.id === fid))
    .filter((f): f is NonNullable<typeof f> => Boolean(f))
    .map((f) => ({
      featureId: f.id,
      title: f.title,
      workspace: f.workspace,
      subView: f.subView,
      reason: `Directly addresses ${lowest.label} (${lowest.observedValue} vs ${lowest.benchmarkValue}).`,
    }));

  const swipeRows = db
    .select()
    .from(trainingFeedback)
    .where(eq(trainingFeedback.entryType, "swipe_file"))
    .orderBy(desc(trainingFeedback.createdAt))
    .limit(4)
    .all();

  const swipeFileTeardowns =
    swipeRows.length > 0
      ? swipeRows.map((r) => ({
          id: r.id,
          domain: r.domain || mapping.domain,
          contentText: r.contentText,
          userNote: r.userNote ?? null,
        }))
      : [
          {
            id: "swipe_coach_default_01",
            domain: mapping.domain,
            contentText:
              "Winner Teardown: 'I replaced $290/mo cloud SaaS with a 1-file local FFmpeg + /lp funnel — full template in comments.'",
            userNote: "High 3s contrast + specific dollar anchor drives 3.4x /lp opt-in.",
          },
        ];

  return {
    generatedAt: new Date().toISOString(),
    bottleneckStageKey: lowest.stageKey,
    bottleneckTitle: `${lowest.label} (${lowest.observedValue} vs ${lowest.benchmarkValue})`,
    bottleneckSummary: `Live SQLite funnel telemetry shows ${lowest.label} is the #1 money bottleneck (${lowest.scorePct}% of target). Execute the prescribed Training Center guide and SelfMem hypothesis below.`,
    stages,
    recommendedGuides,
    swipeFileTeardowns,
    recommendedHypothesis: {
      domain: mapping.domain,
      niche: "tech-ai",
      platform: "All Platforms",
      ruleText: mapping.ruleText,
      rationale: mapping.rationale,
    },
  };
}

export function applySkillGapHypothesis(
  input: {
    domain: string;
    niche?: string;
    platform?: string;
    ruleText: string;
    rationale?: string;
  },
  userId?: string
): { ruleId: string; status: "hypothesis"; ruleText: string } {
  const now = new Date().toISOString();
  const ruleId = `rule_sg_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  db.insert(playbookRules)
    .values({
      id: ruleId,
      domain: input.domain,
      niche: input.niche || "tech-ai",
      platform: input.platform || "All Platforms",
      ruleText: input.ruleText,
      isAntiPattern: false,
      confidenceScore: 0.72,
      sampleSize: 1,
      liftPct: 0,
      status: "hypothesis",
      rationale: input.rationale || "Prescribed by Skill-Gap Coach from live funnel telemetry.",
      createdAt: now,
      updatedAt: now,
    })
    .run();

  writeAuditLog({
    actor: "user",
    action: "skill_gap_hypothesis_created",
    entityType: "playbook_rule",
    entityId: ruleId,
    status: "executed",
    details: { domain: input.domain, userId: userId ?? null },
  });

  return { ruleId, status: "hypothesis", ruleText: input.ruleText };
}
