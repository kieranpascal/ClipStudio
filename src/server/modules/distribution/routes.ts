import { Router } from "express";
import { z } from "zod";
import {
  createChannelFleetSchema,
  expand12PlatformsSchema,
  graduateTrialReelSchema,
  reorderQueueSchema,
  scheduleClipSchema,
  triggerPublishSchema,
  updateChannelFleetSchema,
  upsertSyndicationRuleSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { createApexDistributionRouter } from "./apexDistributionRoutes";
import { createOmnibusDistributionRouter } from "./omnibusDistributionRoutes";
import { expandTo12Platforms } from "./expansionService";
import {
  addChannelToFleet,
  deleteChannelFromFleet,
  listChannelFleet,
  updateChannelInFleet,
} from "./fleetService";
import {
  getPublishQueue,
  reorderPublishQueue,
  scheduleClipInQueue,
  triggerClipPublish,
} from "./queueService";
import { getClipPublishReadiness } from "./readinessService";
import {
  deleteSyndicationRule,
  dryRunSyndicationRule,
  graduateTrialReelOutward,
  listSyndicationRules,
  upsertSyndicationRule,
} from "./syndicationService";

const idParamSchema = z.object({ id: z.string().trim().min(1).max(120) });
const clipIdParamSchema = z.object({ clipId: z.string().trim().min(1).max(120) });

export function createDistributionRouter(): Router {
  const router = Router();

  router.get("/queue", (_req, res) => {
    sendOk(res, { items: getPublishQueue() });
  });

  router.get(
    "/queue/:clipId/readiness",
    validateParams(clipIdParamSchema),
    (req, res) => {
      try {
        const targetPlatform =
          typeof req.query.platform === "string" && req.query.platform.trim()
            ? req.query.platform.trim()
            : undefined;
        const readiness = getClipPublishReadiness(req.params.clipId, targetPlatform);
        sendOk(res, readiness);
      } catch (err) {
        sendError(
          res,
          404,
          "NOT_FOUND",
          err instanceof Error ? err.message : "Clip not found"
        );
      }
    }
  );

  router.post("/queue/schedule", validateBody(scheduleClipSchema), (req, res) => {
    try {
      const result = scheduleClipInQueue(req.body, "user", req.auth?.user.id);
      sendOk(res, result);
    } catch (err) {
      sendError(res, 404, "SCHEDULE_FAILED", err instanceof Error ? err.message : "Failed to schedule clip");
    }
  });

  router.post("/queue/reorder", validateBody(reorderQueueSchema), (req, res) => {
    const result = reorderPublishQueue(req.body.orderedClipIds, "user", req.auth?.user.id);
    sendOk(res, result);
  });

  router.post(
    "/queue/:clipId/publish",
    validateParams(clipIdParamSchema),
    validateBody(triggerPublishSchema),
    (req, res) => {
      try {
        const out = triggerClipPublish(
          String(req.params.clipId),
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, out, out.status === "awaiting_approval" ? 202 : 200);
      } catch (err) {
        sendError(res, 404, "PUBLISH_FAILED", err instanceof Error ? err.message : "Failed to publish clip");
      }
    }
  );

  router.get("/syndication", (_req, res) => {
    sendOk(res, { rules: listSyndicationRules() });
  });

  router.post("/syndication", validateBody(upsertSyndicationRuleSchema), (req, res) => {
    const rule = upsertSyndicationRule(req.body, "user", req.auth?.user.id);
    sendOk(res, { rule }, 201);
  });

  router.delete("/syndication/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteSyndicationRule(String(req.params.id), "user", req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "RULE_NOT_FOUND", "Syndication rule not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  router.post("/syndication/:id/dry-run", validateParams(idParamSchema), (req, res) => {
    try {
      const result = dryRunSyndicationRule(String(req.params.id));
      sendOk(res, result);
    } catch (err) {
      sendError(res, 404, "DRY_RUN_FAILED", err instanceof Error ? err.message : "Rule not found");
    }
  });

  router.post("/syndication/graduate-trial", validateBody(graduateTrialReelSchema), (req, res) => {
    try {
      const out = graduateTrialReelOutward(req.body, "user", req.auth?.user.id);
      sendOk(res, out, out.status === "awaiting_approval" ? 202 : 200);
    } catch (err) {
      sendError(res, 404, "GRADUATE_FAILED", err instanceof Error ? err.message : "Failed to graduate Trial Reel");
    }
  });

  router.post("/expand", validateBody(expand12PlatformsSchema), (req, res) => {
    const result = expandTo12Platforms(req.body, "user", req.auth?.user.id);
    sendOk(res, result);
  });

  router.get("/fleet", (_req, res) => {
    sendOk(res, { channels: listChannelFleet() });
  });

  router.post("/fleet", validateBody(createChannelFleetSchema), (req, res) => {
    const channel = addChannelToFleet(req.body, "user", req.auth?.user.id);
    sendOk(res, { channel }, 201);
  });

  router.patch(
    "/fleet/:id",
    validateParams(idParamSchema),
    validateBody(updateChannelFleetSchema),
    (req, res) => {
      const updated = updateChannelInFleet(String(req.params.id), req.body, "user", req.auth?.user.id);
      if (!updated) {
        sendError(res, 404, "CHANNEL_NOT_FOUND", "Channel not found in fleet");
        return;
      }
      sendOk(res, { channel: updated });
    }
  );

  router.delete("/fleet/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteChannelFromFleet(String(req.params.id), "user", req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "CHANNEL_NOT_FOUND", "Channel not found in fleet");
      return;
    }
    sendOk(res, { deleted: true });
  });

  router.use(createApexDistributionRouter());
  router.use(createOmnibusDistributionRouter());

  return router;
}
