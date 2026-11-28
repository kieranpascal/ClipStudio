import crypto from "node:crypto";
import { desc, eq, inArray } from "drizzle-orm";
import type {
  AuditActor,
  BrollCue,
  ClipMediaAssetRecord,
  ClipRecord,
  DiscoveredAsset,
} from "../../../shared/types";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import { clipMediaAssets, clips } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";
import { mapAssetRow, mapClipRow } from "../clips/service";

const CURATED_ASSET_CATALOG: DiscoveredAsset[] = [
  {
    id: "cat_nasa_rocket_cc0",
    title: "NASA Orbital Telemetry Launch (CC0 Archival)",
    assetType: "stock-footage",
    sourceName: "NASA Public Domain Archive",
    sourceUrl: "https://images.nasa.gov/",
    license: "Public Domain (CC0)",
    niche: "tech-ai",
    tags: ["rocket", "launch", "scale", "velocity", "ai"],
    recommendedBeatSec: 4,
    previewNote: "High-motion vertical-crop-friendly countdown & launch cutaway for scale/ROI hooks.",
  },
  {
    id: "cat_server_rack_cc0",
    title: "GPU Data Center & Fiber Rack Walkthrough",
    assetType: "stock-footage",
    sourceName: "Pexels CC0 Tech Vault",
    sourceUrl: "https://www.pexels.com/search/videos/server%20room/",
    license: "Pexels Free License (Commercial OK)",
    niche: "tech-ai",
    tags: ["gpu", "server", "local llm", "compute", "tech"],
    recommendedBeatSec: 3,
    previewNote: "Cool cyan server LEDs; works cleanly as a 2.5s B-roll cutaway under voiceover.",
  },
  {
    id: "cat_neon_chase_cc0",
    title: "Neon Rainy City Night Drive (60fps)",
    assetType: "stock-footage",
    sourceName: "Pixabay CC0 Cinema",
    sourceUrl: "https://pixabay.com/videos/search/neon%20city/",
    license: "Pixabay Content License (No Attribution)",
    niche: "gaming",
    tags: ["neon", "night", "gta", "cyberpunk", "chase"],
    recommendedBeatSec: 2,
    previewNote: "High-contrast neon motion bed for split-stack gaming stories and cold opens.",
  },
  {
    id: "cat_trading_floor_cc0",
    title: "Candlestick Ticker & Desk Macro Pan",
    assetType: "stock-footage",
    sourceName: "Pexels Finance CC0",
    sourceUrl: "https://www.pexels.com/search/videos/stock%20market/",
    license: "Pexels Free License (Commercial OK)",
    niche: "finance",
    tags: ["charts", "roi", "ltv", "epc", "finance"],
    recommendedBeatSec: 5,
    previewNote: "Sharp macro monitor pan ideal for recurring affiliate & LTV breakdown beats.",
  },
  {
    id: "cat_mystery_archive_cc0",
    title: "16mm Film Grain Microfiche & Radar Sweep",
    assetType: "stock-footage",
    sourceName: "Wikimedia Commons Public Domain",
    sourceUrl: "https://commons.wikimedia.org/wiki/Category:Public_domain_videos",
    license: "Public Domain",
    niche: "faceless-doc",
    tags: ["documentary", "mystery", "archive", "investigation"],
    recommendedBeatSec: 6,
    previewNote: "Atmospheric archival texture for faceless documentary storytelling.",
  },
  {
    id: "cat_meme_galaxy_brain",
    title: "Escalating 4-Tier Galaxy Brain Cutaway",
    assetType: "meme-template",
    sourceName: "Creator Reaction Meme Vault",
    sourceUrl: "https://imgflip.com/memetemplates",
    license: "Editorial / Fair Use Transformative",
    niche: "tech-ai",
    tags: ["comparison", "tier list", "ai", "meme", "hook"],
    recommendedBeatSec: 3,
    previewNote: "Rapid 1.5s escalation punch when comparing $0 local vs $300 SaaS stacks.",
  },
  {
    id: "cat_meme_shock_zoom",
    title: "Dramatic Record-Scratch Freeze & Zoom Cut",
    assetType: "meme-template",
    sourceName: "Creator Reaction Meme Vault",
    sourceUrl: "https://pixabay.com/gifs/",
    license: "CC0 Transformative Reaction",
    niche: "gaming",
    tags: ["shock", "reaction", "clutch", "fail", "zoom"],
    recommendedBeatSec: 2,
    previewNote: "Pairs with 0-3s hook interrupt before revealing the payoff.",
  },
  {
    id: "cat_meme_stonks_parabolic",
    title: "Parabolic ROI Chart Spike Overlay",
    assetType: "meme-template",
    sourceName: "Creator Reaction Meme Vault",
    sourceUrl: "https://pixabay.com/illustrations/search/chart/",
    license: "CC0 Public Domain",
    niche: "finance",
    tags: ["roi", "growth", "profit", "chart", "meme"],
    recommendedBeatSec: 5,
    previewNote: "Quick HUD cutaway when highlighting LTV or EPC lift.",
  },
];

export function listVaultAssets(): ClipMediaAssetRecord[] {
  return db
    .select()
    .from(clipMediaAssets)
    .where(inArray(clipMediaAssets.assetRole, ["vault_stock", "vault_meme", "ai_image", "ai_video", "ai_music"]))
    .orderBy(desc(clipMediaAssets.createdAt))
    .all()
    .map(mapAssetRow);
}

export async function discoverPublicAssets(input: {
  query: string;
  niche?: string;
  filter?: "all" | "stock-footage" | "meme-template";
}): Promise<{ assets: DiscoveredAsset[]; provider: string; brief: string }> {
  const words = input.query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2);

  const scored = CURATED_ASSET_CATALOG.filter((item) => {
    if (input.filter && input.filter !== "all" && item.assetType !== input.filter) return false;
    return true;
  })
    .map((item) => {
      let score = item.niche === input.niche ? 3 : 0;
      const hay = `${item.title} ${item.tags.join(" ")} ${item.previewNote}`.toLowerCase();
      for (const w of words) {
        if (hay.includes(w)) score += 2;
      }
      return { item, score };
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);

  const llm = await generateCopilotCompletion({
    systemPrompt:
      "You are a Creative B-Roll Supervisor. Summarize in 1 concise sentence which public-domain B-roll and meme cuts pair best with the user query.",
    userPrompt: `Query: ${input.query} | Niche: ${input.niche || "all"} | Top match: ${scored[0]?.title || "N/A"}`,
    preferredTier: "windows-pc-local",
    fallbackText: `Matched ${scored.length} license-safe assets for "${input.query.slice(0, 64)}".`,
  });

  return {
    assets: scored,
    provider: llm.provider,
    brief: llm.text,
  };
}

export function saveAssetToVault(
  input: {
    id?: string;
    title: string;
    assetType: "stock-footage" | "meme-template";
    sourceName: string;
    sourceUrl: string;
    license: string;
    niche?: string;
    tags?: string[];
    recommendedBeatSec?: number;
    previewNote?: string;
  },
  actor: AuditActor = "user",
  userId?: string
): ClipMediaAssetRecord {
  const id = input.id || `ast_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();
  const assetRole = input.assetType === "meme-template" ? "vault_meme" : "vault_stock";

  const existing = db.select().from(clipMediaAssets).where(eq(clipMediaAssets.id, id)).get();
  if (existing) {
    return mapAssetRow(existing);
  }

  db.insert(clipMediaAssets)
    .values({
      id,
      clipId: null,
      assetRole,
      title: input.title,
      filePath: null,
      sourceUrl: input.sourceUrl,
      license: input.license,
      niche: input.niche ?? "tech-ai",
      metadataJson: {
        sourceName: input.sourceName,
        tags: input.tags || [],
        recommendedBeatSec: input.recommendedBeatSec ?? 4,
        previewNote: input.previewNote || "",
      },
      createdAt: now,
    })
    .run();

  writeAuditLog({
    actor,
    action: "vault_asset_saved",
    entityType: "asset",
    entityId: id,
    status: "executed",
    details: { title: input.title, assetRole, userId: userId ?? null },
  });

  return mapAssetRow(db.select().from(clipMediaAssets).where(eq(clipMediaAssets.id, id)).get()!);
}

export function deleteVaultAsset(assetId: string, actor: AuditActor = "user", userId?: string): boolean {
  const res = db.delete(clipMediaAssets).where(eq(clipMediaAssets.id, assetId)).run();
  if (res.changes > 0) {
    writeAuditLog({
      actor,
      action: "vault_asset_deleted",
      entityType: "asset",
      entityId: assetId,
      status: "executed",
      details: { userId: userId ?? null },
    });
    return true;
  }
  return false;
}

export function injectVaultAssetIntoClip(
  assetId: string,
  input: {
    clipId: string;
    mode?: "single" | "auto-blend-pack";
    startSec?: number;
    durationSec?: number;
  },
  actor: AuditActor = "user",
  userId?: string
): { clip: ClipRecord; injectedCues: BrollCue[] } {
  const clipRow = db.select().from(clips).where(eq(clips.id, input.clipId)).get();
  if (!clipRow) throw new Error(`Clip "${input.clipId}" not found.`);

  const vaultRow = db.select().from(clipMediaAssets).where(eq(clipMediaAssets.id, assetId)).get();
  const catalogMatch = CURATED_ASSET_CATALOG.find((a) => a.id === assetId);
  if (!vaultRow && !catalogMatch) {
    throw new Error(`Asset "${assetId}" not found in vault or catalog.`);
  }

  const existingCues = Array.isArray(clipRow.brollCuesJson)
    ? (clipRow.brollCuesJson as BrollCue[])
    : [];

  const title = vaultRow?.title || catalogMatch!.title;
  const sourceUrl = vaultRow?.sourceUrl || catalogMatch!.sourceUrl;
  const license = vaultRow?.license || catalogMatch!.license;
  const isMeme = vaultRow?.assetRole === "vault_meme" || catalogMatch?.assetType === "meme-template";
  const baseBeat =
    input.startSec ??
    Number((vaultRow?.metadataJson as Record<string, unknown> | null)?.recommendedBeatSec || 3.5);
  const dur = input.durationSec ?? 2.8;

  const newCues: BrollCue[] = [
    {
      id: `brl_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
      timeSec: Number(Math.min(Math.max(0.5, baseBeat), Math.max(2, clipRow.durationSec - 2)).toFixed(1)),
      durationSec: dur,
      effect: isMeme ? "meme-cutaway" : "hud-callout",
      label: title.slice(0, 48),
      promptNote: `Injected from Asset Vault (${license || "CC0"})`,
      assetUrl: sourceUrl || undefined,
      license: license || undefined,
      sourceName: String((vaultRow?.metadataJson as Record<string, unknown> | null)?.sourceName || "Asset Vault"),
    },
  ];

  if (input.mode === "auto-blend-pack") {
    newCues.push({
      id: `brl_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`,
      timeSec: Number(Math.max(1.5, clipRow.durationSec * 0.55).toFixed(1)),
      durationSec: 2.4,
      effect: "zoom-punch",
      label: "Pattern-Interrupt Re-Hook",
      promptNote: "Auto-Blend Pack mid-roll retention bump",
      assetUrl: sourceUrl || undefined,
      license: license || undefined,
    });
  }

  const merged = [...existingCues, ...newCues];
  const now = new Date().toISOString();
  db.update(clips)
    .set({ brollCuesJson: merged, updatedAt: now })
    .where(eq(clips.id, clipRow.id))
    .run();

  writeAuditLog({
    actor,
    action: "vault_asset_injected",
    entityType: "clip",
    entityId: clipRow.id,
    status: "executed",
    details: { assetId, mode: input.mode ?? "single", cueCount: newCues.length, userId: userId ?? null },
  });

  return {
    clip: mapClipRow(db.select().from(clips).where(eq(clips.id, clipRow.id)).get()!),
    injectedCues: newCues,
  };
}
