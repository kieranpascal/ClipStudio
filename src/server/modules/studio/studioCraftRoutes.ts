import { Router } from "express";
import { z } from "zod";
import {
  autoJumpCutRequestSchema,
  createUgcCreativePackSchema,
  enhanceScrollStopRequestSchema,
  extractFilmstripRequestSchema,
  midClipCtaPlacementSchema,
  updateUgcCreativePackSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  enhanceClipScrollStop,
  extractClipFilmstrip,
  resolveSafeFramePath,
  updateMidClipCtaPlacement,
} from "../../render/frameStripService";
import { runAutoJumpCut } from "../../render/jumpCutRenderer";
import {
  createUgcCreativePack,
  deleteUgcCreativePack,
  listUgcCreativePacks,
  updateUgcCreativePack,
} from "./ugcPackService";

const clipIdSchema = z.object({ id: z.string().trim().min(1) });
const packIdSchema = z.object({ packId: z.string().trim().min(1) });

export function createStudioCraftRouter(): Router {
  const router = Router();

  router.post(
    "/clips/:id/auto-jumpcut",
    validateParams(clipIdSchema),
    validateBody(autoJumpCutRequestSchema),
    async (req, res, next) => {
      try {
        const result = await runAutoJumpCut(
          String(req.params.id),
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, result, 201);
      } catch (err) {
        if (err instanceof Error && err.message === "CLIP_NOT_FOUND") {
          sendError(res, 404, "CLIP_NOT_FOUND", "Clip not found");
          return;
        }
        next(err);
      }
    }
  );

  router.post(
    "/clips/:id/extract-filmstrip",
    validateParams(clipIdSchema),
    validateBody(extractFilmstripRequestSchema),
    async (req, res, next) => {
      try {
        const result = await extractClipFilmstrip(
          String(req.params.id),
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, result, 201);
      } catch (err) {
        if (err instanceof Error && err.message === "CLIP_NOT_FOUND") {
          sendError(res, 404, "CLIP_NOT_FOUND", "Clip not found");
          return;
        }
        next(err);
      }
    }
  );

  router.get("/frames/:clipId/:frameName", (req, res) => {
    const resolved = resolveSafeFramePath(
      String(req.params.clipId),
      String(req.params.frameName),
      req.originalUrl
    );
    if (!resolved.ok) {
      sendError(
        res,
        resolved.status,
        resolved.status === 400 ? "INVALID_FRAME_PATH" : "FRAME_NOT_FOUND",
        resolved.message
      );
      return;
    }
    res.setHeader("Content-Type", "image/png");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, max-age=120");
    res.sendFile(resolved.filePath);
  });

  router.post(
    "/clips/:id/enhance-scroll-stop",
    validateParams(clipIdSchema),
    validateBody(enhanceScrollStopRequestSchema),
    async (req, res, next) => {
      try {
        const result = await enhanceClipScrollStop(
          String(req.params.id),
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, result, 201);
      } catch (err) {
        if (err instanceof Error && err.message === "CLIP_NOT_FOUND") {
          sendError(res, 404, "CLIP_NOT_FOUND", "Clip not found");
          return;
        }
        next(err);
      }
    }
  );

  router.patch(
    "/clips/:id/cta-placement",
    validateParams(clipIdSchema),
    validateBody(midClipCtaPlacementSchema),
    (req, res, next) => {
      try {
        const result = updateMidClipCtaPlacement(
          String(req.params.id),
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, result);
      } catch (err) {
        if (err instanceof Error && err.message === "CLIP_NOT_FOUND") {
          sendError(res, 404, "CLIP_NOT_FOUND", "Clip not found");
          return;
        }
        next(err);
      }
    }
  );

  router.get("/ugc-packs", (_req, res) => {
    sendOk(res, { packs: listUgcCreativePacks() });
  });

  router.post("/ugc-packs", validateBody(createUgcCreativePackSchema), (req, res) => {
    const pack = createUgcCreativePack(req.body, "user", req.auth?.user.id);
    sendOk(res, { pack }, 201);
  });

  router.patch(
    "/ugc-packs/:packId",
    validateParams(packIdSchema),
    validateBody(updateUgcCreativePackSchema),
    (req, res) => {
      const pack = updateUgcCreativePack(
        String(req.params.packId),
        req.body,
        "user",
        req.auth?.user.id
      );
      if (!pack) {
        sendError(res, 404, "NOT_FOUND", "UGC creative pack not found");
        return;
      }
      sendOk(res, { pack });
    }
  );

  router.delete("/ugc-packs/:packId", validateParams(packIdSchema), (req, res) => {
    const deleted = deleteUgcCreativePack(
      String(req.params.packId),
      "user",
      req.auth?.user.id
    );
    if (!deleted) {
      sendError(res, 404, "NOT_FOUND", "UGC creative pack not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  return router;
}
