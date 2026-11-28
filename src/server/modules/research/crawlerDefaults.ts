import type { CrawlerFeedRecord } from "../../../shared/types";
import { assertResolvedPublicHttpsUrl } from "../omnibus/ssrfGuard";

export function buildDefaultCrawlers(now: string): CrawlerFeedRecord[] {
  return [
    {
      id: "crawl_yt_insider",
      name: "YouTube Creator Insider RSS",
      feedType: "rss",
      targetUrlOrQuery: "https://www.youtube.com/feeds/videos.xml?channel_id=UCGg-UavuEhnYS4B7y7jD5hQ",
      niche: "tech-ai",
      platform: "YouTube Shorts",
      cadenceHours: 6,
      active: true,
      lastRunAt: null,
      lastJobId: null,
      lastStatus: "idle",
      lastInsertedCount: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "crawl_kw_retention",
      name: "3-Second Hook & Retention Keyword Watch",
      feedType: "keyword",
      targetUrlOrQuery: "short-form 3 second hook retention editing workflow",
      niche: "tech-ai",
      platform: "TikTok",
      cadenceHours: 12,
      active: true,
      lastRunAt: null,
      lastJobId: null,
      lastStatus: "idle",
      lastInsertedCount: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "crawl_ch_rivals",
      name: "AI & Finance Channel Benchmark Watch",
      feedType: "channel",
      targetUrlOrQuery: "@Fireship, @TheAIAdvantage, @GrahamStephan",
      niche: "finance",
      platform: "YouTube Shorts",
      cadenceHours: 24,
      active: true,
      lastRunAt: null,
      lastJobId: null,
      lastStatus: "idle",
      lastInsertedCount: 0,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export async function fetchRssEntries(
  url: string
): Promise<Array<{ title: string; link: string | null }>> {
  try {
    const safeUrl = await assertResolvedPublicHttpsUrl(url, { label: "Crawler RSS URL" });
    const res = await fetch(safeUrl, { signal: AbortSignal.timeout(2200) });
    if (!res.ok) return [];
    const xml = await res.text();
    const items: Array<{ title: string; link: string | null }> = [];
    const entryMatches = xml.match(/<(entry|item)[\s\S]*?<\/\1>/gi) || [];
    for (const block of entryMatches.slice(0, 3)) {
      const titleMatch = block.match(/<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
      const linkHrefMatch = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i);
      const linkTextMatch = block.match(/<link[^>]*>([^<]+)<\/link>/i);
      const cleanTitle = titleMatch?.[1]?.replace(/\s+/g, " ").trim();
      if (cleanTitle) {
        items.push({
          title: cleanTitle.slice(0, 180),
          link: (linkHrefMatch?.[1] || linkTextMatch?.[1] || "").trim() || null,
        });
      }
    }
    return items;
  } catch {
    return [];
  }
}
