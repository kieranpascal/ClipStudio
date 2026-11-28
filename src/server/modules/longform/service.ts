import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  ClipRecord,
  FacelessStyleId,
  LongFormBlueprintRecord,
  LongFormShotItem,
  LongFormSponsorSlot,
  LongFormVoiceoverPlan,
} from "../../../shared/types";
import { compilePlaybookPrompt } from "../../ai/promptCompiler";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import {
  affiliateOffers,
  clips,
  landingPages,
  longFormBlueprints,
} from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { mapClipRow } from "../clips/service";

function mapBlueprintRow(row: typeof longFormBlueprints.$inferSelect): LongFormBlueprintRecord {
  return {
    id: row.id,
    sourceClipId: row.sourceClipId,
    sourceShortTitle: row.sourceShortTitle,
    niche: row.niche,
    longFormTitle: row.longFormTitle,
    targetDurationMin: row.targetDurationMin,
    estLongFormRpmUsd: row.estLongFormRpmUsd,
    chapters: row.chaptersJson ?? null,
    fullScript: row.fullScript,
    shotList: row.shotListJson ?? null,
    voiceoverAssetId: row.voiceoverAssetId,
    sponsorSlotNote: row.sponsorSlotNote,
    linkedOfferId: row.linkedOfferId,
    linkedLpId: row.linkedLpId,
    status: row.status as LongFormBlueprintRecord["status"],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function listLongFormOverview() {
  const blueprints = db
    .select()
    .from(longFormBlueprints)
    .orderBy(desc(longFormBlueprints.updatedAt))
    .all()
    .map(mapBlueprintRow);

  const offers = db
    .select()
    .from(affiliateOffers)
    .orderBy(desc(affiliateOffers.createdAt))
    .all()
    .map((o) => ({
      id: o.id,
      partnerName: o.partnerName,
      track: o.track,
      est12mLtvUsd: o.est12mLtvUsd,
      estEpcUsd: o.estEpcUsd,
    }));

  const pages = db
    .select()
    .from(landingPages)
    .orderBy(desc(landingPages.createdAt))
    .all()
    .map((lp) => ({
      id: lp.id,
      slug: lp.slug,
      headline: lp.headline,
      linkedOfferId: lp.linkedOfferId,
    }));

  return { blueprints, offers, landingPages: pages };
}

export async function buildFacelessShort(
  input: {
    topic: string;
    niche?: string;
    facelessStyle?: FacelessStyleId;
    sourceText?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<{ clip: ClipRecord; provider: string }> {
  const style: FacelessStyleId = input.facelessStyle || "authority-tech";
  const niche = input.niche || "tech-ai";
  const compiled = compilePlaybookPrompt({
    domain: "hook",
    niche,
    platform: "YouTube Shorts",
  });

  const fallbackTranscript = [
    `[0-3s Hook] Stop overlooking "${input.topic}" — here is the verified ${niche} breakdown.`,
    `[3-15s Proof] ${input.sourceText?.trim() || "Compare real before/after telemetry without fluff."}`,
    `[15-30s Payoff] Follow the 3-step blueprint and grab the checklist in bio (#ad).`,
  ].join("\n");

  const ai = await generateCopilotCompletion({
    systemPrompt: `Write a crisp 30-second faceless short script in "${style}" style grounded in SelfMem rules.\n${compiled.compiledText}`,
    userPrompt: `Topic: ${input.topic} | Niche: ${niche} | Notes: ${input.sourceText || "none"}`,
    fallbackText: fallbackTranscript,
  });

  const now = new Date().toISOString();
  const clipId = `clip_fl_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const layoutTemplate =
    style === "split-loop"
      ? "split-stack"
      : style === "reddit-debate"
        ? "reaction-focus"
        : "blurred-backdrop";

  db.insert(clips)
    .values({
      id: clipId,
      contentFormat: "short_video",
      sourcePlatform: "YouTube Shorts",
      title: input.topic,
      niche,
      streamerName: "Faceless Studio",
      streamerHandle: "@clipstudio",
      durationSec: 34,
      transcript: ai.text,
      isFaceless: true,
      facelessStyle: style,
      qaStatus: "approved",
      publishStatus: "draft",
      activeLocale: "en",
      layoutJson: {
        template: layoutTemplate,
        aspectRatio: "9:16",
        captionStyle: "broadcast-lower",
        showHookBanner: true,
        hookBannerText: input.topic.slice(0, 34).toUpperCase(),
        hookBannerPosition: "top",
        hookStartSec: 0,
        hookDurationSec: 3.5,
        targetLufs: -14,
        truePeakDb: -1.0,
      },
      captionsJson: ai.text
        .split("\n")
        .filter(Boolean)
        .slice(0, 4)
        .map((line, idx) => ({
          id: `cap_fl_${idx + 1}`,
          startSec: idx * 8,
          endSec: (idx + 1) * 8,
          text: line.slice(0, 90),
        })),
      createdAt: now,
      updatedAt: now,
    })
    .run();

  writeAuditLog({
    actor,
    action: "faceless_short_created",
    entityType: "clip",
    entityId: clipId,
    status: "executed",
    details: { style, niche, provider: ai.provider, userId: userId ?? null },
  });

  return {
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipId)).get()!),
    provider: ai.provider,
  };
}

export async function graduateShortToLongForm(
  input: {
    clipId: string;
    targetDurationMin?: number;
    linkedOfferId?: string;
    linkedLpId?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<{
  blueprint: LongFormBlueprintRecord;
  voiceoverPlan: LongFormVoiceoverPlan;
  sponsorSlots: LongFormSponsorSlot[];
  provider: string;
}> {
  const clip = db.select().from(clips).where(eq(clips.id, input.clipId)).get();
  if (!clip) throw new Error(`Source clip "${input.clipId}" not found.`);

  const targetMin = Math.max(10, Math.min(45, input.targetDurationMin ?? 12));
  const niche = clip.niche || "tech-ai";
  const topOffer = input.linkedOfferId
    ? db.select().from(affiliateOffers).where(eq(affiliateOffers.id, input.linkedOfferId)).get()
    : db.select().from(affiliateOffers).orderBy(desc(affiliateOffers.createdAt)).limit(1).get();
  const topLp = input.linkedLpId
    ? db.select().from(landingPages).where(eq(landingPages.id, input.linkedLpId)).get()
    : db.select().from(landingPages).orderBy(desc(landingPages.createdAt)).limit(1).get();

  const partnerName = topOffer?.partnerName || "Recurring Creator Stack";
  const lpSlug = topLp?.slug || "ai-clip-playbook";

  const chapters = [
    `00:00 — Cold Open & Proof Tease (${clip.title.slice(0, 40)})`,
    `01:15 — Why Standard ${niche} Workflows Leak Retention`,
    `03:40 — Step-by-Step Architecture & Live Walkthrough`,
    `06:30 — Mid-Roll Partner Integration (${partnerName})`,
    `08:15 — Edge Cases, Compliance & Split-Test Benchmarks`,
    `10:30 — Final Checklist & Next Steps (/lp/${lpSlug})`,
  ];

  const shotList: LongFormShotItem[] = chapters.map((ch, idx) => ({
    id: `shot_${idx + 1}`,
    chapterIndex: idx + 1,
    timeRange: ch.split(" — ")[0] || `${idx * 2}:00`,
    visualType:
      idx === 3 ? "sponsor_read" : idx === 2 ? "screen_demo" : idx === 4 ? "data_graphic" : "a_roll",
    shotDescription: ch,
    brollCue: idx === 2 ? "Full 16:9 screen capture + cursor zoom" : "Studio A-roll + lower-third telemetry card",
    voiceoverCue: `VO Beat ${idx + 1}: -16 LUFS broadcast narration (${Math.round((targetMin * 145) / chapters.length)} words)`,
  }));

  const sponsorSlots: LongFormSponsorSlot[] = [
    {
      placementTime: "06:30",
      durationSec: 45,
      integrationAngle: `Demonstrate ${partnerName} inside the live workflow with #ad disclosure.`,
      disclosureRequired: "Paid/affiliate integration disclosure banner + pinned description link",
    },
  ];

  const fallbackScript = chapters
    .map(
      (ch, idx) =>
        `## Chapter ${idx + 1}: ${ch}\n[VISUAL: ${shotList[idx].brollCue}]\n[VO -16 LUFS]: Expand on "${clip.title}" with concrete ${niche} benchmarks, live proof, and bridge to ${partnerName} (/lp/${lpSlug}). #ad`
    )
    .join("\n\n");

  const compiled = compilePlaybookPrompt({
    domain: "hook",
    niche,
    platform: "YouTube Long-Form",
  });

  const ai = await generateCopilotCompletion({
    systemPrompt: `Expand this winning Short into a complete ${targetMin}-minute YouTube Long-Form script with timestamped chapters and sponsor bridge.\n${compiled.compiledText}`,
    userPrompt: `Short Title: ${clip.title}\nTranscript: ${clip.transcript || clip.title}\nPartner Offer: ${partnerName}\nBridge Page: /lp/${lpSlug}`,
    fallbackText: fallbackScript,
  });

  const voiceoverPlan: LongFormVoiceoverPlan = {
    voiceProfile: "Charon",
    targetLufs: -16,
    estimatedWordCount: targetMin * 145,
    pacingWpm: 145,
    chaptersVoiceCueCount: chapters.length,
  };

  const now = new Date().toISOString();
  const id = `lf_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const estRpm = niche === "finance" ? 22.4 : niche === "tech-ai" ? 16.8 : 11.5;

  db.insert(longFormBlueprints)
    .values({
      id,
      sourceClipId: clip.id,
      sourceShortTitle: clip.title,
      niche,
      longFormTitle: `${clip.title} — Complete ${targetMin}m Deep-Dive & Workflow Proof`,
      targetDurationMin: targetMin,
      estLongFormRpmUsd: estRpm,
      chaptersJson: chapters,
      fullScript: ai.text,
      shotListJson: [
        ...shotList,
        {
          kind: "meta_plan",
          voiceoverPlan,
          sponsorSlots,
          affiliateFunnel: { offerId: topOffer?.id ?? null, partnerName, lpId: topLp?.id ?? null, lpSlug },
        },
      ],
      voiceoverAssetId: null,
      sponsorSlotNote: sponsorSlots[0].integrationAngle,
      linkedOfferId: topOffer?.id ?? null,
      linkedLpId: topLp?.id ?? null,
      status: "scripting",
      createdAt: now,
      updatedAt: now,
    })
    .run();

  writeAuditLog({
    actor,
    action: "long_form_graduated",
    entityType: "long_form_blueprint",
    entityId: id,
    status: "executed",
    details: { sourceClipId: clip.id, targetDurationMin: targetMin, linkedOfferId: topOffer?.id ?? null, userId: userId ?? null },
  });

  return {
    blueprint: mapBlueprintRow(
      db.select().from(longFormBlueprints).where(eq(longFormBlueprints.id, id)).get()!
    ),
    voiceoverPlan,
    sponsorSlots,
    provider: ai.provider,
  };
}

export function updateLongFormBlueprint(
  id: string,
  patch: Record<string, unknown>
): LongFormBlueprintRecord | null {
  const existing = db.select().from(longFormBlueprints).where(eq(longFormBlueprints.id, id)).get();
  if (!existing) return null;

  db.update(longFormBlueprints)
    .set({
      ...(typeof patch.longFormTitle === "string" ? { longFormTitle: patch.longFormTitle } : {}),
      ...(typeof patch.status === "string" ? { status: patch.status } : {}),
      ...(typeof patch.targetDurationMin === "number" ? { targetDurationMin: patch.targetDurationMin } : {}),
      ...(typeof patch.estLongFormRpmUsd === "number" ? { estLongFormRpmUsd: patch.estLongFormRpmUsd } : {}),
      ...(Array.isArray(patch.chapters) ? { chaptersJson: patch.chapters.map(String) } : {}),
      ...(typeof patch.fullScript === "string" ? { fullScript: patch.fullScript } : {}),
      ...(typeof patch.sponsorSlotNote === "string" ? { sponsorSlotNote: patch.sponsorSlotNote } : {}),
      ...(patch.linkedOfferId !== undefined ? { linkedOfferId: patch.linkedOfferId as string | null } : {}),
      ...(patch.linkedLpId !== undefined ? { linkedLpId: patch.linkedLpId as string | null } : {}),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(longFormBlueprints.id, id))
    .run();

  return mapBlueprintRow(
    db.select().from(longFormBlueprints).where(eq(longFormBlueprints.id, id)).get()!
  );
}

export function deleteLongFormBlueprint(id: string): boolean {
  return (
    db.delete(longFormBlueprints).where(eq(longFormBlueprints.id, id)).run().changes > 0
  );
}
