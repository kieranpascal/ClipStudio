import { Router } from "express";
import { z } from "zod";
import {
  channelSentinelCheckSchema,
  createWaveCascadeSchema,
  deployGeoFleetSchema,
  evaluateWaveCascadeSchema,
  waveCascadeTickSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { listChannelHealthSnapshots, runChannelSentinelCheck } from "./channelSentinelService";
import { deployGeoFleetClone, listGeoFleetDeployments } from "./geoFleetService";
import { generateGoldenHourKit } from "./goldenHourService";
import {
  getFleetAutomationStatus,
  runScheduledChannelSentinelScan,
  runWaveCascadeTick,
} from "./waveCascadeAutoService";
import {
  createWaveCascade,
  evaluateAndAdvanceWaveCascade,
  listWaveCascades,
} from "./waveCascadeService";

const idParamSchema = z.object({ id: z.string().trim().min(1).max(120) });
const clipIdParamSchema = z.object({ clipId: z.string().trim().min(1).max(120) });

export function createApexDistributionRouter(): Router {
  const router = Router();

  router.get("/cascades", (_req, res) => {
    sendOk(res, { cascades: listWaveCascades() });
  });

  router.post("/cascades", validateBody(createWaveCascadeSchema), (req, res) => {
    try {
      const result = createWaveCascade(req.body, "user", req.auth?.user.id);
      const httpCode = result.status === "awaiting_approval" ? 202 : 201;
      sendOk(res, result, httpCode);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create wave cascade";
      sendError(res, msg === "CLIP_NOT_FOUND" ? 404 : 400, "WAVE_CASCADE_CREATE_FAILED", msg);
    }
  });

  router.post(
    "/cascades/:id/evaluate-advance",
    validateParams(idParamSchema),
    validateBody(evaluateWaveCascadeSchema),
    (req, res) => {
      try {
        const result = evaluateAndAdvanceWaveCascade(
          String(req.params.id),
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, result, result.status === "awaiting_approval" ? 202 : 200);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to evaluate wave cascade";
        sendError(res, msg.includes("NOT_FOUND") ? 404 : 400, "WAVE_CASCADE_ADVANCE_FAILED", msg);
      }
    }
  );

  router.post("/golden-hour/:clipId", validateParams(clipIdParamSchema), (req, res) => {
    try {
      const kit = generateGoldenHourKit(String(req.params.clipId), "user", req.auth?.user.id);
      sendOk(res, { kit });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to generate Golden Hour kit";
      sendError(res, msg === "CLIP_NOT_FOUND" ? 404 : 400, "GOLDEN_HOUR_FAILED", msg);
    }
  });

  router.get("/sentinel", (_req, res) => {
    sendOk(res, listChannelHealthSnapshots());
  });

  router.post("/sentinel/check", validateBody(channelSentinelCheckSchema), (req, res) => {
    const report = runChannelSentinelCheck(req.body, "user", req.auth?.user.id);
    sendOk(res, report);
  });

  router.post("/sentinel/scan", validateBody(channelSentinelCheckSchema), (req, res) => {
    const scan = runScheduledChannelSentinelScan(req.body, "user", req.auth?.user.id);
    sendOk(res, scan);
  });

  router.post("/cascades/tick", validateBody(waveCascadeTickSchema), (req, res) => {
    const tick = runWaveCascadeTick(req.body, "user", req.auth?.user.id);
    sendOk(res, tick, tick.awaitingApprovalCount > 0 ? 202 : 200);
  });

  router.get("/automation/status", (_req, res) => {
    sendOk(res, getFleetAutomationStatus());
  });

  router.get("/geo-fleet", (_req, res) => {
    sendOk(res, listGeoFleetDeployments());
  });

  router.post("/geo-fleet/deploy", validateBody(deployGeoFleetSchema), async (req, res) => {
    try {
      const result = await deployGeoFleetClone(req.body, "user", req.auth?.user.id);
      sendOk(res, result, result.status === "awaiting_approval" ? 202 : 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to deploy geo-fleet clone";
      sendError(res, msg === "CLIP_NOT_FOUND" ? 404 : 400, "GEO_FLEET_DEPLOY_FAILED", msg);
    }
  });

  return router;
}
