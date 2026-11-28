import { Router } from "express";
import { z } from "zod";
import {
  cloneFunnelStackSchema,
  createEmailSequenceSchema,
  createLandingPageSchema,
  createOfferLadderSchema,
  evaluateOfferLadderSchema,
  sendTestDripSchema,
  triggerOfferLadderUpsellSchema,
  updateEmailSequenceSchema,
  updateEmailSettingsSchema,
  updateLandingPageSchema,
  updateOfferLadderSchema,
  upsertEmailStepSchema,
} from "../../../shared/schemas";
import { computeConversionFunnelDiagnostics } from "./conversionDiagnosticsService";
import {
  createOfferLadder,
  deleteOfferLadder,
  evaluateOfferLadder,
  listOfferLadders,
  updateOfferLadder,
} from "./offerLadderService";
import {
  listUpsellTriggerEvents,
  triggerUpsellForConversionSync,
} from "./offerLadderUpsellService";
import { jobQueue } from "../../jobs/queue";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  addSequenceStep,
  createSequence,
  deleteSequence,
  deleteSequenceStep,
  listSandboxInbox,
  listSequences,
  listSubscribers,
  sendTestDripToSandbox,
  unsubscribeByToken,
  updateSequence,
  updateSequenceStep,
} from "./emailService";
import { getEmailSettings, updateEmailSettings } from "./emailTransport";
import { cloneFunnelStack } from "./cloneStackService";
import {
  createLandingPage,
  deleteLandingPage,
  listLandingPages,
  updateLandingPage,
} from "./pagesService";
import { db } from "../../db/client";
import { subscribers } from "../../db/schema";
import { eq } from "drizzle-orm";

const idParamSchema = z.object({ id: z.string().trim().min(1) });
const stepIdParamSchema = z.object({ stepId: z.string().trim().min(1) });

export function createFunnelsRouter(): Router {
  const router = Router();

  // Hosted Bridge Pages (/lp/:slug)
  router.get("/pages", (_req, res) => {
    sendOk(res, { pages: listLandingPages() });
  });

  router.post("/pages", validateBody(createLandingPageSchema), (req, res) => {
    try {
      const page = createLandingPage(req.body, req.auth?.user.id);
      sendOk(res, { page }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create landing page";
      const status = msg === "SLUG_EXISTS" ? 409 : 400;
      sendError(res, status, "LANDING_PAGE_CREATE_FAILED", msg);
    }
  });

  router.post("/clone-stack", validateBody(cloneFunnelStackSchema), (req, res) => {
    try {
      const result = cloneFunnelStack(req.body, req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to clone funnel stack";
      sendError(
        res,
        msg === "SOURCE_LANDING_PAGE_NOT_FOUND" ? 404 : 400,
        "CLONE_STACK_FAILED",
        msg
      );
    }
  });

  router.patch(
    "/pages/:id",
    validateParams(idParamSchema),
    validateBody(updateLandingPageSchema),
    (req, res) => {
      try {
        const page = updateLandingPage(String(req.params.id), req.body, req.auth?.user.id);
        if (!page) {
          sendError(res, 404, "NOT_FOUND", "Landing page not found");
          return;
        }
        sendOk(res, { page });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to update landing page";
        sendError(res, 400, "LANDING_PAGE_UPDATE_FAILED", msg);
      }
    }
  );

  router.delete("/pages/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteLandingPage(String(req.params.id), req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "NOT_FOUND", "Landing page not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  // Email Sequences & Multi-Day Drip Steps
  router.get("/sequences", (_req, res) => {
    sendOk(res, { sequences: listSequences(), emailSettings: getEmailSettings() });
  });

  router.post("/sequences", validateBody(createEmailSequenceSchema), (req, res) => {
    const sequence = createSequence(req.body, req.auth?.user.id);
    sendOk(res, { sequence }, 201);
  });

  router.patch(
    "/sequences/:id",
    validateParams(idParamSchema),
    validateBody(updateEmailSequenceSchema),
    (req, res) => {
      const sequence = updateSequence(String(req.params.id), req.body);
      if (!sequence) {
        sendError(res, 404, "NOT_FOUND", "Email sequence not found");
        return;
      }
      sendOk(res, { sequence });
    }
  );

  router.delete("/sequences/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteSequence(String(req.params.id));
    if (!deleted) {
      sendError(res, 404, "NOT_FOUND", "Email sequence not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  router.post(
    "/sequences/:id/steps",
    validateParams(idParamSchema),
    validateBody(upsertEmailStepSchema),
    (req, res) => {
      const step = addSequenceStep(String(req.params.id), req.body);
      if (!step) {
        sendError(res, 404, "NOT_FOUND", "Email sequence not found");
        return;
      }
      sendOk(res, { step }, 201);
    }
  );

  router.patch(
    "/steps/:stepId",
    validateParams(stepIdParamSchema),
    validateBody(upsertEmailStepSchema.partial()),
    (req, res) => {
      const step = updateSequenceStep(String(req.params.stepId), req.body);
      if (!step) {
        sendError(res, 404, "NOT_FOUND", "Email step not found");
        return;
      }
      sendOk(res, { step });
    }
  );

  router.delete("/steps/:stepId", validateParams(stepIdParamSchema), (req, res) => {
    const deleted = deleteSequenceStep(String(req.params.stepId));
    if (!deleted) {
      sendError(res, 404, "NOT_FOUND", "Email step not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  // Subscribers & Unsubscribe
  router.get("/subscribers", (req, res) => {
    const limit = Math.min(250, Math.max(10, Number(req.query.limit) || 100));
    sendOk(res, { subscribers: listSubscribers(limit) });
  });

  router.post("/subscribers/:id/unsubscribe", validateParams(idParamSchema), (req, res) => {
    const sub = db
      .select()
      .from(subscribers)
      .where(eq(subscribers.id, String(req.params.id)))
      .get();
    if (!sub) {
      sendError(res, 404, "NOT_FOUND", "Subscriber not found");
      return;
    }
    const updated = unsubscribeByToken(sub.unsubscribeToken);
    sendOk(res, { subscriber: updated });
  });

  // Sandbox Email Inbox & Delivery Transport Settings
  router.get("/sandbox-inbox", (req, res) => {
    const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 50));
    sendOk(res, listSandboxInbox(limit));
  });

  router.post(
    "/sandbox-inbox/test-drip",
    validateBody(sendTestDripSchema),
    async (req, res) => {
      try {
        const baseUrl = `${req.protocol}://${req.get("host") || "localhost:3000"}`;
        const delivery = await sendTestDripToSandbox({ ...req.body, baseUrl });
        sendOk(res, { delivery }, 201);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to render test drip";
        sendError(res, 404, "TEST_DRIP_FAILED", msg);
      }
    }
  );

  router.post("/sandbox-inbox/process-due", async (_req, res) => {
    const processed = await jobQueue.flushDueOnce("email_drip_send", 50);
    sendOk(res, { processed });
  });

  router.get("/email-settings", (_req, res) => {
    sendOk(res, { emailSettings: getEmailSettings() });
  });

  router.put("/email-settings", validateBody(updateEmailSettingsSchema), (req, res) => {
    try {
      const emailSettings = updateEmailSettings(req.body, req.auth?.user.id);
      sendOk(res, { emailSettings });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid email settings";
      sendError(res, 400, "MISSING_EMAIL_CREDENTIALS", msg);
    }
  });

  // Offer Ladder & Automatic Day-4 Downsell + Post-Purchase Upsell Engine
  router.get("/offer-ladders", (_req, res) => {
    sendOk(res, { ladders: listOfferLadders() });
  });

  router.get("/offer-ladders/events", (req, res) => {
    const ladderId = typeof req.query.ladderId === "string" ? req.query.ladderId : undefined;
    const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 50));
    sendOk(res, { events: listUpsellTriggerEvents(ladderId, limit) });
  });

  router.get("/conversion-diagnostics", (_req, res) => {
    sendOk(res, computeConversionFunnelDiagnostics());
  });

  router.post("/offer-ladders", validateBody(createOfferLadderSchema), (req, res) => {
    try {
      const ladder = createOfferLadder(req.body, "user", req.auth?.user.id);
      sendOk(res, { ladder }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create offer ladder";
      sendError(res, msg.includes("NOT_FOUND") ? 404 : 400, "OFFER_LADDER_CREATE_FAILED", msg);
    }
  });

  router.patch(
    "/offer-ladders/:id",
    validateParams(idParamSchema),
    validateBody(updateOfferLadderSchema),
    (req, res) => {
      const ladder = updateOfferLadder(String(req.params.id), req.body, "user", req.auth?.user.id);
      if (!ladder) {
        sendError(res, 404, "NOT_FOUND", "Offer ladder not found");
        return;
      }
      sendOk(res, { ladder });
    }
  );

  router.delete("/offer-ladders/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteOfferLadder(String(req.params.id), "user", req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "NOT_FOUND", "Offer ladder not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  router.post(
    "/offer-ladders/:id/evaluate",
    validateParams(idParamSchema),
    validateBody(evaluateOfferLadderSchema),
    async (req, res) => {
      try {
        const baseUrl = `${req.protocol}://${req.get("host") || "localhost:3000"}`;
        const result = await evaluateOfferLadder(
          String(req.params.id),
          { ...req.body, baseUrl },
          "user",
          req.auth?.user.id
        );
        sendOk(res, result, result.status === "awaiting_approval" ? 202 : 200);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Offer ladder evaluation failed";
        sendError(res, msg.includes("NOT_FOUND") ? 404 : 400, "OFFER_LADDER_EVALUATE_FAILED", msg);
      }
    }
  );

  router.post(
    "/offer-ladders/:id/trigger-upsell",
    validateParams(idParamSchema),
    validateBody(triggerOfferLadderUpsellSchema),
    (req, res) => {
      try {
        const baseUrl = `${req.protocol}://${req.get("host") || "localhost:3000"}`;
        const result = triggerUpsellForConversionSync({
          ladderId: String(req.params.id),
          subscriberId: req.body.subscriberId,
          subscriberEmail: req.body.subscriberEmail,
          liveSend: req.body.liveSend,
          approvedGateId: req.body.approvedGateId,
          baseUrl,
          actor: "user",
          userId: req.auth?.user.id,
        });
        if (result.status === "skipped") {
          sendError(
            res,
            404,
            "UPSELL_NOT_CONFIGURED",
            "Offer ladder not found or upsellOfferId is not configured"
          );
          return;
        }
        sendOk(res, result, result.status === "awaiting_approval" ? 202 : 201);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Upsell trigger failed";
        sendError(res, 400, "OFFER_LADDER_UPSELL_FAILED", msg);
      }
    }
  );

  return router;
}
