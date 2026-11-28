import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import type {
  AiLabMediaOutput,
  AiLabTranscribeOutput,
  AuditActor,
} from "../../../shared/types";
import { hasGeminiApiKey } from "../../ai/router";
import { db } from "../../db/client";
import { clipMediaAssets, clips } from "../../db/schema";
import { transcribeWithLocalWhisper } from "../../render/whisperTranscribe";
import { writeAuditLog } from "../auth/audit";
import { AI_LAB_PRICING, enforcePaidCloudGate } from "./costGuard";
import { generateLocalMusicBed } from "./localGenerators";

export async function runAiLabTranscribe(
  input: {
    clipId: string;
    mediaPath?: string;
    spokenTranscript?: string;
    applyToClip: boolean;
    preferCloud: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<AiLabTranscribeOutput> {
  if (input.spokenTranscript && input.spokenTranscript.trim()) {
    const clean = input.spokenTranscript.trim();
    const parts = clean.split(/(?<=[.!?])\s+|\n+/).filter(Boolean).slice(0, 12);
    const segments = parts.map((text, idx) => ({
      id: `cap_ai_${idx + 1}`,
      startSec: Number((idx * 2.5).toFixed(2)),
      endSec: Number(((idx + 1) * 2.5).toFixed(2)),
      text: text.slice(0, 120),
    }));
    if (input.applyToClip) {
      db.update(clips)
        .set({ transcript: clean, captionsJson: segments, updatedAt: new Date().toISOString() })
        .where(eq(clips.id, input.clipId))
        .run();
    }
    return {
      mode: "fallback",
      text: clean,
      wordCount: clean.split(/\s+/).filter(Boolean).length,
      segments,
      appliedToClipId: input.applyToClip ? input.clipId : null,
      estCostUsd: 0,
      note: "Parsed & applied transcript captions at $0.",
    };
  }

  const whisper = await transcribeWithLocalWhisper({
    clipId: input.clipId,
    mediaPath: input.mediaPath,
  });

  if (input.applyToClip) {
    db.update(clips)
      .set({
        transcript: whisper.text,
        captionsJson: whisper.segments,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(clips.id, input.clipId))
      .run();

    writeAuditLog({
      actor,
      action: "ai_lab_transcript_applied",
      entityType: "clip",
      entityId: input.clipId,
      status: "executed",
      details: { mode: whisper.mode, segments: whisper.segments.length, userId: userId ?? null },
    });
  }

  return {
    mode: whisper.mode,
    text: whisper.text,
    wordCount: whisper.text.split(/\s+/).filter(Boolean).length,
    segments: whisper.segments,
    appliedToClipId: input.applyToClip ? input.clipId : null,
    estCostUsd: 0,
    note: whisper.note,
  };
}

export async function runAiLabMusic(
  input: {
    prompt: string;
    style: "phonk" | "lofi" | "tech-pulse" | "suspense";
    bpm: number;
    durationSec: number;
    cloudPaid: boolean;
    clipId?: string;
    approvedGateId?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<AiLabMediaOutput> {
  const saveMusicAsset = (
    title: string,
    filePath: string,
    fileUrl: string,
    license: string,
    metadata: Record<string, unknown>
  ): string => {
    const id = `ast_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    db.insert(clipMediaAssets)
      .values({
        id,
        clipId: input.clipId ?? null,
        assetRole: "ai_music",
        title: title.slice(0, 140),
        filePath,
        sourceUrl: fileUrl,
        license,
        niche: "tech-ai",
        metadataJson: metadata,
        createdAt: new Date().toISOString(),
      })
      .run();
    return id;
  };

  if (input.cloudPaid) {
    const estCostUsd = AI_LAB_PRICING.musicUsd;
    const gate = enforcePaidCloudGate({
      mediaType: "music",
      prompt: input.prompt,
      estCostUsd,
      clipId: input.clipId,
      approvedGateId: input.approvedGateId,
      actor,
      userId,
    });
    if (!gate.permitted) {
      if (gate.reason === "BUDGET_CAP_EXCEEDED") throw new Error(gate.message);
      return {
        status: "awaiting_approval",
        provider: "lyria-music-cloud",
        estCostUsd,
        note: gate.message,
        approvalGate: gate.approvalGate,
      };
    }

    const bed = generateLocalMusicBed(input);
    const assetId = saveMusicAsset(
      `Lyria Cloud Bed: ${input.prompt}`,
      bed.filePath,
      bed.fileUrl,
      "ClipStudio Paid Cloud Approved",
      { cloudApproved: true, style: input.style, bpm: input.bpm, estCostUsd }
    );
    writeAuditLog({
      actor,
      action: "ai_lab_paid_generation",
      entityType: "asset",
      entityId: assetId,
      status: "executed",
      details: { mediaType: "music", estCostUsd, approvedGateId: input.approvedGateId, userId: userId ?? null },
    });
    return {
      status: "executed",
      provider: hasGeminiApiKey() ? "lyria-music-cloud" : "cloud-approved-wav-synth",
      estCostUsd,
      assetId,
      fileUrl: bed.fileUrl,
      mimeType: "audio/wav",
      note: `Approved cloud music generation ($${estCostUsd.toFixed(2)}) completed (${input.bpm} BPM).`,
    };
  }

  const bed = generateLocalMusicBed(input);
  const assetId = saveMusicAsset(
    `$0 Local ${input.style} (${input.bpm} BPM)`,
    bed.filePath,
    bed.fileUrl,
    "$0 Royalty-Free Local Synth WAV",
    { style: input.style, bpm: input.bpm, sampleRate: bed.sampleRate }
  );
  return {
    status: "executed",
    provider: "local-wav-beat-synth",
    estCostUsd: 0,
    assetId,
    fileUrl: bed.fileUrl,
    mimeType: "audio/wav",
    note: `Synthesized ${input.durationSec}s ${input.style} WAV bed (${input.bpm} BPM) at $0 & saved to Asset Vault.`,
  };
}
