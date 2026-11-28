import { eq } from "drizzle-orm";
import type { AuditActor, EvExecuteResponse } from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  landingPages,
  researchSignals,
} from "../../db/schema";
import { injectSmartCtaForClip } from "../affiliates/leaderboardService";
import { createCloakedLink } from "../affiliates/linksService";
import { normalizeSlug } from "../affiliates/urlSafety";
import { writeAuditLog } from "../auth/audit";
import { startMission } from "../brain/missionEngine";
import { createClipRecord } from "../clips/service";
import { createLandingPage } from "../funnels/pagesService";
import { generateLeadMagnet } from "./leadMagnetService";

export async function executeEvPlay(
  input: {
    playId?: string;
    signalId?: string;
    offerId: string;
    bountyId?: string | null;
    buildFunnelStack?: boolean;
    startMission?: boolean;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<EvExecuteResponse> {
  const offer = db
    .select()
    .from(affiliateOffers)
    .where(eq(affiliateOffers.id, input.offerId))
    .get();
  if (!offer) {
    throw new Error("OFFER_NOT_FOUND");
  }

  const signal = input.signalId
    ? db.select().from(researchSignals).where(eq(researchSignals.id, input.signalId)).get()
    : null;

  const angleTitle = signal
    ? `${signal.title.slice(0, 64)} · ${offer.partnerName}`
    : `${offer.partnerName}: ${offer.offerHook.slice(0, 64)}`;

  const clip = createClipRecord(
    {
      title: angleTitle,
      niche: offer.niche || signal?.niche || "tech-ai",
      sourcePlatform: "YouTube Shorts",
      durationSec: 42,
      transcript: [
        `[0-3s Hook] Stop overlooking "${signal?.title || offer.offerHook}" — watch this live breakdown.`,
        `[3-26s Proof] Step-by-step workflow using ${offer.partnerName} to eliminate manual bottlenecks.`,
        `[26-42s Mid/End CTA] Comment "KIT" or tap the link below to get our checklist (#ad).`,
      ].join("\n"),
      hookBannerText: offer.partnerName.toUpperCase().slice(0, 28),
    },
    userId
  );

  const cta = injectSmartCtaForClip(
    { clipId: clip.id, overrideOfferId: offer.id, applyToExpansionDefaults: true },
    actor,
    userId
  );

  let leadMagnetSlug: string | null = null;
  let landingPageId: string | null = null;
  let landingPageSlug: string | null = null;
  let cloakedLinkSlug: string | null = cta.cloakedLinkSlug;

  if (input.buildFunnelStack !== false) {
    const lmRes = await generateLeadMagnet(
      {
        title: `${offer.partnerName} Quick-Start Cheat Sheet`,
        format: "cheat_sheet",
        niche: offer.niche || "tech-ai",
        linkedOfferId: offer.id,
        linkedClipId: clip.id,
      },
      actor,
      userId
    );
    leadMagnetSlug = lmRes.magnet.slug;

    if (!cloakedLinkSlug) {
      const candidateGoSlug = normalizeSlug(`${offer.partnerName}-${Date.now().toString(36).slice(-4)}`);
      const link = createCloakedLink(
        {
          slug: candidateGoSlug,
          label: `${offer.partnerName} EV Play`,
          defaultOfferId: offer.id,
        },
        userId
      );
      cloakedLinkSlug = link.slug;
    }

    const existingLp = db
      .select()
      .from(landingPages)
      .where(eq(landingPages.linkedOfferId, offer.id))
      .get();
    if (existingLp) {
      landingPageId = existingLp.id;
      landingPageSlug = normalizeSlug(existingLp.slug);
    } else {
      const lpSlug = normalizeSlug(`ev-${offer.partnerName}-${Date.now().toString(36).slice(-4)}`);
      const lp = createLandingPage(
        {
          slug: lpSlug,
          niche: offer.niche || "tech-ai",
          headline: `Get the ${offer.partnerName} Creator Stack`,
          subheadline: offer.offerHook,
          leadMagnetTitle: lmRes.magnet.title,
          leadMagnetUrl: `/lm/${lmRes.magnet.slug}`,
          ctaButtonText: "Send Me The Kit",
          linkedOfferId: offer.id,
          active: false,
        },
        userId
      );
      landingPageId = lp.id;
      landingPageSlug = lp.slug;
    }
  }

  let missionId: string | null = null;
  if (input.startMission) {
    const mRes = await startMission(
      {
        prompt: `Money-Backward EV Play: ${angleTitle} (Offer ${offer.partnerName}, /lm/${leadMagnetSlug || "kit"})`,
        nicheFocus: offer.niche || "tech-ai",
        autonomyMode: "approval-gates",
        autoStart: false,
      },
      userId
    );
    missionId = mRes.mission.id;
  }

  writeAuditLog({
    actor,
    action: "ev_play_executed",
    entityType: "clip",
    entityId: clip.id,
    status: "executed",
    details: {
      playId: input.playId || null,
      offerId: offer.id,
      signalId: input.signalId || null,
      bountyId: input.bountyId || null,
      leadMagnetSlug,
      landingPageSlug,
      cloakedLinkSlug,
      missionId,
      userId: userId ?? null,
    },
  });

  return {
    playId: input.playId || `ev_${input.signalId || "manual"}_${offer.id}`,
    clipId: clip.id,
    clipTitle: clip.title,
    smartCtaCopy: cta.ctaCopy,
    leadMagnetSlug,
    landingPageId,
    landingPageSlug,
    cloakedLinkSlug,
    missionId,
  };
}
