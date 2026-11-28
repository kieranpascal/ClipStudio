import { Router } from "express";
import { z } from "zod";
import { simulateDmCommentSchema, slugSchema } from "../../../shared/schemas";
import { publicRedirectRateLimiter, webhookRateLimiter } from "../../middleware/rateLimit";
import { getCspNonce } from "../../middleware/securityHeaders";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { detectDeviceType, detectGeoCountry } from "../affiliates/smartRoutingHelpers";
import { findUgcCreativePackByToken } from "../studio/ugcPackService";
import { matchIncomingComment, verifyDmWebhookSignature } from "./dmTriggerService";
import {
  recordLeadMagnetAttributionView,
  recordLeadMagnetCtaClick,
  selectLeadMagnetVariant,
} from "./leadMagnetBanditService";
import {
  findLeadMagnetBySlug,
  renderLeadMagnetHtml,
  renderLeadMagnetMarkdown,
} from "./leadMagnetService";
import { renderUgcCreativePackHtml, renderUgcPackHtml } from "./ugcHtml";
import { findUgcPackByToken } from "./wizardsService";

const slugParamSchema = z.object({ slug: slugSchema });
const tokenParamSchema = z.object({ token: z.string().trim().min(4).max(120) });

export function createPublicLeadMagnetRouter(): Router {
  const router = Router();

  router.get(
    "/:slug",
    publicRedirectRateLimiter,
    validateParams(slugParamSchema),
    (req, res) => {
      const magnet = findLeadMagnetBySlug(String(req.params.slug));
      if (!magnet || !magnet.active) {
        res
          .status(404)
          .type("html")
          .send(
            `<!doctype html><html><body style="background:#0B0E14;color:#F8FAFC;font-family:sans-serif;padding:40px;text-align:center;"><h2>Lead magnet not found</h2><p style="color:#94A3B8;">This /lm resource is unavailable.</p></body></html>`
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
      const picked = selectLeadMagnetVariant(
        magnet,
        { platform, geoCountry, deviceType },
        typeof q.variant === "string" ? q.variant : undefined
      );
      recordLeadMagnetAttributionView(magnet, {
        variantKey: picked.variantKey,
        contextKey: picked.contextKey,
        platform,
        clipId: typeof q.clip_id === "string" ? q.clip_id : null,
      });

      if (req.query.format === "md") {
        res
          .status(200)
          .type("text/markdown; charset=utf-8")
          .setHeader("Content-Disposition", `attachment; filename="${magnet.slug}.md"`)
          .send(renderLeadMagnetMarkdown(magnet));
        return;
      }
      res
        .status(200)
        .type("html")
        .send(renderLeadMagnetHtml(magnet, { ...picked, platform, cspNonce: getCspNonce(res) }));
    }
  );

  router.get(
    "/:slug/cta",
    publicRedirectRateLimiter,
    validateParams(slugParamSchema),
    (req, res) => {
      const magnet = findLeadMagnetBySlug(String(req.params.slug));
      if (!magnet || !magnet.active) {
        sendError(res, 404, "LEAD_MAGNET_NOT_FOUND", "Lead magnet not found or inactive");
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
      const variantKey: "A" | "B" = q.variant === "B" || q.variant === "b" ? "B" : "A";
      const context = { platform, geoCountry, deviceType };
      try {
        const target = recordLeadMagnetCtaClick(magnet, {
          variantKey,
          context,
          contextKey: `${platform.toLowerCase()}:${geoCountry}:${deviceType}`,
          clipId: typeof q.clip_id === "string" ? q.clip_id : null,
        });
        res.redirect(302, target);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Unsafe CTA target";
        sendError(res, 400, "UNSAFE_CTA_URL", msg);
      }
    }
  );

  return router;
}

export function createPublicUgcRouter(): Router {
  const router = Router();

  router.get(
    "/:token",
    publicRedirectRateLimiter,
    validateParams(tokenParamSchema),
    (req, res) => {
      const token = String(req.params.token);
      const studioPack = findUgcCreativePackByToken(token);
      if (studioPack) {
        res.status(200).type("html").send(renderUgcCreativePackHtml(studioPack));
        return;
      }
      const pack = findUgcPackByToken(token);
      if (!pack) {
        res
          .status(404)
          .type("html")
          .send(
            `<!doctype html><html><body style="background:#0B0E14;color:#F8FAFC;font-family:sans-serif;padding:40px;text-align:center;"><h2>UGC Creative Pack not found</h2></body></html>`
          );
        return;
      }
      res.status(200).type("html").send(renderUgcPackHtml(pack));
    }
  );

  return router;
}

export function createDmWebhookRouter(): Router {
  const router = Router();

  router.post(
    "/",
    webhookRateLimiter,
    validateBody(simulateDmCommentSchema),
    (req, res) => {
      const rawBody =
        typeof (req as unknown as { rawBody?: string }).rawBody === "string"
          ? (req as unknown as { rawBody: string }).rawBody
          : JSON.stringify(req.body);

      const sigHeader =
        (req.headers["x-clipstudio-signature"] as string | undefined) ||
        (req.headers["x-hub-signature-256"] as string | undefined) ||
        (req.headers["x-signature"] as string | undefined);

      const authCheck = verifyDmWebhookSignature(rawBody, sigHeader);
      if (!authCheck.ok) {
        sendError(res, authCheck.status, authCheck.code, authCheck.message);
        return;
      }

      const geoCountry =
        req.body.geoCountry ||
        detectGeoCountry(req.query as Record<string, unknown>, {
          countryHeader: String(req.headers["cf-ipcountry"] || req.headers["x-geo-country"] || ""),
          acceptLanguage: String(req.headers["accept-language"] || ""),
          userAgent: String(req.headers["user-agent"] || ""),
        });
      const deviceType =
        req.body.deviceType || detectDeviceType(String(req.headers["user-agent"] || ""));

      const result = matchIncomingComment({
        ...req.body,
        geoCountry,
        deviceType,
        source: "webhook",
      });
      sendOk(res, result, result.matched ? 201 : 200);
    }
  );

  return router;
}
