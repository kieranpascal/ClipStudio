import { Router } from "express";
import { z } from "zod";
import { publicOptInSchema, slugSchema } from "../../../shared/schemas";
import { publicOptinRateLimiter, publicRedirectRateLimiter } from "../../middleware/rateLimit";
import { getCspNonce } from "../../middleware/securityHeaders";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { escapeHtml } from "../affiliates/urlSafety";
import { detectDeviceType, detectGeoCountry } from "../affiliates/smartRoutingHelpers";
import { selectArmForExperiment } from "../experiments/routingService";
import { processPublicOptIn, unsubscribeByToken } from "./emailService";
import {
  findLandingPageBySlug,
  recordLandingPageView,
  renderLandingPageHtml,
} from "./pagesService";

const slugParamSchema = z.object({ slug: slugSchema });
const tokenParamSchema = z.object({ token: z.string().trim().min(8).max(160) });

export function createPublicLandingRouter(): Router {
  const router = Router();

  router.get(
    "/:slug",
    publicRedirectRateLimiter,
    validateParams(slugParamSchema),
    (req, res) => {
      const page = findLandingPageBySlug(String(req.params.slug));
      if (!page || !page.active) {
        res
          .status(404)
          .type("html")
          .send(
            `<!doctype html><html><body style="background:#0B0E14;color:#F8FAFC;font-family:sans-serif;padding:40px;text-align:center;"><h2>Bridge page not found</h2><p style="color:#94A3B8;">This /lp link is inactive or unavailable.</p></body></html>`
          );
        return;
      }

      const q = req.query as Record<string, unknown>;
      const geoCountry = detectGeoCountry(q, {
        countryHeader: String(req.headers["cf-ipcountry"] || req.headers["x-geo-country"] || ""),
        acceptLanguage: String(req.headers["accept-language"] || ""),
        userAgent: String(req.headers["user-agent"] || ""),
      });
      const deviceType = detectDeviceType(String(req.headers["user-agent"] || ""));
      const platform = typeof q.platform === "string" && q.platform.trim() ? q.platform.trim() : "web";
      const picked = page.experimentId
        ? selectArmForExperiment(page.experimentId, { platform, geoCountry, deviceType })
        : null;
      recordLandingPageView(page, q, picked?.arm ?? null);
      const html = renderLandingPageHtml(page, q, picked?.arm ?? null, getCspNonce(res));
      res.status(200).type("html").send(html);
    }
  );

  return router;
}

export function createPublicFunnelsApiRouter(): Router {
  const router = Router();

  const handleOptIn = async (req: Parameters<Parameters<Router["post"]>[1]>[0], res: Parameters<Parameters<Router["post"]>[1]>[1], explicitSlug?: string) => {
    const slug = explicitSlug || req.body.slug;
    if (!slug) {
      sendError(res, 400, "VALIDATION_ERROR", "Landing page slug is required");
      return;
    }
    try {
      const baseUrl = `${req.protocol}://${req.get("host") || "localhost:3000"}`;
      const result = await processPublicOptIn({ ...req.body, slug }, baseUrl);
      sendOk(res, result, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Opt-in failed";
      if (msg === "LANDING_PAGE_NOT_FOUND") {
        sendError(res, 404, "LANDING_PAGE_NOT_FOUND", "Landing page not found or inactive");
        return;
      }
      sendError(res, 400, "OPTIN_FAILED", msg);
    }
  };

  router.post(
    "/optin",
    publicOptinRateLimiter,
    validateBody(publicOptInSchema),
    async (req, res) => {
      await handleOptIn(req, res);
    }
  );

  router.post(
    "/optin/:slug",
    publicOptinRateLimiter,
    validateParams(slugParamSchema),
    validateBody(publicOptInSchema),
    async (req, res) => {
      await handleOptIn(req, res, String(req.params.slug));
    }
  );

  const handleUnsubscribe = (
    token: string,
    req: Parameters<Parameters<Router["get"]>[1]>[0],
    res: Parameters<Parameters<Router["get"]>[1]>[1]
  ) => {
    const updated = unsubscribeByToken(token);
    if (!updated) {
      sendError(res, 404, "TOKEN_NOT_FOUND", "Invalid or expired unsubscribe token");
      return;
    }
    const wantsJson =
      req.query.format === "json" ||
      String(req.headers.accept || "").includes("application/json");
    if (wantsJson) {
      sendOk(res, { unsubscribed: true, email: updated.email, status: updated.status });
      return;
    }
    res
      .status(200)
      .type("html")
      .send(
        `<!doctype html><html><body style="background:#0B0E14;color:#F8FAFC;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;">
          <div style="max-width:420px;background:#151922;border:1px solid #252C3B;border-radius:6px;padding:24px;text-align:center;">
            <div style="font-family:monospace;font-size:11px;color:#10B981;margin-bottom:8px;">UNSUBSCRIBED</div>
            <h2 style="margin:0 0 8px;">You have been unsubscribed</h2>
            <p style="margin:0;color:#94A3B8;font-size:14px;">${escapeHtml(updated.email)} will receive no further sequence emails.</p>
          </div>
        </body></html>`
      );
  };

  router.get(
    "/unsubscribe/:token",
    publicRedirectRateLimiter,
    validateParams(tokenParamSchema),
    (req, res) => handleUnsubscribe(String(req.params.token), req, res)
  );

  router.post(
    "/unsubscribe/:token",
    publicRedirectRateLimiter,
    validateParams(tokenParamSchema),
    (req, res) => handleUnsubscribe(String(req.params.token), req, res)
  );

  return router;
}
