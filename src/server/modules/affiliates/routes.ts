import { Router } from "express";
import { z } from "zod";
import {
  couponAttributionSchema,
  createAffiliateOfferSchema,
  createCloakedLinkSchema,
  createClippingBountySchema,
  csvAttributionImportSchema,
  recordBountyPayoutSchema,
  smartCtaInjectSchema,
  testPostbackSchema,
  updateAffiliateOfferSchema,
  updateCloakedLinkSchema,
  updateClippingBountySchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  fireSignedTestPostback,
  listAttributionEvents,
  recordCouponAttribution,
} from "./attributionService";
import { importAttributionCsv } from "./csvReconciler";
import {
  createBounty,
  deleteBounty,
  listBounties,
  recordBountyPayout,
  updateBounty,
} from "./bountiesService";
import {
  createCloakedLink,
  deleteCloakedLink,
  listCloakedLinks,
  updateCloakedLink,
} from "./linksService";
import {
  createOffer,
  deleteOffer,
  listOffersWithStats,
  updateOffer,
} from "./offersService";
import { getAffiliateLeaderboard, injectSmartCtaForClip } from "./leaderboardService";

const idParamSchema = z.object({ id: z.string().trim().min(1) });

export function createAffiliatesRouter(): Router {
  const router = Router();

  // Dual-Track Offers & Native Commerce Tagging
  router.get("/offers", (_req, res) => {
    sendOk(res, listOffersWithStats());
  });

  router.get("/leaderboard", (_req, res) => {
    sendOk(res, getAffiliateLeaderboard());
  });

  router.post("/smart-cta", validateBody(smartCtaInjectSchema), (req, res) => {
    try {
      const result = injectSmartCtaForClip(req.body, "user", req.auth?.user.id);
      sendOk(res, result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Smart CTA injection failed";
      sendError(res, msg === "CLIP_NOT_FOUND" ? 404 : 400, "SMART_CTA_FAILED", msg);
    }
  });

  router.post("/offers", validateBody(createAffiliateOfferSchema), (req, res) => {
    try {
      const offer = createOffer(req.body, req.auth?.user.id);
      sendOk(res, { offer }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create offer";
      sendError(res, msg.startsWith("UNSAFE_URL:") ? 400 : 500, "OFFER_CREATE_FAILED", msg);
    }
  });

  router.patch(
    "/offers/:id",
    validateParams(idParamSchema),
    validateBody(updateAffiliateOfferSchema),
    (req, res) => {
      try {
        const offer = updateOffer(String(req.params.id), req.body, req.auth?.user.id);
        if (!offer) {
          sendError(res, 404, "NOT_FOUND", "Affiliate offer not found");
          return;
        }
        sendOk(res, { offer });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to update offer";
        sendError(res, msg.startsWith("UNSAFE_URL:") ? 400 : 500, "OFFER_UPDATE_FAILED", msg);
      }
    }
  );

  router.delete("/offers/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteOffer(String(req.params.id), req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "NOT_FOUND", "Affiliate offer not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  // Paid Clipping Bounties & Content Rewards
  router.get("/bounties", (_req, res) => {
    sendOk(res, listBounties());
  });

  router.post("/bounties", validateBody(createClippingBountySchema), (req, res) => {
    try {
      const bounty = createBounty(req.body, req.auth?.user.id);
      sendOk(res, { bounty }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create bounty";
      sendError(res, msg.startsWith("UNSAFE_URL:") ? 400 : 500, "BOUNTY_CREATE_FAILED", msg);
    }
  });

  router.patch(
    "/bounties/:id",
    validateParams(idParamSchema),
    validateBody(updateClippingBountySchema),
    (req, res) => {
      try {
        const bounty = updateBounty(String(req.params.id), req.body, req.auth?.user.id);
        if (!bounty) {
          sendError(res, 404, "NOT_FOUND", "Clipping bounty not found");
          return;
        }
        sendOk(res, { bounty });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to update bounty";
        sendError(res, msg.startsWith("UNSAFE_URL:") ? 400 : 500, "BOUNTY_UPDATE_FAILED", msg);
      }
    }
  );

  router.post(
    "/bounties/:id/payout",
    validateParams(idParamSchema),
    validateBody(recordBountyPayoutSchema),
    (req, res) => {
      try {
        const result = recordBountyPayout(String(req.params.id), req.body, req.auth?.user.id);
        if (!result) {
          sendError(res, 404, "NOT_FOUND", "Clipping bounty not found");
          return;
        }
        sendOk(res, result, 201);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to record bounty payout";
        sendError(res, 400, "BOUNTY_PAYOUT_FAILED", msg);
      }
    }
  );

  router.delete("/bounties/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteBounty(String(req.params.id), req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "NOT_FOUND", "Clipping bounty not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  // Cloaked Links (/go/:slug)
  router.get("/links", (_req, res) => {
    sendOk(res, { links: listCloakedLinks() });
  });

  router.post("/links", validateBody(createCloakedLinkSchema), (req, res) => {
    try {
      const link = createCloakedLink(req.body, req.auth?.user.id);
      sendOk(res, { link }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create cloaked link";
      const status = msg === "SLUG_EXISTS" ? 409 : 400;
      sendError(res, status, "LINK_CREATE_FAILED", msg);
    }
  });

  router.patch(
    "/links/:id",
    validateParams(idParamSchema),
    validateBody(updateCloakedLinkSchema),
    (req, res) => {
      try {
        const link = updateCloakedLink(String(req.params.id), req.body, req.auth?.user.id);
        if (!link) {
          sendError(res, 404, "NOT_FOUND", "Cloaked link not found");
          return;
        }
        sendOk(res, { link });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to update link";
        sendError(res, 400, "LINK_UPDATE_FAILED", msg);
      }
    }
  );

  router.delete("/links/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteCloakedLink(String(req.params.id), req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "NOT_FOUND", "Cloaked link not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  // 3-Layer Attribution Ledger
  router.get("/attributions", (req, res) => {
    const limit = Math.min(200, Math.max(10, Number(req.query.limit) || 60));
    const eventType =
      typeof req.query.eventType === "string" && req.query.eventType.trim()
        ? req.query.eventType.trim()
        : undefined;
    sendOk(res, listAttributionEvents(limit, eventType));
  });

  router.post(
    "/attributions/coupon",
    validateBody(couponAttributionSchema),
    (req, res) => {
      try {
        const result = recordCouponAttribution(req.body, req.auth?.user.id);
        sendOk(res, result, result.duplicate ? 200 : 201);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Coupon attribution failed";
        sendError(res, msg === "OFFER_NOT_FOUND" ? 404 : 400, "COUPON_ATTRIBUTION_FAILED", msg);
      }
    }
  );

  router.post(
    "/attributions/import-csv",
    validateBody(csvAttributionImportSchema),
    (req, res) => {
      try {
        const result = importAttributionCsv(req.body, req.auth?.user.id);
        sendOk(res, result, 201);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "CSV import failed";
        sendError(res, 400, "CSV_IMPORT_FAILED", msg);
      }
    }
  );

  router.post(
    "/attributions/test-postback",
    validateBody(testPostbackSchema),
    (req, res) => {
      try {
        const result = fireSignedTestPostback(req.body, req.auth?.user.id);
        if (!result.ok) {
          sendError(res, result.status, result.code, result.message);
          return;
        }
        sendOk(res, { duplicate: result.duplicate, event: result.event }, 201);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Test postback failed";
        sendError(res, 400, "TEST_POSTBACK_FAILED", msg);
      }
    }
  );

  return router;
}
