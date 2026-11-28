import { Router } from "express";
import { z } from "zod";
import { simulateDmCommentSchema, slugSchema } from "../../../shared/schemas";
import { publicRedirectRateLimiter, webhookRateLimiter } from "../../middleware/rateLimit";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { matchIncomingComment, verifyDmWebhookSignature } from "./dmTriggerService";
import {
  findLeadMagnetBySlug,
  recordLeadMagnetView,
  renderLeadMagnetHtml,
  renderLeadMagnetMarkdown,
} from "./leadMagnetService";
import { findUgcCreativePackByToken } from "../studio/ugcPackService";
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
      recordLeadMagnetView(magnet.id);
      if (req.query.format === "md") {
        res
          .status(200)
          .type("text/markdown; charset=utf-8")
          .setHeader("Content-Disposition", `attachment; filename="${magnet.slug}.md"`)
          .send(renderLeadMagnetMarkdown(magnet));
        return;
      }
      res.status(200).type("html").send(renderLeadMagnetHtml(magnet));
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
        sendError(res, 401, "WEBHOOK_AUTH_FAILED", authCheck.message);
        return;
      }

      const result = matchIncomingComment({ ...req.body, source: "webhook" });
      sendOk(res, result, result.matched ? 201 : 200);
    }
  );

  return router;
}
