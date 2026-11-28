import { Router } from "express";
import { z } from "zod";
import {
  clipBatchOperationSchema,
  forkClipVariantSchema,
  studioPresetPackImportSchema,
} from "../../../shared/schemas";
import { hasTraversalPayload, isPathSegmentSafe } from "../../middleware/pathSafety";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { RENDER_PROFILES } from "../../render/renderProfiles";
import {
  executeClipBatchOperation,
  forkClipVariant,
  listClipVariants,
} from "./batchForkService";
import {
  exportStudioPresetPack,
  importStudioPresetPack,
  streamSafeMediaAsset,
} from "./presetsMediaService";

const clipIdSchema = z.object({ id: z.string().trim().min(1) });
const assetIdSchema = z.object({ assetId: z.string().trim().min(1) });

export function createStudioPhase9aRouter(): Router {
  const router = Router();

  router.post("/clips/batch", validateBody(clipBatchOperationSchema), async (req, res, next) => {
    try {
      const result = await executeClipBatchOperation(req.body, "user", req.auth?.user.id);
      sendOk(res, result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Batch operation failed";
      if (msg === "CONFIRM_DELETE_REQUIRED") {
        sendError(res, 400, "CONFIRM_DELETE_REQUIRED", "confirmDelete=true is required for batch delete");
        return;
      }
      next(err);
    }
  });

  router.post(
    "/clips/:id/fork",
    validateParams(clipIdSchema),
    validateBody(forkClipVariantSchema),
    (req, res) => {
      try {
        const result = forkClipVariant(String(req.params.id), req.body, "user", req.auth?.user.id);
        sendOk(res, result, 201);
      } catch (err) {
        sendError(res, 404, "CLIP_NOT_FOUND", err instanceof Error ? err.message : "Clip not found");
      }
    }
  );

  router.get("/clips/:id/variants", validateParams(clipIdSchema), (req, res) => {
    try {
      const result = listClipVariants(String(req.params.id));
      sendOk(res, result);
    } catch (err) {
      sendError(res, 404, "CLIP_NOT_FOUND", err instanceof Error ? err.message : "Clip not found");
    }
  });

  router.get("/presets/export", (_req, res) => {
    sendOk(res, exportStudioPresetPack());
  });

  router.post("/presets/import", validateBody(studioPresetPackImportSchema), (req, res) => {
    const pack = importStudioPresetPack(req.body, req.auth?.user.id);
    sendOk(res, pack);
  });

  router.get("/render-profiles", (_req, res) => {
    sendOk(res, { profiles: RENDER_PROFILES });
  });

  router.get("/media/:assetId/stream", validateParams(assetIdSchema), (req, res) => {
    const assetId = String(req.params.assetId);
    if (hasTraversalPayload(req.originalUrl) || !isPathSegmentSafe(assetId)) {
      sendError(res, 400, "INVALID_ASSET_ID", "Invalid media asset identifier");
      return;
    }
    streamSafeMediaAsset(assetId, req, res);
  });

  return router;
}
