import { Router } from "express";
import { z } from "zod";
import {
  createSponsorDealSchema,
  sponsorBuyoutCalculatorSchema,
  updateMediaKitConfigSchema,
  updateSponsorDealSchema,
} from "../../../shared/schemas";
import { publicRedirectRateLimiter } from "../../middleware/rateLimit";
import { getCspNonce } from "../../middleware/securityHeaders";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { calculateSponsorBuyout } from "./buyoutCalcService";
import { renderMediaKitHtml } from "./mediakitHtml";
import {
  computeLiveMediaKitPayload,
  createSponsorDeal,
  deleteSponsorDeal,
  listSponsorDeals,
  updateMediaKitConfig,
  updateSponsorDeal,
} from "./service";

const idParamSchema = z.object({ id: z.string().trim().min(1) });

export function createSponsorsRouter(): Router {
  const router = Router();

  router.get("/", (_req, res) => {
    sendOk(res, { sponsors: listSponsorDeals() });
  });

  router.post("/", validateBody(createSponsorDealSchema), (req, res) => {
    const sponsor = createSponsorDeal(req.body, req.auth?.user.id);
    sendOk(res, { sponsor }, 201);
  });

  router.get("/mediakit", (_req, res) => {
    sendOk(res, computeLiveMediaKitPayload());
  });

  router.put("/mediakit", validateBody(updateMediaKitConfigSchema), (req, res) => {
    const config = updateMediaKitConfig(req.body, req.auth?.user.id);
    sendOk(res, { config, payload: computeLiveMediaKitPayload() });
  });

  router.post("/buyout-calculator", validateBody(sponsorBuyoutCalculatorSchema), (req, res) => {
    const result = calculateSponsorBuyout(req.body, "user", req.auth?.user.id);
    sendOk(res, result);
  });

  router.patch(
    "/:id",
    validateParams(idParamSchema),
    validateBody(updateSponsorDealSchema),
    (req, res) => {
      const sponsor = updateSponsorDeal(String(req.params.id), req.body, req.auth?.user.id);
      if (!sponsor) {
        sendError(res, 404, "NOT_FOUND", "Sponsor deal not found");
        return;
      }
      sendOk(res, { sponsor });
    }
  );

  router.delete("/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteSponsorDeal(String(req.params.id), req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "NOT_FOUND", "Sponsor deal not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  return router;
}

export function createPublicMediaKitRouter(): Router {
  const router = Router();

  router.get("/", publicRedirectRateLimiter, (_req, res) => {
    const payload = computeLiveMediaKitPayload();
    res.status(200).type("html").send(renderMediaKitHtml(payload, getCspNonce(res)));
  });

  return router;
}
