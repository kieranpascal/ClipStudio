import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type {
  AuditActor,
  RivalMonetizationProfileRecord,
} from "../../../shared/types";
import { generateCopilotCompletion } from "../../ai/router";
import { db } from "../../db/client";
import { rivalMonetizationProfiles } from "../../db/schema";
import { assertStrictPublicDestinationUrl } from "../affiliates/urlSafety";
import { writeAuditLog } from "../auth/audit";
import { extractLooseJson } from "./helpers";

function mapProfileRow(
  row: typeof rivalMonetizationProfiles.$inferSelect
): RivalMonetizationProfileRecord {
  return {
    id: row.id,
    signalId: row.signalId ?? null,
    competitorHandle: row.competitorHandle,
    platform: row.platform,
    monetizationChannels: Array.isArray(row.monetizationChannelsJson)
      ? row.monetizationChannelsJson
      : [],
    detectedDmKeywords: Array.isArray(row.detectedDmKeywordsJson)
      ? row.detectedDmKeywordsJson
      : [],
    sponsorBrands: Array.isArray(row.sponsorBrandsJson) ? row.sponsorBrandsJson : [],
    estRevenueModel: row.estRevenueModel,
    notes: row.notes ?? null,
    createdAt: row.createdAt,
  };
}

export function listRivalMonetizationProfiles(limit = 30): RivalMonetizationProfileRecord[] {
  return db
    .select()
    .from(rivalMonetizationProfiles)
    .orderBy(desc(rivalMonetizationProfiles.createdAt))
    .limit(limit)
    .all()
    .map(mapProfileRow);
}

function deterministicExtract(text: string, sourceUrl?: string): {
  channels: string[];
  dmKeywords: string[];
  sponsors: string[];
  estRevenueModel: string;
} {
  const lower = `${text} ${sourceUrl || ""}`.toLowerCase();
  const channels: string[] = [];
  if (/(saas|trial|affiliate|partner|commission|recurring|link in bio|\/go\/|utm_)/.test(lower)) {
    channels.push("SaaS Recurring Affiliate");
  }
  if (/(amazon|amzn\.to|asin|tiktok shop|shop link|showcase)/.test(lower)) {
    channels.push("Amazon / TikTok Shop Tags");
  }
  if (/(comment\s+["']?[a-z0-9_-]+|dm me|reply\s+["']?[a-z0-9_-]+)/.test(lower)) {
    channels.push("Comment-to-DM Funnel");
  }
  if (/(sponsor|sponsored by|code\s+[a-z0-9]+|use code|brought to you)/.test(lower)) {
    channels.push("Dedicated / Integrated Sponsor Read");
  }
  if (/(checklist|blueprint|template|notion|cheat sheet|free guide|newsletter)/.test(lower)) {
    channels.push("Lead Magnet Email Capture");
  }
  if (/(whop|bounty|cpm|clipping)/.test(lower)) {
    channels.push("Paid Clipping Bounty Pool");
  }
  if (channels.length === 0) {
    channels.push("Bio Bridge Funnel + Affiliate Offer");
  }

  const dmKeywords = new Set<string>();
  const kwMatches = text.matchAll(
    /(?:comment|reply|dm|type)\s+["']?([A-Z0-9_-]{2,18})["']?/gi
  );
  for (const m of kwMatches) {
    if (m[1]) dmKeywords.add(m[1].toUpperCase());
  }

  const sponsors = new Set<string>();
  const sponsorMatches = text.matchAll(
    /(?:sponsored by|partnered with|brought to you by|use code \w+ on)\s+([A-Z][A-Za-z0-9.&-]{2,28})/gi
  );
  for (const m of sponsorMatches) {
    if (m[1]) sponsors.add(m[1].trim());
  }

  const estRevenueModel = channels.includes("SaaS Recurring Affiliate")
    ? "Hybrid Recurring SaaS Affiliate (30% MRR) + Email Bridge"
    : channels.includes("Comment-to-DM Funnel")
      ? "Comment-to-DM Lead Capture -> High-Ticket / Affiliate Upsell"
      : `${channels[0]} + Mid-Roll CTA`;

  return {
    channels,
    dmKeywords: [...dmKeywords].slice(0, 8),
    sponsors: [...sponsors].slice(0, 8),
    estRevenueModel,
  };
}

export async function runRivalMonetizationXray(
  input: {
    signalId?: string;
    competitorHandle: string;
    platform: string;
    sourceUrl?: string;
    transcriptOrNotes: string;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<{ profile: RivalMonetizationProfileRecord; provider: string }> {
  let cleanUrl: string | undefined;
  if (input.sourceUrl && input.sourceUrl.trim()) {
    cleanUrl = assertStrictPublicDestinationUrl(input.sourceUrl, "Rival source URL");
  }

  const fallback = deterministicExtract(input.transcriptOrNotes, cleanUrl);
  const completion = await generateCopilotCompletion({
    systemPrompt:
      "You are ClipStudio Competitor Monetization X-Ray. Analyze the rival snippet and return ONLY JSON with keys: monetizationChannels (string[]), detectedDmKeywords (string[]), sponsorBrands (string[]), estRevenueModel (string), notes (string).",
    userPrompt: `Handle: ${input.competitorHandle}\nPlatform: ${input.platform}\nURL: ${cleanUrl || "N/A"}\nTranscript/Notes:\n${input.transcriptOrNotes}`,
    preferredTier: "windows-pc-local",
    fallbackText: JSON.stringify({
      monetizationChannels: fallback.channels,
      detectedDmKeywords: fallback.dmKeywords,
      sponsorBrands: fallback.sponsors,
      estRevenueModel: fallback.estRevenueModel,
      notes: `Extracted ${fallback.channels.length} monetization channel(s) from ${input.competitorHandle}.`,
    }),
  });

  const parsed = extractLooseJson<{
    monetizationChannels?: string[];
    detectedDmKeywords?: string[];
    sponsorBrands?: string[];
    estRevenueModel?: string;
    notes?: string;
  }>(completion.text);

  const channels =
    Array.isArray(parsed?.monetizationChannels) && parsed.monetizationChannels.length > 0
      ? parsed.monetizationChannels.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
      : fallback.channels;
  const dmKeywords =
    Array.isArray(parsed?.detectedDmKeywords) && parsed.detectedDmKeywords.length > 0
      ? parsed.detectedDmKeywords.map((s) => String(s).trim().toUpperCase()).filter(Boolean).slice(0, 8)
      : fallback.dmKeywords;
  const sponsorBrands =
    Array.isArray(parsed?.sponsorBrands) && parsed.sponsorBrands.length > 0
      ? parsed.sponsorBrands.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
      : fallback.sponsors;
  const estRevenueModel = parsed?.estRevenueModel?.trim() || fallback.estRevenueModel;
  const notes =
    parsed?.notes?.trim() ||
    `${cleanUrl ? `URL: ${cleanUrl} · ` : ""}Extracted ${channels.length} channel(s), ${dmKeywords.length} DM keyword(s).`;

  const id = `rxr_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date().toISOString();

  db.insert(rivalMonetizationProfiles)
    .values({
      id,
      signalId: input.signalId ?? null,
      competitorHandle: input.competitorHandle.trim(),
      platform: input.platform.trim(),
      monetizationChannelsJson: channels,
      detectedDmKeywordsJson: dmKeywords,
      sponsorBrandsJson: sponsorBrands,
      estRevenueModel,
      notes,
      createdAt: now,
    })
    .run();

  const row = db
    .select()
    .from(rivalMonetizationProfiles)
    .where(eq(rivalMonetizationProfiles.id, id))
    .get()!;

  writeAuditLog({
    actor,
    action: "rival_monetization_xray_run",
    entityType: "rival_monetization_profile",
    entityId: id,
    status: "executed",
    details: {
      competitorHandle: row.competitorHandle,
      platform: row.platform,
      channelsCount: channels.length,
      dmKeywordsCount: dmKeywords.length,
      userId: userId ?? null,
    },
  });

  return { profile: mapProfileRow(row), provider: completion.provider };
}
