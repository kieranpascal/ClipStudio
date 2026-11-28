import crypto from "node:crypto";
import { desc, eq, inArray } from "drizzle-orm";
import type {
  AuditActor,
  BrollCue,
  EmotionalPolarity,
  MatchBeatsResponse,
  MatchedBeatCue,
} from "../../../shared/types";
import { db } from "../../db/client";
import { clipMediaAssets, clips } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { mapClipRow } from "../clips/service";

const POLARITY_LEXICON: Record<EmotionalPolarity, string[]> = {
  tension: ["stop", "waste", "broken", "mistake", "fail", "slow", "kill", "lose", "warning", "dead"],
  proof: ["%", "$", "verified", "test", "result", "revenue", "epc", "ltv", "lufs", "data", "benchmark"],
  curiosity: ["why", "how", "secret", "hidden", "nobody", "actually", "wait", "what", "truth"],
  payoff: ["comment", "link", "free", "blueprint", "checklist", "save", "done", "auto", "step", "win"],
};

const POLARITY_FALLBACK_ASSETS: Record<
  EmotionalPolarity,
  { id: string; title: string; license: string; effect: BrollCue["effect"] }
> = {
  tension: {
    id: "cat_meme_shock_zoom",
    title: "Dramatic Record-Scratch Freeze & Zoom Cut",
    license: "CC0 Transformative Reaction",
    effect: "zoom-punch",
  },
  proof: {
    id: "cat_trading_floor_cc0",
    title: "Candlestick Ticker & Proof Metric Cutaway",
    license: "Pexels Free License (Commercial OK)",
    effect: "hud-callout",
  },
  curiosity: {
    id: "cat_server_rack_cc0",
    title: "GPU Data Center & Neural Rack Pan",
    license: "Pexels Free License (Commercial OK)",
    effect: "freeze-flash",
  },
  payoff: {
    id: "cat_meme_stonks_parabolic",
    title: "Parabolic ROI & Payoff Card Overlay",
    license: "CC0 Public Domain",
    effect: "meme-cutaway",
  },
};

function scoreBeatPolarity(
  excerpt: string,
  beatIndex: number,
  totalBeats: number
): { polarity: EmotionalPolarity; score: number } {
  const lower = excerpt.toLowerCase();
  const scores: Record<EmotionalPolarity, number> = {
    tension: beatIndex === 0 ? 18 : 6,
    proof: /\d/.test(lower) ? 16 : 6,
    curiosity: beatIndex <= 1 ? 14 : 6,
    payoff: beatIndex >= totalBeats - 2 ? 20 : 6,
  };

  for (const [pol, words] of Object.entries(POLARITY_LEXICON) as Array<
    [EmotionalPolarity, string[]]
  >) {
    for (const w of words) {
      if (lower.includes(w)) scores[pol] += 14;
    }
  }

  let best: EmotionalPolarity = "curiosity";
  let bestVal = -1;
  for (const [pol, val] of Object.entries(scores) as Array<[EmotionalPolarity, number]>) {
    if (val > bestVal) {
      bestVal = val;
      best = pol;
    }
  }
  return { polarity: best, score: Math.min(98, 52 + bestVal) };
}

export function matchScriptBeatsToAssets(
  input: {
    clipId: string;
    scriptOverride?: string;
    injectIntoClip?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): MatchBeatsResponse {
  const clipRow = db.select().from(clips).where(eq(clips.id, input.clipId)).get();
  if (!clipRow) {
    throw new Error("CLIP_NOT_FOUND");
  }

  const vaultAssets = db
    .select()
    .from(clipMediaAssets)
    .where(
      inArray(clipMediaAssets.assetRole, [
        "vault_stock",
        "vault_meme",
        "ai_image",
        "ai_video",
        "ai_music",
      ])
    )
    .orderBy(desc(clipMediaAssets.createdAt))
    .all();

  const duration = Math.max(9, Math.min(90, Math.round(clipRow.durationSec || 24)));
  const beatCount = Math.min(8, Math.max(3, Math.ceil(duration / 3)));
  const scriptText = (
    input.scriptOverride?.trim() ||
    clipRow.transcript?.trim() ||
    `${clipRow.title}. Stop wasting budget. Proof with verified EPC metrics. Comment LINK for the blueprint.`
  ).replace(/\s+/g, " ");
  const words = scriptText.split(" ").filter(Boolean);
  const chunkSize = Math.max(3, Math.ceil(words.length / beatCount));

  const beats: MatchedBeatCue[] = [];
  for (let i = 0; i < beatCount; i++) {
    const startSec = i * 3;
    const endSec = Math.min(duration, (i + 1) * 3);
    const slice = words.slice(i * chunkSize, (i + 1) * chunkSize).join(" ");
    const scriptExcerpt = slice || `${clipRow.title} · Beat ${i + 1}`;
    const { polarity, score } = scoreBeatPolarity(scriptExcerpt, i, beatCount);
    const fb = POLARITY_FALLBACK_ASSETS[polarity];

    const matchedVault =
      vaultAssets.find((a) => {
        const hay = `${a.title} ${JSON.stringify(a.metadataJson || {})}`.toLowerCase();
        if (polarity === "tension") return /shock|zoom|neon|alert|vs_/.test(hay);
        if (polarity === "proof") return /chart|payout|stat|receipt|data|trading/.test(hay);
        if (polarity === "payoff") return /roi|imessage|payout|stonks|blueprint/.test(hay);
        return /server|nasa|ai|rocket|archive/.test(hay);
      }) || vaultAssets[i % Math.max(1, vaultAssets.length)];

    beats.push({
      beatIndex: i + 1,
      startSec,
      endSec,
      scriptExcerpt,
      polarity,
      polarityScore: score,
      matchedAssetId: matchedVault?.id || fb.id,
      matchedAssetTitle: matchedVault?.title || fb.title,
      matchedAssetLicense: matchedVault?.license || fb.license,
      recommendedEffect: fb.effect,
    });
  }

  let updatedClip = null;
  let injectedCuesCount = 0;
  if (input.injectIntoClip) {
    const existing = Array.isArray(clipRow.brollCuesJson)
      ? (clipRow.brollCuesJson as BrollCue[])
      : [];
    const additions: BrollCue[] = beats.map((b) => ({
      id: `brl_beat_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
      timeSec: Number((b.startSec + 0.2).toFixed(1)),
      durationSec: 2.5,
      effect: b.recommendedEffect,
      label: `[${b.polarity.toUpperCase()}] ${b.matchedAssetTitle.slice(0, 38)}`,
      promptNote: `Emotional arc beat ${b.beatIndex} (${b.polarity} ${b.polarityScore}/100)`,
      license: b.matchedAssetLicense,
    }));
    const merged = [...existing, ...additions].sort((a, b) => a.timeSec - b.timeSec);
    db.update(clips)
      .set({ brollCuesJson: merged, updatedAt: new Date().toISOString() })
      .where(eq(clips.id, clipRow.id))
      .run();
    injectedCuesCount = additions.length;
    updatedClip = mapClipRow(db.select().from(clips).where(eq(clips.id, clipRow.id)).get()!);

    writeAuditLog({
      actor,
      action: "beat_broll_cues_injected",
      entityType: "clip",
      entityId: clipRow.id,
      status: "executed",
      details: {
        beatsCount: beats.length,
        injectedCuesCount,
        userId: userId ?? null,
      },
    });
  }

  return {
    clipId: clipRow.id,
    clipTitle: clipRow.title,
    beats,
    injectedCuesCount,
    clip: updatedClip,
  };
}
