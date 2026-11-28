import { desc, eq } from "drizzle-orm";
import type { DataMode } from "../../shared/types";
import { db } from "../db/client";
import {
  affiliateOffers,
  clips,
  experiments,
  researchSignals,
  trainingFeedback,
} from "../db/schema";
import { jobQueue } from "../jobs/queue";
import { getDashboardSummary } from "../modules/dashboard/service";
import { createAtomicSnapshot } from "../modules/system/backupsService";
import { runGroundedReflection } from "./reflection";

export interface ToolExecutionResult {
  summary: string;
  output: unknown;
}

export async function runInspectWorkspaceEntities(args: {
  entityType?: string;
  entityId?: string;
  limit?: number;
}): Promise<ToolExecutionResult> {
  const limit = args.limit ?? 8;
  const entityType = args.entityType || "clip";

  if (entityType === "offer") {
    const rows = args.entityId
      ? db.select().from(affiliateOffers).where(eq(affiliateOffers.id, args.entityId)).all()
      : db.select().from(affiliateOffers).orderBy(desc(affiliateOffers.createdAt)).limit(limit).all();
    return {
      summary: `Inspected ${rows.length} affiliate offer record(s) from SQLite.`,
      output: { entityType: "offer", count: rows.length, items: rows },
    };
  }

  if (entityType === "experiment") {
    const rows = args.entityId
      ? db.select().from(experiments).where(eq(experiments.id, args.entityId)).all()
      : db.select().from(experiments).orderBy(desc(experiments.createdAt)).limit(limit).all();
    return {
      summary: `Inspected ${rows.length} split-test experiment(s) from SQLite.`,
      output: { entityType: "experiment", count: rows.length, items: rows },
    };
  }

  if (entityType === "signal") {
    const rows = args.entityId
      ? db.select().from(researchSignals).where(eq(researchSignals.id, args.entityId)).all()
      : db.select().from(researchSignals).orderBy(desc(researchSignals.createdAt)).limit(limit).all();
    return {
      summary: `Inspected ${rows.length} research signal(s) from SQLite.`,
      output: { entityType: "signal", count: rows.length, items: rows },
    };
  }

  const rows = args.entityId
    ? db.select().from(clips).where(eq(clips.id, args.entityId)).all()
    : db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(limit).all();
  return {
    summary: `Inspected ${rows.length} clip record(s) from SQLite.`,
    output: {
      entityType: "clip",
      count: rows.length,
      items: rows.map((c) => ({
        id: c.id,
        title: c.title,
        niche: c.niche,
        publishStatus: c.publishStatus,
        qaStatus: c.qaStatus,
        durationSec: c.durationSec,
      })),
    },
  };
}

export async function runDashboardSummaryTool(args: {
  mode?: DataMode;
}): Promise<ToolExecutionResult> {
  const mode: DataMode = args.mode === "forecast" ? "forecast" : "live";
  const summary = await getDashboardSummary(mode);
  return {
    summary: `Aggregated ${mode.toUpperCase()} dashboard summary (${summary.pipeline.clips.length} clips, ${summary.command.actionInbox.pendingApprovals.length} pending gates).`,
    output: {
      mode: summary.mode,
      isSimulatedForecast: summary.isSimulatedForecast,
      kpis: summary.command.kpis,
      todaysPulse: summary.command.todaysPulse,
      pendingApprovals: summary.command.actionInbox.pendingApprovals.length,
    },
  };
}

export async function runDraftHooksAndScripts(args: {
  topic?: string;
  clipId?: string;
  niche?: string;
}): Promise<ToolExecutionResult> {
  const clip = args.clipId
    ? db.select().from(clips).where(eq(clips.id, args.clipId)).get()
    : db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(1).get();

  const subject = args.topic || clip?.title || "High-Retention Creator Workflow";
  const niche = args.niche || clip?.niche || "tech-ai";
  const platform = clip?.sourcePlatform || "YouTube Shorts";

  const reflection = await runGroundedReflection({
    domain: "hook",
    niche,
    platform,
    topic: subject,
    maxPasses: 2,
  });

  return {
    summary: `Drafted 3 distinct hook variants + reflected 3-beat script for "${subject}" (${niche}, score=${reflection.finalScore}/100, passes=${reflection.passesUsed}).`,
    output: {
      topic: subject,
      niche,
      platform,
      rulesApplied: reflection.rulesApplied,
      reflectionTrace: reflection,
      hooks: [
        `Pattern Interrupt: Most ${niche} creators miss the 2-second frame shift in "${subject}".`,
        `Proof-First: Before/after retention jump on "${subject}" without extra ad spend.`,
        `Curiosity Gap: Why "${subject}" outperforms 30s templates when paced under 45s.`,
      ],
      beats: reflection.finalOutput.split("\n").filter(Boolean),
    },
  };
}

export async function runDraftCaptionsAndSeo(args: {
  clipId?: string;
  title?: string;
  disclosureCountry?: "US" | "UK" | "EU";
}): Promise<ToolExecutionResult> {
  const clip = args.clipId
    ? db.select().from(clips).where(eq(clips.id, args.clipId)).get()
    : db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(1).get();
  const baseTitle = args.title || clip?.title || "Creator Clip Draft";
  const disclosure =
    args.disclosureCountry === "UK"
      ? "#ad (Paid/Affiliate Link)"
      : "#affiliate #ad";

  return {
    summary: `Drafted platform SEO caption + ${args.disclosureCountry || "US"} disclosure tag for "${baseTitle}".`,
    output: {
      clipId: clip?.id ?? null,
      title: baseTitle,
      caption: `${baseTitle} — full breakdown in the bio link. ${disclosure}`,
      tags: ["#shorts", "#creatorworkflow", "#clipstudio"],
      disclosure,
    },
  };
}

export async function runDraftEmailCopy(args: {
  offerId?: string;
  niche?: string;
  goal?: string;
}): Promise<ToolExecutionResult> {
  const offer = args.offerId
    ? db.select().from(affiliateOffers).where(eq(affiliateOffers.id, args.offerId)).get()
    : db.select().from(affiliateOffers).orderBy(desc(affiliateOffers.createdAt)).limit(1).get();

  const partner = offer?.partnerName || "Featured Partner Stack";
  const niche = args.niche || offer?.niche || "creator";
  const goal = args.goal || "Convert opt-in leads into recurring offer trials";

  const reflection = await runGroundedReflection({
    domain: "email_subject",
    niche,
    topic: `${partner}: ${goal}`,
    maxPasses: 2,
  });

  return {
    summary: `Drafted 3-step email drip (Day 0, Day 2, Day 5) with reflected Subject A/B variants for ${partner} (score=${reflection.finalScore}/100).`,
    output: {
      offerId: offer?.id ?? null,
      partnerName: partner,
      niche,
      goal,
      rulesApplied: reflection.rulesApplied,
      reflectionTrace: reflection,
      steps: [
        {
          day: 0,
          subjectA: `Your ${niche} blueprint + ${partner} checklist`,
          subjectB: `Open this first: ${partner} quick-start`,
        },
        {
          day: 2,
          subjectA: `The 3-second retention mistake costing clicks`,
          subjectB: `How we structured ${partner} for higher LTV`,
        },
        {
          day: 5,
          subjectA: `Last note on ${partner} setup`,
          subjectB: `Quick case study + direct link`,
        },
      ],
    },
  };
}

export async function runLogTrainingFeedback(args: {
  entryType: "thumbs_up" | "thumbs_down" | "swipe_file" | "buying_intent_comment";
  contentText: string;
  domain?: string;
  niche?: string;
  userNote?: string;
  sourceRefId?: string;
}): Promise<ToolExecutionResult> {
  const id = `tfb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();

  db.insert(trainingFeedback)
    .values({
      id,
      entryType: args.entryType,
      domain: args.domain ?? "general",
      niche: args.niche ?? null,
      sourceRefId: args.sourceRefId ?? null,
      contentText: args.contentText,
      userNote: args.userNote ?? null,
      draftReply: null,
      processedIntoRuleId: null,
      createdAt: now,
    })
    .run();

  return {
    summary: `Logged ${args.entryType} feedback (${id}) into training_feedback.`,
    output: { id, entryType: args.entryType, createdAt: now },
  };
}

export async function runCreateLocalBackupSnapshot(args: {
  notes?: string;
}): Promise<ToolExecutionResult> {
  const snap = createAtomicSnapshot(
    { notes: args.notes || "Local SQLite snapshot requested via Copilot" },
    "copilot"
  );
  return {
    summary: `Created verified SQLite snapshot ${snap.manifest.id} (${snap.manifest.sizeBytes} bytes, integrity=${snap.integrityCheck}).`,
    output: snap,
  };
}
