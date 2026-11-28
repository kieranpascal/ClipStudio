import { Router } from "express";
import { z } from "zod";
import {
  batchTemplateSchema,
  createClipSchema,
  updateClipSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  applyBatchTemplateToClips,
  createClipRecord,
  deleteClipRecord,
  getClipWithAssets,
  listClips,
  updateClipRecord,
} from "./service";

const idParamSchema = z.object({ id: z.string().trim().min(1) });

export function createClipsRouter(): Router {
  const router = Router();

  router.get("/", (req, res) => {
    const format = typeof req.query.format === "string" ? req.query.format : undefined;
    const qaStatus = typeof req.query.qaStatus === "string" ? req.query.qaStatus : undefined;
    const niche = typeof req.query.niche === "string" ? req.query.niche : undefined;
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const rows = listClips({ format, qaStatus, niche, search });
    sendOk(res, { clips: rows, total: rows.length });
  });

  router.get("/:id", validateParams(idParamSchema), (req, res) => {
    const result = getClipWithAssets(String(req.params.id));
    if (!result) {
      sendError(res, 404, "NOT_FOUND", "Clip not found");
      return;
    }
    sendOk(res, result);
  });

  router.post("/", validateBody(createClipSchema), (req, res) => {
    const clip = createClipRecord(req.body, req.auth?.user.id);
    sendOk(res, { clip }, 201);
  });

  router.post("/batch-template", validateBody(batchTemplateSchema), (req, res) => {
    const result = applyBatchTemplateToClips(req.body);
    sendOk(res, result);
  });

  router.patch(
    "/:id",
    validateParams(idParamSchema),
    validateBody(updateClipSchema),
    (req, res) => {
      const updated = updateClipRecord(String(req.params.id), req.body);
      if (!updated) {
        sendError(res, 404, "NOT_FOUND", "Clip not found");
        return;
      }
      sendOk(res, { clip: updated });
    }
  );

  router.delete("/:id", validateParams(idParamSchema), (req, res) => {
    const ok = deleteClipRecord(String(req.params.id));
    if (!ok) {
      sendError(res, 404, "NOT_FOUND", "Clip not found");
      return;
    }
    sendOk(res, { deleted: true, id: String(req.params.id) });
  });

  return router;
}
