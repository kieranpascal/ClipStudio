import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import type {
  AuditActor,
  RevenueWizardId,
  RevenueWizardRunResult,
} from "../../../shared/types";
import { db } from "../../db/client";
import {
  affiliateOffers,
  approvalGates,
  clippingBounties,
  clips,
  cloakedLinks,
} from "../../db/schema";
import { injectSmartCtaForClip } from "../affiliates/leaderboardService";
import { createCloakedLink } from "../affiliates/linksService";
import { normalizeSlug } from "../affiliates/urlSafety";
import { writeAuditLog } from "../auth/audit";
import { createClipRecord } from "../clips/service";
import {
  addSequenceStep,
  createSequence,
  sendTestDripToSandbox,
} from "../funnels/emailService";
import { createLandingPage } from "../funnels/pagesService";
import { generateTrialReelHooks, runCompliancePreflight } from "../studio/studioAiService";
import { createDmTrigger } from "./dmTriggerService";
import { generateLeadMagnet } from "./leadMagnetService";
import { executeResurrection, getResurrectionCandidates } from "./resurrectionService";
import {
  REVENUE_WIZARD_CATALOG,
  buildGuidedSteps,
  createUgcPackRecord,
  findUgcPackByToken,
  listUgcPacks,
} from "./wizardCatalog";

export { REVENUE_WIZARD_CATALOG, findUgcPackByToken, listUgcPacks };

export async function runRevenueWizard(
  input: {
    wizardId: RevenueWizardId;
    mode: "guided_preview" | "auto_execute";
    offerId?: string;
    bountyId?: string;
    clipId?: string;
    keyword?: string;
    niche?: string;
    targetLanguages?: Array<"de" | "fr" | "es" | "ja" | "pt">;
    brandName?: string;
    productName?: string;
    baseRateUsd?: number;
  },
  actor: AuditActor = "user",
  userId?: string
): Promise<RevenueWizardRunResult> {
  const steps = buildGuidedSteps(input.wizardId);
  if (input.mode === "guided_preview") {
    return {
      wizardId: input.wizardId,
      mode: "guided_preview",
      summary: `Guided preview ready for ${input.wizardId} (${steps.length} steps). Switch to 1-Click Auto to materialize drafts.`,
      steps,
      createdEntities: {},
      links: {},
      pendingAskGateIds: [],
    };
  }

  const offers = db.select().from(affiliateOffers).all().filter((o) => o.status === "active");
  const offer = (input.offerId && offers.find((o) => o.id === input.offerId)) || offers[0];
  const pendingAskGateIds: string[] = [];

  if (input.wizardId === "affiliate_sprint") {
    if (!offer) throw new Error("NO_ACTIVE_OFFERS");
    const clip = createClipRecord(
      {
        title: `${offer.partnerName} Money-Backward Sprint`,
        niche: input.niche || offer.niche || "tech-ai",
        durationSec: 40,
        transcript: `[0-3s] Stop wasting hours without ${offer.partnerName}.\n[3-26s] ${offer.offerHook} — live telemetry proof.\n[26-40s] Tap the link below to grab our free cheat sheet (#ad).`,
        hookBannerText: `${offer.partnerName.toUpperCase()} SPRINT`,
      },
      userId
    );
    const trial = await generateTrialReelHooks(clip.id, actor, userId);
    const lm = await generateLeadMagnet(
      {
        title: `${offer.partnerName} Sprint Cheat Sheet`,
        format: "cheat_sheet",
        niche: offer.niche || "tech-ai",
        linkedOfferId: offer.id,
        linkedClipId: clip.id,
      },
      actor,
      userId
    );
    let go = db.select().from(cloakedLinks).where(eq(cloakedLinks.defaultOfferId, offer.id)).get();
    if (!go) {
      const createdGo = createCloakedLink(
        {
          slug: normalizeSlug(`sprint-${offer.partnerName}-${Date.now().toString(36).slice(-3)}`),
          label: `${offer.partnerName} Sprint Link`,
          defaultOfferId: offer.id,
        },
        userId
      );
      go = db.select().from(cloakedLinks).where(eq(cloakedLinks.id, createdGo.id)).get()!;
    }
    const lpSlug = normalizeSlug(`sprint-${offer.partnerName}-${Date.now().toString(36).slice(-4)}`);
    const lp = createLandingPage(
      {
        slug: lpSlug,
        niche: offer.niche || "tech-ai",
        headline: `Unlock ${offer.partnerName} Faster`,
        subheadline: offer.offerHook,
        leadMagnetTitle: lm.magnet.title,
        leadMagnetUrl: `/lm/${lm.magnet.slug}`,
        linkedOfferId: offer.id,
        active: false,
      },
      userId
    );
    injectSmartCtaForClip({ clipId: clip.id, overrideOfferId: offer.id }, actor, userId);
    const gateId = `gate_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
    db.insert(approvalGates)
      .values({
        id: gateId,
        toolName: "publish_landing_page",
        toolArgsJson: { pageId: lp.id, slug: lp.slug, active: true },
        previewSummary: `Publish live /lp/${lp.slug} from Affiliate Sprint wizard`,
        estCostUsd: 0,
        status: "pending",
        createdAt: new Date().toISOString(),
      })
      .run();
    pendingAskGateIds.push(gateId);

    writeAuditLog({
      actor,
      action: "wizard_affiliate_sprint_executed",
      entityType: "clip",
      entityId: clip.id,
      status: "executed",
      details: { offerId: offer.id, lpSlug: lp.slug, lmSlug: lm.magnet.slug, gateId, userId: userId ?? null },
    });

    return {
      wizardId: input.wizardId,
      mode: "auto_execute",
      summary: `Affiliate Sprint built clip (${clip.id}), ${trial.variants.length} hooks, /lm/${lm.magnet.slug}, draft /lp/${lp.slug} (ASK gate ${gateId}).`,
      steps,
      createdEntities: { clipId: clip.id, leadMagnetId: lm.magnet.id, landingPageId: lp.id, goSlug: normalizeSlug(go.slug) },
      links: {
        leadMagnetUrl: `/lm/${lm.magnet.slug}`,
        landingPageUrl: `/lp/${lp.slug}`,
        cloakedGoUrl: `/go/${normalizeSlug(go.slug)}`,
      },
      pendingAskGateIds,
    };
  }

  if (input.wizardId === "bounty_hunter") {
    const bounties = db.select().from(clippingBounties).all().filter((b) => b.status === "active" && b.totalBudgetUsd - b.earnedUsd > 10);
    const bounty = (input.bountyId && bounties.find((b) => b.id === input.bountyId)) || bounties[0];
    if (!bounty) throw new Error("NO_ACTIVE_BOUNTIES");
    const remaining = Math.max(0, bounty.totalBudgetUsd - bounty.earnedUsd);
    const requiredTags = bounty.requiredHashtagsOrLogo || `#${normalizeSlug(bounty.brandName)} #ad`;
    const clip = createClipRecord(
      {
        title: `${bounty.brandName} Bounty Cut ($${bounty.cpmRateUsd} CPM)`,
        niche: input.niche || "gaming",
        sourcePlatform: bounty.platform,
        durationSec: bounty.platform.toLowerCase().includes("tiktok") ? 66 : 38,
        transcript: `[0-3s] ${bounty.brandName} highlight moment.\n[3-30s] Fast breakdown meeting rules: ${bounty.complianceRules || "Clean visual proof"}.\n[30s+] Required tags: ${requiredTags} #ad`,
        hookBannerText: `${bounty.brandName.toUpperCase()} BOUNTY`,
      },
      userId
    );
    const trial = await generateTrialReelHooks(clip.id, actor, userId);
    const compliance = runCompliancePreflight(clip.id, { targetPlatform: bounty.platform }, actor, userId);
    writeAuditLog({
      actor,
      action: "wizard_bounty_hunter_executed",
      entityType: "clip",
      entityId: clip.id,
      status: "executed",
      details: { bountyId: bounty.id, remainingPoolUsd: remaining, complianceScore: compliance.compliance.score, userId: userId ?? null },
    });
    return {
      wizardId: input.wizardId,
      mode: "auto_execute",
      summary: `Bounty Hunter built compliant ${bounty.platform} clip (${clip.id}) + ${trial.variants.length} hooks for ${bounty.brandName} ($${remaining.toFixed(0)} pool left).`,
      steps,
      createdEntities: { clipId: clip.id, bountyId: bounty.id, complianceScore: compliance.compliance.score, requiredTags },
      links: {},
      pendingAskGateIds,
    };
  }

  if (input.wizardId === "comment_to_dm") {
    const keyword = (input.keyword || "KIT").trim().toUpperCase();
    const lm = await generateLeadMagnet(
      {
        title: `${offer?.partnerName || "Creator"} ${keyword} Starter Kit`,
        format: "checklist",
        niche: input.niche || offer?.niche || "tech-ai",
        linkedOfferId: offer?.id ?? null,
      },
      actor,
      userId
    );
    const lpSlug = normalizeSlug(`dm-${keyword}-${Date.now().toString(36).slice(-4)}`);
    const lp = createLandingPage(
      {
        slug: lpSlug,
        niche: input.niche || offer?.niche || "tech-ai",
        headline: `Grab Your ${keyword} Workflow Checklist`,
        leadMagnetTitle: lm.magnet.title,
        leadMagnetUrl: `/lm/${lm.magnet.slug}`,
        linkedOfferId: offer?.id ?? null,
        active: true,
      },
      userId
    );
    const seq = createSequence(
      {
        name: `DM ${keyword} Day-0 Drip`,
        niche: input.niche || "tech-ai",
        triggerLpId: lp.id,
        linkedOfferId: offer?.id ?? null,
        active: true,
      },
      userId
    );
    const step = addSequenceStep(seq.id, {
      stepOrder: 0,
      delayDays: 0,
      subjectA: `Here is your ${keyword} checklist + bonus link`,
      subjectB: `Your ${keyword} toolkit is ready`,
      bodyMarkdown: `Welcome! Access your checklist at /lm/${lm.magnet.slug}. (#ad)`,
    });
    const sandbox = step
      ? await sendTestDripToSandbox({
          sequenceId: seq.id,
          stepId: step.id,
          recipientEmail: `dm-${keyword.toLowerCase()}@sandbox.local`,
        })
      : null;
    const trigger = createDmTrigger(
      {
        keyword,
        matchMode: "contains",
        linkedLandingPageId: lp.id,
        linkedOfferId: offer?.id ?? null,
        dmOpeningMessage: `Hey {handle}! Sent your ${keyword} checklist here`,
        dmFollowupMessage: `Did the ${keyword} kit load cleanly for you?`,
      },
      actor,
      userId
    );
    return {
      wizardId: input.wizardId,
      mode: "auto_execute",
      summary: `Comment-to-DM Machine wired keyword "${keyword}" -> /lp/${lp.slug} -> /lm/${lm.magnet.slug} + Day-0 Sandbox drip.`,
      steps,
      createdEntities: {
        triggerId: trigger.id,
        leadMagnetId: lm.magnet.id,
        landingPageId: lp.id,
        sequenceId: seq.id,
        sandboxDeliveryId: sandbox?.id ?? null,
      },
      links: { leadMagnetUrl: `/lm/${lm.magnet.slug}`, landingPageUrl: `/lp/${lp.slug}` },
      pendingAskGateIds,
    };
  }

  if (input.wizardId === "resurrection_geoclone") {
    const candidates = getResurrectionCandidates();
    const targetClipId =
      input.clipId ||
      candidates.geoCloneWinners[0]?.clipId ||
      candidates.stalledHighEpc[0]?.clipId ||
      db.select().from(clips).get()?.id;
    if (!targetClipId) throw new Error("NO_CLIPS_AVAILABLE");
    const useGeo = Boolean(input.targetLanguages && input.targetLanguages.length > 0) || candidates.geoCloneWinners.some((c) => c.clipId === targetClipId);
    const res = await executeResurrection(
      {
        clipId: targetClipId,
        mode: useGeo ? "geo_language_clone" : "trial_reel_relaunch",
        locales: input.targetLanguages || ["de", "es", "fr"],
      },
      actor,
      userId
    );
    return {
      wizardId: input.wizardId,
      mode: "auto_execute",
      summary: res.summary,
      steps,
      createdEntities: { ...res },
      links: res.updatedGoSlugs[0] ? { cloakedGoUrl: `/go/${res.updatedGoSlugs[0]}` } : {},
      pendingAskGateIds,
    };
  }

  const brandName = input.brandName?.trim() || offer?.partnerName || "CreatorStack Pro";
  const productName = input.productName?.trim() || offer?.offerHook || "Creator Workflow Suite";
  const baseRateUsd = Number(input.baseRateUsd || 850);
  const pack = createUgcPackRecord(
    {
      brandName,
      productName,
      niche: input.niche || offer?.niche || "tech-ai",
      linkedOfferId: offer?.id ?? null,
      baseRateUsd,
    },
    actor,
    userId
  );

  return {
    wizardId: input.wizardId,
    mode: "auto_execute",
    summary: `Built 3×2×2 Brand UGC Creative Pack for ${brandName} (Buyout $${pack.buyoutUsd}) at /ugc/${pack.token}.`,
    steps,
    createdEntities: { ugcPackId: pack.id, token: pack.token, buyoutUsd: pack.buyoutUsd },
    links: { ugcPreviewUrl: `/ugc/${pack.token}` },
    pendingAskGateIds,
  };
}
