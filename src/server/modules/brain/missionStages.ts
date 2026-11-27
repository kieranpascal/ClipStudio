import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  MissionAutonomyMode,
  MissionIdea,
  MissionMutatedEntity,
  MissionRecord,
  MissionStageGateMode,
  MissionStageId,
  MissionStageRecord,
  ReflectionTrace,
} from "../../../shared/types";
import { compilePlaybookPrompt, getBrainPolicy } from "../../ai/promptCompiler";
import { runGroundedReflection } from "../../ai/reflection";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import {
  affiliateOffers,
  clipMediaAssets,
  clips,
  researchSignals,
} from "../../db/schema";
import { executePostProductionStage } from "./missionPostStages";

export const MISSION_STAGE_META: Array<{
  id: MissionStageId;
  label: string;
  description: string;
}> = [
  { id: "research", label: "Research & Top 10 Ideas", description: "Compile SelfMem context & generate 10 ranked content angles" },
  { id: "select", label: "Select Idea & Create Clip", description: "Promote the chosen idea into a tracked SQLite clip draft" },
  { id: "edit", label: "Hook & Script Reflection", description: "Draft 3 distinct hooks & script beats via 2-pass Grounded Reflection" },
  { id: "audio", label: "Voiceover & Audio Plan", description: "Attach Brand Voice narration spec & -14 LUFS audio asset record" },
  { id: "captions", label: "Captions & Compliance SEO", description: "Reflect platform captions, safe zone & ASA/FTC #ad disclosure" },
  { id: "effects", label: "Template & B-Roll Cues", description: "Bind active SelfMem template layout and B-roll cues to clip" },
  { id: "translate", label: "Multi-Locale Translation", description: "Translate hook & captions into ES and PT via Hybrid AI Router" },
  { id: "review", label: "Clip Health & Pre-Flight QA", description: "Score 3-pillar Clip Health, Hook Grade & policy pre-flight" },
  { id: "optimize", label: "Split-Test Bandit Setup", description: "Launch Thompson Sampling Hook A/B experiment in SQLite" },
  { id: "publish", label: "Schedule Live Publish", description: "Schedule clip using optimal posting_slot SelfMem rules" },
  { id: "monitor", label: "Attribution & Telemetry Sync", description: "Read real SQLite attribution events & bandit arm weights" },
  { id: "learn", label: "SelfMem Playbook Learnings", description: "Distill mission outcomes into new SelfMem hypothesis rules" },
];

export function buildInitialStages(
  autonomyMode: MissionAutonomyMode
): MissionStageRecord[] {
  return MISSION_STAGE_META.map((meta, index) => {
    let gateMode: MissionStageGateMode = "AUTO";
    if (autonomyMode === "walkthrough") {
      gateMode = index === 0 ? "AUTO" : "ASK";
    } else if (autonomyMode === "approval-gates") {
      gateMode = meta.id === "select" || meta.id === "publish" ? "ASK" : "AUTO";
    }
    return {
      id: meta.id,
      index,
      label: meta.label,
      description: meta.description,
      gateMode,
      status: "pending",
      approvalGateId: null,
      summary: null,
      mutatedEntities: [],
      reflectionTrace: null,
      completedAt: null,
    };
  });
}

export interface StageExecutionOutcome {
  summary: string;
  mutatedEntities: MissionMutatedEntity[];
  reflectionTrace?: ReflectionTrace | null;
  ideas?: MissionIdea[];
  selectedIdeaId?: string;
  activeClipId?: string;
  learnedUpdate?: string;
}

function buildFallbackIdeas(
  prompt: string,
  niche: string,
  platform: string,
  partnerName: string
): MissionIdea[] {
  const angles = [
    "3-Second Proof Before/After",
    "Costly Creator Mistake Breakdown",
    "60-Second Workflow Teardown",
    "Zero-Ad-Spend Retention Shift",
    "Benchmark Audit vs Top Rival",
    "Checklist Carousel-to-Short Bridge",
    "Silent-Scroll Pattern Interrupt",
    "Recurring Tool Stack ROI Math",
    "30-Day Experiment Telemetry Reveal",
    "Comment Question Rapid Answer",
  ];
  return angles.map((angle, idx) => ({
    id: `idea_${idx + 1}_${crypto.randomBytes(2).toString("hex")}`,
    rank: idx + 1,
    title: `${angle}: ${prompt.slice(0, 64)}`,
    niche,
    platform,
    hookAngle: `Stop scrolling if your ${niche} retention drops at 3s — ${angle.toLowerCase()} using ${partnerName}.`,
    predictedOutlierScore: Number((2.4 - idx * 0.11).toFixed(2)),
    estRpmUsd: Number((18.5 - idx * 0.9).toFixed(2)),
    affiliateAngle: `${partnerName} bridge CTA + #ad disclosure`,
    format: idx === 5 ? "carousel_4x5" : "short_video",
  }));
}

function getActiveClip(mission: MissionRecord) {
  if (mission.activeClipId) {
    const found = db.select().from(clips).where(eq(clips.id, mission.activeClipId)).get();
    if (found) return found;
  }
  return db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(1).get() ?? null;
}

export async function executeMissionStage(
  stage: MissionStageRecord,
  mission: MissionRecord,
  actor: AuditActor = "mission"
): Promise<StageExecutionOutcome> {
  const now = new Date().toISOString();
  const niche = mission.nicheFocus || "tech-ai";
  const selectedIdea =
    mission.ideas?.find((i) => i.id === mission.selectedIdeaId) ||
    mission.ideas?.[0] ||
    null;
  const platform = selectedIdea?.platform || "YouTube Shorts";

  if (stage.id === "research") {
    const compiled = compilePlaybookPrompt({ domain: "hook", niche, platform });
    const topOffer = db
      .select()
      .from(affiliateOffers)
      .orderBy(desc(affiliateOffers.createdAt))
      .limit(1)
      .get();
    const partner = topOffer?.partnerName || "ClipStudio Stack";

    const fallbackIdeas = buildFallbackIdeas(mission.prompt, niche, platform, partner);
    const llm = await generateCopilotCompletion({
      systemPrompt: `Generate concise creator ideation grounded in SelfMem rules.\n${compiled.compiledText}`,
      userPrompt: `Mission prompt: "${mission.prompt}" | Niche: ${niche} | Platform: ${platform}. Summarize the #1 highest-outlier angle in 1 sentence.`,
      fallbackText: fallbackIdeas[0].hookAngle,
    });

    fallbackIdeas[0].hookAngle = llm.text.slice(0, 220);

    const sigId = `sig_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    db.insert(researchSignals)
      .values({
        id: sigId,
        signalType: "outlier_brief",
        niche,
        title: fallbackIdeas[0].title,
        sourceName: `Mission (${llm.provider})`,
        sourceUrl: null,
        score: fallbackIdeas[0].predictedOutlierScore * 35,
        estRpmUsd: fallbackIdeas[0].estRpmUsd,
        payloadJson: { missionId: mission.id, ideasCount: fallbackIdeas.length },
        pinned: true,
        status: "active",
        createdAt: now,
      })
      .run();

    return {
      summary: `Generated ${fallbackIdeas.length} ranked ideas (${llm.provider}) & saved lead research signal ${sigId}.`,
      mutatedEntities: [{ type: "research_signal", id: sigId, detail: fallbackIdeas[0].title }],
      ideas: fallbackIdeas,
      selectedIdeaId: fallbackIdeas[0].id,
    };
  }

  if (stage.id === "select") {
    const idea =
      selectedIdea || buildFallbackIdeas(mission.prompt, niche, platform, "Creator Stack")[0];
    const clipId = `clip_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    db.insert(clips)
      .values({
        id: clipId,
        contentFormat: idea.format,
        sourcePlatform: idea.platform,
        title: idea.title,
        niche: idea.niche,
        views: 0,
        durationSec: 42,
        transcript: idea.hookAngle,
        qaStatus: "pending",
        publishStatus: "draft",
        activeLocale: "en",
        createdAt: now,
        updatedAt: now,
      })
      .run();

    return {
      summary: `Selected rank #${idea.rank} idea & created SQLite clip draft ${clipId}.`,
      mutatedEntities: [{ type: "clip", id: clipId, detail: idea.title }],
      activeClipId: clipId,
    };
  }

  const clip = getActiveClip(mission);
  if (!clip) {
    throw new Error("No active clip exists in SQLite for this mission stage.");
  }

  if (stage.id === "edit") {
    const trace = await runGroundedReflection({
      domain: "hook",
      niche,
      platform: clip.sourcePlatform,
      topic: clip.title,
      maxPasses: 2,
    });
    const hooks = [
      { id: "A", label: "Reflected Primary Hook", text: trace.finalOutput.split("\n")[0] || clip.title },
      { id: "B", label: "Proof-First Alternate", text: `Stop guessing ${clip.title} — 3-second retention proof.` },
      { id: "C", label: "Contrarian Opening", text: `Why 90% of ${niche} creators misread ${clip.title}.` },
    ];
    db.update(clips)
      .set({
        transcript: trace.finalOutput,
        hookVariantsJson: hooks,
        layoutJson: { aspectRatio: "9:16", safeZoneTopPx: 140, safeZoneBottomPx: 260 },
        updatedAt: now,
      })
      .where(eq(clips.id, clip.id))
      .run();

    return {
      summary: `Reflected hook & 3-beat script (score ${trace.finalScore}/100 in ${trace.passesUsed} pass(es)) on clip ${clip.id}.`,
      mutatedEntities: [{ type: "clip", id: clip.id, detail: "Updated transcript & 3 hook variants" }],
      reflectionTrace: trace,
    };
  }

  if (stage.id === "audio") {
    const policy = getBrainPolicy();
    const assetId = `ast_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    db.insert(clipMediaAssets)
      .values({
        id: assetId,
        clipId: clip.id,
        assetRole: "voiceover_wav",
        title: `VO Spec — ${policy.brandVoicePersona}`,
        license: "owned-studio",
        niche,
        metadataJson: {
          targetLufs: -14,
          truePeakDbtp: -1.0,
          persona: policy.brandVoicePersona,
          tone: policy.brandVoiceTone,
        },
        createdAt: now,
      })
      .run();

    db.update(clips)
      .set({
        sfxCuesJson: [
          { atSec: 0.2, cue: "sub_hit_clean", db: -12 },
          { atSec: 3.0, cue: "whoosh_transition", db: -16 },
        ],
        updatedAt: now,
      })
      .where(eq(clips.id, clip.id))
      .run();

    return {
      summary: `Configured Brand Voice "${policy.brandVoicePersona}" (-14 LUFS / -1.0 dBTP) & created asset ${assetId}.`,
      mutatedEntities: [{ type: "clip_media_asset", id: assetId, detail: "VO mastering spec" }],
    };
  }

  if (stage.id === "captions") {
    const trace = await runGroundedReflection({
      domain: "caption",
      niche,
      platform: clip.sourcePlatform,
      topic: clip.title,
      maxPasses: 2,
    });
    const captions = [
      { startSec: 0, endSec: 3.2, text: clip.title.slice(0, 48), zone: "center_safe" },
      { startSec: 3.2, endSec: 22, text: "Proof-first workflow step breakdown", zone: "center_safe" },
      { startSec: 22, endSec: 38, text: "Link in bio #ad #affiliate", zone: "lower_safe" },
    ];
    db.update(clips)
      .set({
        captionsJson: captions,
        seoJson: {
          caption: trace.finalOutput,
          disclosure: "#ad #affiliate",
          hashtags: ["#shorts", `#${niche.replace(/[^a-z0-9]/gi, "")}`, "#clipstudio"],
        },
        updatedAt: now,
      })
      .where(eq(clips.id, clip.id))
      .run();

    return {
      summary: `Reflected SEO caption + ASA/FTC #ad disclosure (score ${trace.finalScore}/100) & 3 timed caption cues.`,
      mutatedEntities: [{ type: "clip", id: clip.id, detail: "Updated captionsJson & seoJson" }],
      reflectionTrace: trace,
    };
  }

  if (stage.id === "effects") {
    const templateRules = compilePlaybookPrompt({
      domain: "template",
      niche,
      platform: clip.sourcePlatform,
    });
    const ruleSummary =
      templateRules.provenWinners[0]?.ruleText ||
      "High-contrast kinetic banner + facecam split";
    db.update(clips)
      .set({
        brollCuesJson: [
          { atSec: 4, cue: "dashboard_telemetry_zoom", source: "screen_capture" },
          { atSec: 18, cue: "workflow_split_comparison", source: "vault_stock" },
        ],
        layoutJson: {
          ...(clip.layoutJson || {}),
          templateStyle: "split_broadcast_v2",
          templateRuleApplied: ruleSummary,
        },
        updatedAt: now,
      })
      .where(eq(clips.id, clip.id))
      .run();

    return {
      summary: "Applied template layout & 2 B-roll cues grounded in SelfMem template rules.",
      mutatedEntities: [{ type: "clip", id: clip.id, detail: "Updated brollCuesJson & layoutJson" }],
    };
  }

  return executePostProductionStage(stage, mission, clip, niche, actor);
}
