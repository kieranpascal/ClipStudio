import { Router } from "express";
import { z } from "zod";
import {
  autoHealWatchdogSchema,
  createDmTriggerSchema,
  createDmTriggerVariantSchema,
  evExecuteSchema,
  evMatrixQuerySchema,
  executeResurrectionSchema,
  generateLeadMagnetSchema,
  healObjectionsSchema,
  personaPanelRequestSchema,
  probeWatchdogSchema,
  recordDmVariantConversionSchema,
  runWatchdogSchema,
  simulateDmCommentSchema,
  updateDmTriggerSchema,
  updateDmTriggerVariantSchema,
  updateLeadMagnetSplitTestSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { getMorningCeoBriefing } from "./briefingService";
import {
  createDmTrigger,
  deleteDmTrigger,
  listDmTriggers,
  matchIncomingComment,
  updateDmTrigger,
} from "./dmTriggerService";
import {
  attributeDmVariantConversion,
  createDmTriggerVariant,
  deleteDmTriggerVariant,
  listDmTriggerVariants,
  updateDmTriggerVariant,
} from "./dmVariantBanditService";
import { computeEvMatrix, executeEvPlay } from "./evMatrixService";
import {
  getLeadMagnetAnalytics,
  updateLeadMagnetSplitTest,
} from "./leadMagnetBanditService";
import {
  deleteLeadMagnet,
  generateLeadMagnet,
  listLeadMagnets,
} from "./leadMagnetService";
import { healCommentObjections } from "./objectionLoopService";
import { runPersonaPanel } from "./personaPanelService";
import {
  executeResurrection,
  getResurrectionCandidates,
} from "./resurrectionService";
import { autoHealWatchdogEntity } from "./watchdogAutoHealService";
import { listWatchdogProbeLogs, probeWatchdogDestinations } from "./watchdogProbeService";
import { getWatchdogStatus, runRevenueWatchdog } from "./watchdogService";
import { listUgcPacks } from "./wizardsService";

const idParamSchema = z.object({ id: z.string().trim().min(1) });
const variantParamSchema = z.object({
  id: z.string().trim().min(1),
  variantId: z.string().trim().min(1),
});
const entityIdParamSchema = z.object({ entityId: z.string().trim().min(1) });

export function createRevenueRouter(): Router {
  const router = Router();

  router.get("/briefing", (_req, res) => {
    sendOk(res, getMorningCeoBriefing());
  });

  router.get("/ev-matrix", (req, res) => {
    const parsed = evMatrixQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid query");
      return;
    }
    sendOk(res, computeEvMatrix(parsed.data));
  });

  router.post("/ev-matrix/execute", validateBody(evExecuteSchema), async (req, res) => {
    try {
      const result = await executeEvPlay(req.body, "user", req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to execute EV play";
      sendError(res, msg === "OFFER_NOT_FOUND" ? 404 : 400, "EV_EXECUTE_FAILED", msg);
    }
  });

  router.get("/dm-triggers", (_req, res) => {
    sendOk(res, listDmTriggers());
  });

  router.post("/dm-triggers", validateBody(createDmTriggerSchema), (req, res) => {
    const trigger = createDmTrigger(req.body, "user", req.auth?.user.id);
    sendOk(res, { trigger }, 201);
  });

  router.patch(
    "/dm-triggers/:id",
    validateParams(idParamSchema),
    validateBody(updateDmTriggerSchema),
    (req, res) => {
      const trigger = updateDmTrigger(String(req.params.id), req.body, req.auth?.user.id);
      if (!trigger) {
        sendError(res, 404, "NOT_FOUND", "DM trigger not found");
        return;
      }
      sendOk(res, { trigger });
    }
  );

  router.delete("/dm-triggers/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteDmTrigger(String(req.params.id), req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "NOT_FOUND", "DM trigger not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  router.post("/dm-triggers/simulate", validateBody(simulateDmCommentSchema), (req, res) => {
    const result = matchIncomingComment(
      { ...req.body, source: "simulator" },
      req.auth?.user.id
    );
    sendOk(res, result);
  });

  router.get("/dm-triggers/:id/variants", validateParams(idParamSchema), (req, res) => {
    const data = listDmTriggerVariants(String(req.params.id));
    if (!data) {
      sendError(res, 404, "NOT_FOUND", "DM trigger not found");
      return;
    }
    sendOk(res, data);
  });

  router.post(
    "/dm-triggers/:id/variants",
    validateParams(idParamSchema),
    validateBody(createDmTriggerVariantSchema),
    (req, res) => {
      try {
        const variant = createDmTriggerVariant(
          String(req.params.id),
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, { variant }, 201);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to create DM variant";
        sendError(
          res,
          msg === "TRIGGER_NOT_FOUND" ? 404 : 400,
          "DM_VARIANT_CREATE_FAILED",
          msg
        );
      }
    }
  );

  router.patch(
    "/dm-triggers/:id/variants/:variantId",
    validateParams(variantParamSchema),
    validateBody(updateDmTriggerVariantSchema),
    (req, res) => {
      try {
        const variant = updateDmTriggerVariant(
          String(req.params.id),
          String(req.params.variantId),
          req.body,
          req.auth?.user.id
        );
        if (!variant) {
          sendError(res, 404, "NOT_FOUND", "DM variant not found");
          return;
        }
        sendOk(res, { variant });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to update DM variant";
        sendError(res, 400, "DM_VARIANT_UPDATE_FAILED", msg);
      }
    }
  );

  router.delete(
    "/dm-triggers/:id/variants/:variantId",
    validateParams(variantParamSchema),
    (req, res) => {
      const deleted = deleteDmTriggerVariant(
        String(req.params.id),
        String(req.params.variantId),
        req.auth?.user.id
      );
      if (!deleted) {
        sendError(res, 404, "NOT_FOUND", "DM variant not found");
        return;
      }
      sendOk(res, { deleted: true });
    }
  );

  router.post(
    "/dm-triggers/:id/variants/:variantId/record-conversion",
    validateParams(variantParamSchema),
    validateBody(recordDmVariantConversionSchema),
    (req, res) => {
      const variant = attributeDmVariantConversion({
        variantId: String(req.params.variantId),
        revenueUsd: req.body.revenueUsd,
        context: {
          platform: req.body.platform,
          geoCountry: req.body.geoCountry,
          deviceType: req.body.deviceType,
        },
        actor: "user",
        userId: req.auth?.user.id,
      });
      if (!variant) {
        sendError(res, 404, "NOT_FOUND", "DM variant not found");
        return;
      }
      sendOk(res, { variant });
    }
  );

  router.get("/lead-magnets", (_req, res) => {
    sendOk(res, { leadMagnets: listLeadMagnets() });
  });

  router.get("/lead-magnets/analytics", (_req, res) => {
    sendOk(res, getLeadMagnetAnalytics());
  });

  router.patch(
    "/lead-magnets/:id/split-test",
    validateParams(idParamSchema),
    validateBody(updateLeadMagnetSplitTestSchema),
    (req, res) => {
      const magnet = updateLeadMagnetSplitTest(
        String(req.params.id),
        req.body,
        req.auth?.user.id
      );
      if (!magnet) {
        sendError(res, 404, "NOT_FOUND", "Lead magnet not found");
        return;
      }
      sendOk(res, { magnet });
    }
  );

  router.post(
    "/lead-magnets/generate",
    validateBody(generateLeadMagnetSchema),
    async (req, res) => {
      try {
        const result = await generateLeadMagnet(req.body, "user", req.auth?.user.id);
        sendOk(res, result, 201);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Lead magnet generation failed";
        sendError(res, msg.startsWith("UNSAFE_URL:") ? 400 : 500, "LEAD_MAGNET_FAILED", msg);
      }
    }
  );

  router.delete("/lead-magnets/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteLeadMagnet(String(req.params.id), req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "NOT_FOUND", "Lead magnet not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  router.get("/watchdog/status", (_req, res) => {
    sendOk(res, { report: getWatchdogStatus() });
  });

  router.post("/watchdog/run", validateBody(runWatchdogSchema), (req, res) => {
    const report = runRevenueWatchdog(req.body, "user", req.auth?.user.id);
    sendOk(res, { report });
  });

  router.get("/watchdog/probes", (req, res) => {
    const limit = Math.min(100, Math.max(5, Number(req.query.limit) || 40));
    sendOk(res, { logs: listWatchdogProbeLogs(limit) });
  });

  router.post("/watchdog/probe", validateBody(probeWatchdogSchema), async (req, res) => {
    try {
      const result = await probeWatchdogDestinations(req.body, "user", req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Watchdog probe failed";
      sendError(res, msg.startsWith("UNSAFE_URL:") ? 400 : 500, "WATCHDOG_PROBE_FAILED", msg);
    }
  });

  router.post(
    "/watchdog/auto-heal/:entityId",
    validateParams(entityIdParamSchema),
    validateBody(autoHealWatchdogSchema),
    (req, res) => {
      try {
        const result = autoHealWatchdogEntity(
          String(req.params.entityId),
          req.body,
          req.body.autonomous ? "copilot" : "user",
          req.auth?.user.id
        );
        sendOk(res, result, result.status === "awaiting_approval" ? 202 : 200);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Watchdog auto-heal failed";
        sendError(
          res,
          msg === "ENTITY_NOT_FOUND" ? 404 : 400,
          "WATCHDOG_AUTO_HEAL_FAILED",
          msg
        );
      }
    }
  );

  router.post(
    "/clips/:id/persona-panel",
    validateParams(idParamSchema),
    validateBody(personaPanelRequestSchema),
    async (req, res) => {
      try {
        const result = await runPersonaPanel(
          String(req.params.id),
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, { panel: result });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Persona panel failed";
        sendError(res, msg === "CLIP_NOT_FOUND" ? 404 : 400, "PERSONA_PANEL_FAILED", msg);
      }
    }
  );

  router.post("/objections/heal", validateBody(healObjectionsSchema), (req, res) => {
    const result = healCommentObjections(req.body, "user", req.auth?.user.id);
    sendOk(res, result, 201);
  });

  router.get("/resurrection-candidates", (_req, res) => {
    sendOk(res, getResurrectionCandidates());
  });

  router.post(
    "/resurrection/execute",
    validateBody(executeResurrectionSchema),
    async (req, res) => {
      try {
        const result = await executeResurrection(req.body, "user", req.auth?.user.id);
        sendOk(res, result, 201);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Resurrection failed";
        sendError(res, msg === "CLIP_NOT_FOUND" ? 404 : 400, "RESURRECTION_FAILED", msg);
      }
    }
  );

  router.get("/ugc-packs", (_req, res) => {
    sendOk(res, { packs: listUgcPacks() });
  });

  return router;
}
