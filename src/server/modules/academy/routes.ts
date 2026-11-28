import { Router } from "express";
import { z } from "zod";
import { toggleAcademyStepSchema, updatePitchSlideSchema } from "../../../shared/schemas";
import { publicRedirectRateLimiter } from "../../middleware/rateLimit";
import { getCspNonce } from "../../middleware/securityHeaders";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  getAcademyCatalog,
  getUserAcademyProgress,
  toggleAcademyStepProgress,
} from "./catalogService";
import { renderPublicPitchDeckHtml } from "./pitchDeckHtml";
import { assembleLivingPitchDeck, updatePitchSlideOverride } from "./pitchDeckService";

const featureIdParam = z.object({ featureId: z.string().trim().min(1).max(80) });
const slideKeyParam = z.object({ slideKey: z.string().trim().min(1).max(80) });

export function createAcademyRouter(): Router {
  const router = Router();

  router.get("/catalog", (req, res) => {
    const userId = req.auth?.user.id || "owner";
    sendOk(res, getAcademyCatalog(userId));
  });

  router.get("/progress", (req, res) => {
    const userId = req.auth?.user.id || "owner";
    sendOk(res, getUserAcademyProgress(userId));
  });

  router.post(
    "/progress/:featureId/step",
    validateParams(featureIdParam),
    validateBody(toggleAcademyStepSchema),
    (req, res, next) => {
      try {
        const userId = req.auth?.user.id || "owner";
        const progress = toggleAcademyStepProgress(
          userId,
          String(req.params.featureId),
          req.body
        );
        sendOk(res, { progress });
      } catch (err) {
        if (err instanceof Error && err.message === "FEATURE_NOT_FOUND") {
          sendError(res, 404, "FEATURE_NOT_FOUND", "Registry feature not found");
          return;
        }
        next(err);
      }
    }
  );

  router.get("/pitch-deck", (_req, res) => {
    sendOk(res, assembleLivingPitchDeck());
  });

  router.patch(
    "/pitch-deck/slides/:slideKey",
    validateParams(slideKeyParam),
    validateBody(updatePitchSlideSchema),
    (req, res) => {
      const deck = updatePitchSlideOverride(
        String(req.params.slideKey),
        req.body,
        req.auth?.user.id
      );
      sendOk(res, deck);
    }
  );

  router.get("/pitch-deck/export-html", (_req, res) => {
    const html = renderPublicPitchDeckHtml(assembleLivingPitchDeck());
    res.setHeader("Content-Disposition", 'attachment; filename="clipstudio-v2-living-pitch.html"');
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.status(200).type("html").send(html);
  });

  return router;
}

export function createPublicPitchRouter(): Router {
  const router = Router();

  router.get("/", publicRedirectRateLimiter, (_req, res) => {
    const html = renderPublicPitchDeckHtml(assembleLivingPitchDeck(), getCspNonce(res));
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.status(200).type("html").send(html);
  });

  return router;
}
