import { Router } from "express";
import { z } from "zod";
import {
  facelessCreateSchema,
  longFormGraduateSchema,
  longFormUpdateSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  buildFacelessShort,
  deleteLongFormBlueprint,
  graduateShortToLongForm,
  listLongFormOverview,
  updateLongFormBlueprint,
} from "./service";

const blueprintIdSchema = z.object({ id: z.string().trim().min(1) });

export function createLongFormRouter(): Router {
  const router = Router();

  router.get("/blueprints", (_req, res) => {
    sendOk(res, listLongFormOverview());
  });

  router.post("/faceless", validateBody(facelessCreateSchema), async (req, res, next) => {
    try {
      const result = await buildFacelessShort(req.body, "user", req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      next(err);
    }
  });

  router.post("/graduate", validateBody(longFormGraduateSchema), async (req, res, next) => {
    try {
      const result = await graduateShortToLongForm(req.body, "user", req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    "/blueprints/:id",
    validateParams(blueprintIdSchema),
    validateBody(longFormUpdateSchema),
    (req, res) => {
      const updated = updateLongFormBlueprint(String(req.params.id), req.body);
      if (!updated) {
        sendError(res, 404, "NOT_FOUND", "Long-form blueprint not found");
        return;
      }
      sendOk(res, { blueprint: updated });
    }
  );

  router.delete("/blueprints/:id", validateParams(blueprintIdSchema), (req, res) => {
    const ok = deleteLongFormBlueprint(String(req.params.id));
    if (!ok) {
      sendError(res, 404, "NOT_FOUND", "Long-form blueprint not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  return router;
}
