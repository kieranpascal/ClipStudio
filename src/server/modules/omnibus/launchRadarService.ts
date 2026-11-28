import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import type { IngestionConnectorType, SaasLaunchRadarItem } from "../../../shared/types";
import { db } from "../../db/client";
import { affiliateOffers, clips, ingestionSources, researchSignals } from "../../db/schema";
import { writeAuditLog } from "../auth/audit";

export function getSaasLaunchRadar(): SaasLaunchRadarItem[] {
  const sigs = db.select().from(researchSignals).orderBy(desc(researchSignals.createdAt)).all();
  const launchSigs = sigs.filter((s) => {
    const p = (s.payloadJson || {}) as Record<string, unknown>;
    return (
      Boolean(p.isLaunchCandidate) ||
      p.connectorType === "product_hunt_rss" ||
      p.connectorType === "github_releases"
    );
  });

  if (launchSigs.length > 0) {
    return launchSigs.slice(0, 12).map((s) => {
      const p = (s.payloadJson || {}) as Record<string, unknown>;
      const pct = Number(p.estRecurringCommissionPct || 30);
      const ltv = Number(p.estLtvUsd || 180);
      return {
        launchId: s.id,
        title: s.title,
        sourceName: s.sourceName || "Product Hunt / GitHub",
        connectorType: String(p.connectorType || "product_hunt_rss") as IngestionConnectorType,
        sourceUrl: s.sourceUrl || "https://www.producthunt.com",
        niche: s.niche || "tech-ai",
        estRecurringCommissionPct: pct,
        estLtvUsd: ltv,
        velocityScore: s.score,
        recommendedOfferHook: `${pct}% recurring SaaS partner tutorial + /lp bridge checklist`,
        detectedAt: s.createdAt,
      };
    });
  }

  return [
    {
      launchId: "launch_seed_clipmetrics",
      title: "Launch: ClipMetrics Pro — Automated Retention & Partner Payout SaaS",
      sourceName: "Product Hunt · SaaS & Creator Launches",
      connectorType: "product_hunt_rss",
      sourceUrl: "https://www.producthunt.com/posts/clipmetrics-pro",
      niche: "tech-ai",
      estRecurringCommissionPct: 30,
      estLtvUsd: 210,
      velocityScore: 90,
      recommendedOfferHook: "30% recurring SaaS partner tutorial + /lp bridge checklist",
      detectedAt: new Date().toISOString(),
    },
  ];
}

export function spinUpLaunchOfferAndClip(
  launchId: string,
  userId?: string
): { offerId: string; clipId: string; title: string } {
  const radar = getSaasLaunchRadar();
  const target = radar.find((r) => r.launchId === launchId) || radar[0];
  const now = new Date().toISOString();
  const offerId = `off_launch_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const clipId = `clip_launch_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
  const cleanTitle = target.title.replace(/^Launch:\s*/i, "").trim();

  db.insert(affiliateOffers)
    .values({
      id: offerId,
      partnerName: cleanTitle.slice(0, 60),
      niche: target.niche,
      track: "evergreen_recurring",
      payoutModel: "monthly_recurring",
      offerHook: target.recommendedOfferHook,
      destinationUrl: target.sourceUrl,
      commissionPct: target.estRecurringCommissionPct,
      cookieDays: 60,
      estEpcUsd: 2.45,
      est12mLtvUsd: target.estLtvUsd,
      estLifetimeLtvUsd: target.estLtvUsd * 1.8,
      trendDecayHours: 720,
      status: "active",
      createdAt: now,
    })
    .run();

  db.insert(clips)
    .values({
      id: clipId,
      contentFormat: "short_video",
      sourcePlatform: "YouTube Shorts",
      sourceUrl: target.sourceUrl,
      title: `First Look: ${cleanTitle.slice(0, 72)}`,
      niche: target.niche,
      durationSec: 42,
      transcript: `${cleanTitle} just launched. Here is the 3-step workflow to monetize it early.`,
      publishStatus: "draft",
      tagsJson: [launchId],
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const sig = db.select().from(researchSignals).where(eq(researchSignals.id, target.launchId)).get();
  const sourceId = (sig?.payloadJson as Record<string, unknown> | undefined)?.sourceId;
  if (typeof sourceId === "string") {
    const src = db.select().from(ingestionSources).where(eq(ingestionSources.id, sourceId)).get();
    if (src) {
      db.update(ingestionSources)
        .set({ clipsSpawnedCount: src.clipsSpawnedCount + 1 })
        .where(eq(ingestionSources.id, src.id))
        .run();
    }
  }

  writeAuditLog({
    actor: "user",
    action: "launch_radar_spun_up",
    entityType: "affiliate_offer",
    entityId: offerId,
    status: "executed",
    details: { launchId: target.launchId, clipId, userId: userId ?? null },
  });

  return { offerId, clipId, title: cleanTitle };
}
