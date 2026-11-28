import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  ClipRecord,
  VodMoment,
  VodMontagePlan,
  VodSessionRecord,
} from "../../../shared/types";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import { clips, vodSessions } from "../../db/schema";
import { jobQueue } from "../../jobs/queue";
import { writeAuditLog } from "../auth/audit";
import { createClipRecord } from "../clips/service";

const FILLER_REGEX = /\b(uh+|um+|like,|literally|you know,?|bro,?)\b/gi;

function mapVodRow(row: typeof vodSessions.$inferSelect): VodSessionRecord {
  return {
    id: row.id,
    title: row.title,
    streamerName: row.streamerName,
    streamerHandle: row.streamerHandle,
    sourceUrl: row.sourceUrl,
    gameCategory: row.gameCategory,
    durationSec: row.durationSec,
    transcript: row.transcript,
    energySeries: row.energySeriesJson ?? null,
    moments: row.momentsJson ?? null,
    createdAt: row.createdAt,
  };
}

function buildEnergySeries(transcript: string, durationSec: number) {
  const buckets = 16;
  const step = Math.max(15, Math.round(durationSec / buckets));
  const words = transcript.split(/\s+/);
  const chunkLen = Math.max(1, Math.floor(words.length / buckets));
  return Array.from({ length: buckets }, (_, idx) => {
    const slice = words.slice(idx * chunkLen, (idx + 1) * chunkLen).join(" ");
    const hypeHits = (slice.match(/(!|\?|insane|crazy|wait|stop|clutch|win|money|secret|\$)/gi) || []).length;
    const energy = Math.min(98, 42 + hypeHits * 11 + ((idx * 17) % 23));
    return {
      timeSec: idx * step,
      label: `${Math.floor((idx * step) / 60)}m`,
      energy,
    };
  });
}

function extractInitialMoments(transcript: string, durationSec: number): VodMoment[] {
  const sentences = transcript
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 12);
  const safeDur = Math.max(60, durationSec);
  const count = Math.min(4, Math.max(2, sentences.length));
  return Array.from({ length: count }, (_, idx) => {
    const startSec = Math.round((safeDur / (count + 1)) * (idx + 0.5));
    const endSec = Math.min(safeDur, startSec + 38);
    const excerpt = sentences[idx % Math.max(1, sentences.length)] || transcript.slice(0, 140);
    return {
      id: `mom_${idx + 1}_${crypto.randomBytes(2).toString("hex")}`,
      title: excerpt.slice(0, 64),
      startSec,
      endSec,
      peakEnergy: Math.min(97, 82 + (idx % 3) * 5),
      hookBanner: excerpt.split(/\s+/).slice(0, 5).join(" ").toUpperCase(),
      transcriptExcerpt: excerpt.slice(0, 240),
      contextArcPadded: true,
    };
  });
}

export function listVodSessions(): VodSessionRecord[] {
  return db
    .select()
    .from(vodSessions)
    .orderBy(desc(vodSessions.createdAt))
    .all()
    .map(mapVodRow);
}

export async function createVodSession(
  input: {
    title: string;
    streamerName?: string;
    streamerHandle?: string;
    sourceUrl?: string;
    gameCategory?: string;
    durationSec?: number;
    transcript: string;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<VodSessionRecord> {
  const durationSec = Math.max(30, Number(input.durationSec ?? 3600));
  const energySeries = buildEnergySeries(input.transcript, durationSec);
  let moments = extractInitialMoments(input.transcript, durationSec);

  const ai = await generateCopilotCompletion({
    systemPrompt:
      "Detect the top 3 viral short-form highlight moments from this VOD transcript. Return ONLY JSON { \"moments\": [{ \"title\", \"startSec\", \"endSec\", \"peakEnergy\", \"hookBanner\", \"transcriptExcerpt\" }] }.",
    userPrompt: `VOD: ${input.title} (${durationSec}s)\nTranscript: ${input.transcript.slice(0, 2800)}`,
    fallbackText: JSON.stringify({ moments }),
  });

  const match = ai.text.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const parsed = JSON.parse(match[0]) as { moments?: Array<Partial<VodMoment>> };
      if (Array.isArray(parsed.moments) && parsed.moments.length > 0) {
        moments = parsed.moments.slice(0, 6).map((m, idx) => ({
          id: `mom_${idx + 1}_${crypto.randomBytes(2).toString("hex")}`,
          title: String(m.title || moments[0]?.title || `Highlight #${idx + 1}`).slice(0, 80),
          startSec: Math.max(0, Number(m.startSec ?? idx * 120)),
          endSec: Math.max(15, Number(m.endSec ?? idx * 120 + 36)),
          peakEnergy: Math.min(99, Math.max(60, Number(m.peakEnergy ?? 86))),
          hookBanner: String(m.hookBanner || "VOD HIGHLIGHT CUT").toUpperCase().slice(0, 40),
          transcriptExcerpt: String(m.transcriptExcerpt || input.transcript.slice(0, 180)),
          contextArcPadded: true,
        }));
      }
    } catch {
      // Keep deterministic moments
    }
  }

  const id = `vod_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();

  db.insert(vodSessions)
    .values({
      id,
      title: input.title,
      streamerName: input.streamerName ?? "Creator",
      streamerHandle: input.streamerHandle ?? "@creator",
      sourceUrl: input.sourceUrl ?? null,
      gameCategory: input.gameCategory ?? "Tech & Gaming",
      durationSec,
      transcript: input.transcript,
      energySeriesJson: energySeries,
      momentsJson: moments,
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor,
    action: "vod_session_created",
    entityType: "vod_session",
    entityId: id,
    status: "executed",
    details: { title: input.title, momentCount: moments.length, userId: userId ?? null },
  });

  return mapVodRow(db.select().from(vodSessions).where(eq(vodSessions.id, id)).get()!);
}

export async function searchVodMoments(
  vodId: string,
  query: string,
  padContextArc = true
): Promise<VodMoment[]> {
  const row = db.select().from(vodSessions).where(eq(vodSessions.id, vodId)).get();
  if (!row) throw new Error(`VOD session "${vodId}" not found.`);

  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  const transcript = row.transcript || "";
  const sentences = transcript
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const scored = sentences.map((s, idx) => {
    const lower = s.toLowerCase();
    const hits = tokens.filter((t) => lower.includes(t)).length;
    const baseStart = Math.round((row.durationSec / Math.max(1, sentences.length)) * idx);
    const pad = padContextArc ? 2 : 0;
    const startSec = Math.max(0, baseStart - pad);
    const endSec = Math.min(row.durationSec, baseStart + 34 + pad);
    return {
      hits,
      moment: {
        id: `qmom_${idx + 1}_${crypto.randomBytes(2).toString("hex")}`,
        title: `${query.slice(0, 32)} · Beat ${idx + 1}`,
        startSec,
        endSec,
        peakEnergy: Math.min(98, 74 + hits * 9),
        hookBanner: s.split(/\s+/).slice(0, 5).join(" ").toUpperCase(),
        transcriptExcerpt: s.slice(0, 260),
        contextArcPadded: padContextArc,
      } satisfies VodMoment,
    };
  });

  const sorted = scored.sort((a, b) => b.hits - a.hits).slice(0, 4).map((x) => x.moment);
  if (sorted.length > 0) return sorted;

  const existing = Array.isArray(row.momentsJson) ? (row.momentsJson as VodMoment[]) : [];
  return existing.slice(0, 3);
}

export function scrubVodFillers(vodId: string): {
  session: VodSessionRecord;
  removedCount: number;
} {
  const row = db.select().from(vodSessions).where(eq(vodSessions.id, vodId)).get();
  if (!row) throw new Error(`VOD session "${vodId}" not found.`);

  const original = row.transcript || "";
  const matches = original.match(FILLER_REGEX);
  const removedCount = matches ? matches.length : 0;
  const cleaned = original
    .replace(FILLER_REGEX, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  db.update(vodSessions)
    .set({ transcript: cleaned })
    .where(eq(vodSessions.id, vodId))
    .run();

  return {
    session: mapVodRow(db.select().from(vodSessions).where(eq(vodSessions.id, vodId)).get()!),
    removedCount,
  };
}

export function promoteVodMomentToClip(
  vodId: string,
  input: {
    title: string;
    startSec: number;
    endSec: number;
    hookBanner?: string;
    transcriptExcerpt?: string;
    niche?: string;
  },
  userId?: string
): ClipRecord {
  const row = db.select().from(vodSessions).where(eq(vodSessions.id, vodId)).get();
  if (!row) throw new Error(`VOD session "${vodId}" not found.`);

  const durationSec = Math.max(12, Math.min(180, Math.round(input.endSec - input.startSec)));
  return createClipRecord(
    {
      title: input.title,
      sourcePlatform: "Twitch",
      sourceUrl: row.sourceUrl || undefined,
      niche: input.niche || "gaming",
      gameCategory: row.gameCategory || undefined,
      streamerName: row.streamerName || undefined,
      streamerHandle: row.streamerHandle || undefined,
      durationSec,
      transcript: input.transcriptExcerpt || row.transcript?.slice(0, 400) || input.title,
      hookBannerText: input.hookBanner || input.title.slice(0, 32).toUpperCase(),
    },
    userId
  );
}

export function buildVodMontage(input: {
  clipIds: string[];
  title?: string;
  queueRender?: boolean;
}): VodMontagePlan {
  const selected = input.clipIds
    .map((id) => db.select().from(clips).where(eq(clips.id, id)).get())
    .filter((c): c is typeof clips.$inferSelect => Boolean(c));

  if (selected.length < 2) {
    throw new Error("Select at least 2 valid clips to build a highlight montage.");
  }

  const totalDurationSec = Number(
    selected.reduce((sum, c) => sum + Number(c.durationSec || 30), 0).toFixed(1)
  );
  const inputs = selected.map((c) => `-i "${c.id}.mp4"`).join(" ");
  const streams = selected.map((_, idx) => `[${idx}:v][${idx}:a]`).join("");
  const ffmpegCommandPreview = `ffmpeg -y ${inputs} -filter_complex "${streams}concat=n=${selected.length}:v=1:a=1[v][a]" -map "[v]" -map "[a]" "montage_${selected.length}clips.mp4"`;

  let renderJobId: string | undefined;
  if (input.queueRender) {
    const job = jobQueue.enqueue({
      jobType: "video_render",
      payload: {
        clipId: selected[0].id,
        aspectRatio: "9:16",
        durationSec: Math.min(60, Math.max(12, totalDurationSec)),
        montageClipIds: selected.map((c) => c.id),
      },
    });
    renderJobId = job.id;
    void jobQueue.pollOnce();
  }

  return {
    id: `mtg_${Date.now().toString(36)}`,
    clipIds: selected.map((c) => c.id),
    totalDurationSec,
    ffmpegCommandPreview,
    renderJobId,
  };
}

export function deleteVodSession(vodId: string): boolean {
  return db.delete(vodSessions).where(eq(vodSessions.id, vodId)).run().changes > 0;
}
