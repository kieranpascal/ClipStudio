import { Router } from "express";
import { z } from "zod";
import {
  createDmTriggerSchema,
  evExecuteSchema,
  evMatrixQuerySchema,
  executeResurrectionSchema,
  generateLeadMagnetSchema,
  healObjectionsSchema,
  personaPanelRequestSchema,
  runWatchdogSchema,
  simulateDmCommentSchema,
  updateDmTriggerSchema,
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
import { computeEvMatrix, executeEvPlay } from "./evMatrixService";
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
import { getWatchdogStatus, runRevenueWatchdog } from "./watchdogService";
import { listUgcPacks } from "./wizardsService";

const idParamSchema = z.object({ id: z.string().trim().min(1) });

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

  router.get("/lead-magnets", (_req, res) => {
    sendOk(res, { leadMagnets: listLeadMagnets() });
  });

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
