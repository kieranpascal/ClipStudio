import { Router } from "express";
import { z } from "zod";
import { postbackPayloadSchema, slugSchema } from "../../../shared/schemas";
import { publicRedirectRateLimiter, webhookRateLimiter } from "../../middleware/rateLimit";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { processS2sPostback } from "./attributionService";
import { resolveCloakedRedirect } from "./linksService";

const slugParamSchema = z.object({ slug: slugSchema });
const networkParamSchema = z.object({
  network: z.string().trim().min(1).max(60),
});

export function createPublicRedirectRouter(): Router {
  const router = Router();

  router.get(
    "/:slug",
    publicRedirectRateLimiter,
    validateParams(slugParamSchema),
    (req, res) => {
      try {
        const result = resolveCloakedRedirect(
          String(req.params.slug),
          req.query as Record<string, unknown>,
          {
            countryHeader: String(
              req.headers["cf-ipcountry"] || req.headers["x-geo-country"] || ""
            ),
            acceptLanguage: String(req.headers["accept-language"] || ""),
            userAgent: String(req.headers["user-agent"] || ""),
          }
        );
        const fwdProto = String(req.headers["x-forwarded-proto"] || "")
          .split(",")[0]
          .trim()
          .toLowerCase();
        const isHttps =
          req.secure || fwdProto === "https" || process.env.COOKIE_SECURE === "true";
        res.cookie("cs_click_id", result.clickId, {
          httpOnly: true,
          sameSite: "lax",
          secure: isHttps,
          maxAge: 30 * 24 * 60 * 60 * 1000,
          path: "/",
        });
        res.redirect(302, result.redirectUrl);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Redirect error";
        if (msg === "LINK_NOT_FOUND" || msg === "OFFER_NOT_FOUND") {
          sendError(res, 404, "LINK_NOT_FOUND", "Cloaked link not found or inactive");
          return;
        }
        if (msg.startsWith("UNSAFE_URL:")) {
          sendError(res, 400, "UNSAFE_TARGET_URL", msg);
          return;
        }
        sendError(res, 500, "REDIRECT_FAILED", msg);
      }
    }
  );

  return router;
}

export function createWebhooksRouter(): Router {
  const router = Router();

  router.post(
    "/postback/:network",
    webhookRateLimiter,
    validateParams(networkParamSchema),
    validateBody(postbackPayloadSchema),
    (req, res) => {
      const network = String(req.params.network);
      const rawBody =
        typeof (req as unknown as { rawBody?: string }).rawBody === "string"
          ? (req as unknown as { rawBody: string }).rawBody
          : JSON.stringify(req.body);

      const sigHeader =
        (req.headers["x-clipstudio-signature"] as string | undefined) ||
        (req.headers["x-webhook-signature"] as string | undefined) ||
        (req.headers["x-hub-signature-256"] as string | undefined) ||
        (req.headers["x-signature"] as string | undefined);

      const tokenHeaderOrQuery =
        (req.headers["x-webhook-token"] as string | undefined) ||
        (req.headers["x-postback-secret"] as string | undefined) ||
        (typeof req.query.token === "string" ? req.query.token : undefined);

      const result = processS2sPostback({
        network,
        rawBody,
        payload: req.body as Record<string, unknown>,
        signatureHeader: sigHeader,
        tokenHeaderOrQuery,
      });

      if (!result.ok) {
        sendError(res, result.status, result.code, result.message);
        return;
      }
      sendOk(res, { duplicate: result.duplicate, event: result.event }, result.duplicate ? 200 : 201);
    }
  );

  return router;
}
