import { z } from "zod";
import {
  couponAttributionSchema,
  cloneFunnelStackSchema,
  createAffiliateOfferSchema,
  createCloakedLinkSchema,
  createClippingBountySchema,
  createEmailSequenceSchema,
  createLandingPageSchema,
  createSponsorDealSchema,
  safeHttpUrlSchema,
  slugSchema,
  smartCtaInjectSchema,
} from "../../../shared/schemas";
import { recordCouponAttribution } from "../../modules/affiliates/attributionService";
import { createBounty } from "../../modules/affiliates/bountiesService";
import { injectSmartCtaForClip } from "../../modules/affiliates/leaderboardService";
import { createCloakedLink } from "../../modules/affiliates/linksService";
import { createOffer } from "../../modules/affiliates/offersService";
import { cloneFunnelStack } from "../../modules/funnels/cloneStackService";
import {
  addSequenceStep,
  createSequence,
  sendTestDripToSandbox,
} from "../../modules/funnels/emailService";
import { createLandingPage, updateLandingPage } from "../../modules/funnels/pagesService";
import { createSponsorDeal } from "../../modules/sponsors/service";
import type { ToolDefinition } from "./types";

export const AFFILIATE_TOOL_DEFINITIONS: Record<string, ToolDefinition<any>> = {
  create_affiliate_offer: {
    name: "create_affiliate_offer",
    label: "Create Dual-Track Affiliate Offer",
    category: "monetization",
    description:
      "Create an Evergreen Recurring/LTV or Quick-Trend CPA offer with optional Amazon ASIN / TikTok Shop SKU. Draft/testing is AUTO; live active is ASK.",
    gatePolicy: "AUTO",
    resolveGatePolicy: (args) => (args.status === "active" ? "ASK" : "AUTO"),
    estCostUsd: 0,
    inputSchema: createAffiliateOfferSchema,
    formatPreview: (args) =>
      `Create ${args.track ?? "evergreen_recurring"} offer "${args.partnerName}" (${args.payoutModel ?? "monthly_recurring"}, status=${args.status ?? "active"}).`,
    execute: async (args, ctx) => {
      const offer = createOffer(args, ctx.userId);
      return {
        summary: `Created affiliate offer "${offer.partnerName}" (${offer.id}, ${offer.track}).`,
        output: { offer },
      };
    },
  },
  create_clipping_bounty: {
    name: "create_clipping_bounty",
    label: "Create Clipping Bounty Campaign",
    category: "monetization",
    description:
      "Track a Whop/Content Rewards CPM clipping bounty pool. Paused drafts are AUTO; active pools are ASK.",
    gatePolicy: "AUTO",
    resolveGatePolicy: (args) => (args.status === "paused" ? "AUTO" : "ASK"),
    estCostUsd: 0,
    inputSchema: createClippingBountySchema,
    formatPreview: (args) =>
      `Create clipping bounty "${args.brandName}" ($${args.cpmRateUsd} CPM, $${args.totalBudgetUsd} pool, max $${args.maxPayoutPerClipUsd}/clip).`,
    execute: async (args, ctx) => {
      const bounty = createBounty(args, ctx.userId);
      return {
        summary: `Created clipping bounty "${bounty.brandName}" (${bounty.id}, $${bounty.cpmRateUsd} CPM).`,
        output: { bounty },
      };
    },
  },
  mutate_live_cloaked_link: {
    name: "mutate_live_cloaked_link",
    label: "Create Live /go/:slug Link",
    category: "monetization",
    description: "Publish a live /go/:slug cloaked affiliate redirector with sub-ID tracking.",
    gatePolicy: "ASK",
    estCostUsd: 0,
    inputSchema: createCloakedLinkSchema,
    formatPreview: (args) =>
      `Publish live cloaked link /go/${args.slug} -> offer ${args.defaultOfferId}.`,
    execute: async (args, ctx) => {
      const link = createCloakedLink(args, ctx.userId);
      return {
        summary: `Published live cloaked link /go/${link.slug} (${link.id}).`,
        output: { link },
      };
    },
  },
  draft_bridge_landing_page: {
    name: "draft_bridge_landing_page",
    label: "Draft Hosted Bridge Page (/lp)",
    category: "monetization",
    description:
      "Create an inactive draft /lp/:slug opt-in bridge page with FTC/ASA disclosure and Post-Opt-In Monetization slot.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: createLandingPageSchema.omit({ active: true }),
    formatPreview: (args) =>
      `Draft bridge page /lp/${args.slug} ("${args.headline}") in inactive draft mode.`,
    execute: async (args, ctx) => {
      const page = createLandingPage({ ...args, active: false }, ctx.userId);
      return {
        summary: `Drafted bridge page /lp/${page.slug} (${page.id}, active=false).`,
        output: { page },
      };
    },
  },
  publish_landing_page: {
    name: "publish_landing_page",
    label: "Publish Live Bridge Page (/lp)",
    category: "monetization",
    description: "Activate or update a live /lp/:slug bridge page for public opt-in traffic.",
    gatePolicy: "ASK",
    estCostUsd: 0,
    inputSchema: z.object({
      pageId: z.string().trim().min(1).optional(),
      slug: slugSchema.optional(),
      headline: z.string().trim().min(1).max(180).optional(),
      leadMagnetTitle: z.string().trim().min(1).max(180).optional(),
      leadMagnetUrl: safeHttpUrlSchema.optional(),
      active: z.boolean().optional().default(true),
    }),
    formatPreview: (args) =>
      `Publish live /lp bridge page ${args.pageId || args.slug || "(target)"} (active=${args.active ?? true}).`,
    execute: async (args, ctx) => {
      if (!args.pageId && !args.slug) {
        throw new Error("Provide pageId or slug to publish a landing page.");
      }
      if (args.pageId) {
        const page = updateLandingPage(
          args.pageId,
          {
            active: args.active ?? true,
            ...(args.headline ? { headline: args.headline } : {}),
            ...(args.leadMagnetTitle ? { leadMagnetTitle: args.leadMagnetTitle } : {}),
            ...(args.leadMagnetUrl ? { leadMagnetUrl: args.leadMagnetUrl } : {}),
          },
          ctx.userId
        );
        if (!page) throw new Error("Landing page not found");
        return { summary: `Published live /lp/${page.slug} (${page.id}).`, output: { page } };
      }
      const created = createLandingPage(
        {
          slug: args.slug!,
          headline: args.headline || "Free Creator Growth Blueprint",
          leadMagnetTitle: args.leadMagnetTitle || "2026 Creator Kit",
          leadMagnetUrl: args.leadMagnetUrl ?? null,
          active: args.active ?? true,
        },
        ctx.userId
      );
      return {
        summary: `Created & published live /lp/${created.slug} (${created.id}).`,
        output: { page: created },
      };
    },
  },
  draft_email_sequence: {
    name: "draft_email_sequence",
    label: "Draft Multi-Step Email Sequence",
    category: "monetization",
    description:
      "Create a multi-step email drip sequence with Day-0 and follow-up Subject A/B variants in SQLite (no live send).",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: createEmailSequenceSchema.extend({
      initialSubjectA: z.string().trim().min(1).max(200).optional(),
      initialSubjectB: z.string().trim().max(200).optional(),
      initialBodyMarkdown: z.string().trim().min(1).max(10_000).optional(),
      previewToSandbox: z.boolean().optional().default(false),
    }),
    formatPreview: (args) =>
      `Draft email sequence "${args.name}" with Day-0 Subject A/B test step.`,
    execute: async (args, ctx) => {
      const seq = createSequence(
        {
          name: args.name,
          niche: args.niche ?? null,
          triggerLpId: args.triggerLpId ?? null,
          linkedOfferId: args.linkedOfferId ?? null,
          active: args.active ?? true,
        },
        ctx.userId
      );
      const step = addSequenceStep(seq.id, {
        stepOrder: 0,
        delayDays: 0,
        subjectA: args.initialSubjectA || `Your ${args.name} checklist is inside`,
        subjectB: args.initialSubjectB || `Quick setup guide: ${args.name}`,
        bodyMarkdown:
          args.initialBodyMarkdown ||
          `Thanks for opting in!\n\nHere is your starter workflow and partner bonus breakdown.\n\n- Step 1: Audit your first 3 seconds\n- Step 2: Tag your native product link`,
      });
      let sandboxDelivery = null;
      if (args.previewToSandbox && step) {
        sandboxDelivery = await sendTestDripToSandbox({
          sequenceId: seq.id,
          stepId: step.id,
          recipientEmail: "preview@clipstudio.local",
        });
      }
      return {
        summary: `Drafted email sequence "${seq.name}" (${seq.id}) with Day-0 A/B step.`,
        output: { sequence: seq, step, sandboxDelivery },
      };
    },
  },
  log_coupon_conversion: {
    name: "log_coupon_conversion",
    label: "Log Coupon Code Attribution",
    category: "monetization",
    description: "Record Layer-2 coupon/promo redemption conversion in attribution_events.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: couponAttributionSchema,
    formatPreview: (args) =>
      `Log $${args.amountUsd} coupon conversion (${args.couponCode}) for offer ${args.offerId}.`,
    execute: async (args, ctx) => {
      const res = recordCouponAttribution(args, ctx.userId);
      return {
        summary: `Logged coupon attribution ${res.event.id} ($${res.event.amountUsd} for ${args.couponCode}).`,
        output: res,
      };
    },
  },
  create_sponsor_deal: {
    name: "create_sponsor_deal",
    label: "Create Sponsor CRM Deal",
    category: "monetization",
    description:
      "Add a sponsor deal to Sponsors CRM. Prospect/negotiating is AUTO; active live deal is ASK.",
    gatePolicy: "AUTO",
    resolveGatePolicy: (args) => (args.status === "active" ? "ASK" : "AUTO"),
    estCostUsd: 0,
    inputSchema: createSponsorDealSchema,
    formatPreview: (args) =>
      `Add sponsor deal "${args.brand}" ($${args.estMonthlyUsd ?? 1500}/mo, status=${args.status ?? "prospect"}).`,
    execute: async (args, ctx) => {
      const sponsor = createSponsorDeal(args, ctx.userId);
      return {
        summary: `Created sponsor deal "${sponsor.brand}" (${sponsor.id}, ${sponsor.status}).`,
        output: { sponsor },
      };
    },
  },
  clone_funnel_stack: {
    name: "clone_funnel_stack",
    label: "Clone /lp + /go Funnel Stack",
    category: "monetization",
    description:
      "Atomically duplicate a /lp bridge page and its linked /go cloaked link with collision-free slugs and optional bandit experiment.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: cloneFunnelStackSchema,
    formatPreview: (args) =>
      `Clone funnel stack from landing page ${args.sourceLandingPageId}${args.attachExperiment ? " + attach bandit experiment" : ""}.`,
    execute: async (args, ctx) => {
      const res = cloneFunnelStack(args, ctx.userId);
      return {
        summary: `Cloned /lp/${res.clonedLandingPage.slug}${res.clonedCloakedLink ? ` + /go/${res.clonedCloakedLink.slug}` : ""}${res.experiment ? ` + bandit ${res.experiment.id}` : ""}.`,
        output: res,
      };
    },
  },
  inject_smart_cta: {
    name: "inject_smart_cta",
    label: "Auto-Inject Smart CTA & Commerce Tags",
    category: "monetization",
    description:
      "Match a clip's niche/script to the highest-performing /go or /lp slug plus Amazon ASIN / TikTok Shop SKU and persist to clip SEO metadata.",
    gatePolicy: "AUTO",
    estCostUsd: 0,
    inputSchema: smartCtaInjectSchema,
    formatPreview: (args) =>
      `Match and inject highest-EPC affiliate CTA & ASIN/SKU tags into clip ${args.clipId}.`,
    execute: async (args, ctx) => {
      const res = injectSmartCtaForClip(args, ctx.actor, ctx.userId);
      return {
        summary: `Injected Smart CTA (${res.matchedOffer.partnerName}) into clip ${res.clip.id}.`,
        output: res,
      };
    },
  },
};
