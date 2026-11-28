import { desc } from "drizzle-orm";
import { Router } from "express";
import { db } from "../../db/client";
import { clipMediaAssets, clips, intelligenceBriefings } from "../../db/schema";
import { publicRedirectRateLimiter } from "../../middleware/rateLimit";

export function escapeXml(value: unknown): string {
  const cleaned = String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  return cleaned
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function getBaseOrigin(req: { protocol?: string; get(name: string): string | undefined }): string {
  const host = req.get("host") || "localhost:3000";
  const proto = req.protocol === "https" ? "https" : "http";
  return `${proto}://${host}`;
}

function toRfc2822(iso: string | null | undefined): string {
  const ms = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(ms) ? new Date(ms).toUTCString() : new Date().toUTCString();
}

export function createPublicRssFeedRouter(): Router {
  const router = Router();
  router.use(publicRedirectRateLimiter);

  router.get("/podcast.xml", (req, res) => {
    const origin = getBaseOrigin(req);
    const clipRows = db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(30).all();
    const audioAssets = db
      .select()
      .from(clipMediaAssets)
      .orderBy(desc(clipMediaAssets.createdAt))
      .limit(50)
      .all()
      .filter((a) => a.assetRole === "voiceover_wav" || a.assetRole === "rendered_mp4");
    const briefings = db
      .select()
      .from(intelligenceBriefings)
      .orderBy(desc(intelligenceBriefings.createdAt))
      .limit(10)
      .all();

    const assetByClipId = new Map<string, typeof audioAssets[number]>();
    for (const asset of audioAssets) {
      if (asset.clipId && !assetByClipId.has(asset.clipId)) {
        assetByClipId.set(asset.clipId, asset);
      }
    }

    const clipItems = clipRows.map((clip) => {
      const asset = assetByClipId.get(clip.id);
      const isWav = asset?.assetRole === "voiceover_wav" || asset?.filePath?.endsWith(".wav");
      const mime = isWav ? "audio/wav" : "audio/mpeg";
      const enclosureUrl = `${origin}/go/${encodeURIComponent(clip.id)}?source=podcast_rss`;
      const descText =
        clip.transcript?.slice(0, 320) ||
        `${clip.title} (${clip.niche || "creator"} · ${Math.round(clip.durationSec)}s micro-episode)`;
      return `    <item>
      <title>${escapeXml(clip.title)}</title>
      <description>${escapeXml(descText)}</description>
      <link>${escapeXml(`${origin}/feed/podcast.xml#${clip.id}`)}</link>
      <guid isPermaLink="false">${escapeXml(`clipstudio-pod-${clip.id}`)}</guid>
      <pubDate>${escapeXml(toRfc2822(clip.publishedAt || clip.updatedAt))}</pubDate>
      <enclosure url="${escapeXml(enclosureUrl)}" length="${Math.max(1024, Math.round(clip.durationSec * 16000))}" type="${mime}" />
      <itunes:duration>${Math.max(1, Math.round(clip.durationSec))}</itunes:duration>
      <itunes:summary>${escapeXml(descText)}</itunes:summary>
    </item>`;
    });

    const briefingItems = briefings
      .filter((b) => Boolean(b.audioAssetId))
      .map((b) => {
        const enclosureUrl = `${origin}/feed/podcast.xml#${b.id}`;
        const summary = b.markdownContent.slice(0, 280);
        return `    <item>
      <title>${escapeXml(`[Intelligence Briefing] ${b.title}`)}</title>
      <description>${escapeXml(summary)}</description>
      <link>${escapeXml(enclosureUrl)}</link>
      <guid isPermaLink="false">${escapeXml(`clipstudio-brief-${b.id}`)}</guid>
      <pubDate>${escapeXml(toRfc2822(b.createdAt))}</pubDate>
      <enclosure url="${escapeXml(enclosureUrl)}" length="48000" type="audio/wav" />
      <itunes:duration>60</itunes:duration>
      <itunes:summary>${escapeXml(summary)}</itunes:summary>
    </item>`;
      });

    const allItems = [...briefingItems, ...clipItems].join("\n");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
  <channel>
    <title>${escapeXml("ClipStudio V2 Micro-Podcast & Audio Briefings")}</title>
    <link>${escapeXml(`${origin}/feed/podcast.xml`)}</link>
    <description>${escapeXml("Automated short-form audio breakdowns, creator intelligence briefings, and recurring monetization teardowns.")}</description>
    <language>en-us</language>
    <lastBuildDate>${escapeXml(new Date().toUTCString())}</lastBuildDate>
    <itunes:author>${escapeXml("ClipStudio V2 Broadcast Studio")}</itunes:author>
    <itunes:explicit>false</itunes:explicit>
${allItems}
  </channel>
</rss>`;

    res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
    res.status(200).send(xml);
  });

  router.get("/clips.xml", (req, res) => {
    const origin = getBaseOrigin(req);
    const clipRows = db.select().from(clips).orderBy(desc(clips.updatedAt)).limit(40).all();

    const items = clipRows
      .map((clip) => {
        const clipUrl = `${origin}/feed/clips.xml#${clip.id}`;
        const description =
          clip.transcript?.slice(0, 320) ||
          `${clip.sourcePlatform} · ${clip.niche || "general"} · ${Math.round(clip.durationSec)}s`;
        return `    <item>
      <title>${escapeXml(clip.title)}</title>
      <description>${escapeXml(description)}</description>
      <link>${escapeXml(clipUrl)}</link>
      <guid isPermaLink="false">${escapeXml(`clipstudio-clip-${clip.id}`)}</guid>
      <pubDate>${escapeXml(toRfc2822(clip.publishedAt || clip.updatedAt))}</pubDate>
      <category>${escapeXml(clip.niche || "creator-economy")}</category>
      <media:content url="${escapeXml(clipUrl)}" medium="video" duration="${Math.max(1, Math.round(clip.durationSec))}" />
    </item>`;
      })
      .join("\n");

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>${escapeXml("ClipStudio V2 Syndicated Clips Feed")}</title>
    <link>${escapeXml(`${origin}/feed/clips.xml`)}</link>
    <description>${escapeXml("Syndicated vertical video & carousel drops from ClipStudio V2.")}</description>
    <language>en-us</language>
    <lastBuildDate>${escapeXml(new Date().toUTCString())}</lastBuildDate>
${items}
  </channel>
</rss>`;

    res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
    res.status(200).send(xml);
  });

  return router;
}
