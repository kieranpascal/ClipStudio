import { Router } from "express";
import { z } from "zod";
import {
  assetDiscoverSchema,
  injectVaultAssetSchema,
  matchBeatsRequestSchema,
  saveVaultAssetSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { matchScriptBeatsToAssets } from "./beatMatcherService";
import {
  deleteVaultAsset,
  discoverPublicAssets,
  injectVaultAssetIntoClip,
  listVaultAssets,
  saveAssetToVault,
} from "./service";

const idParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

export function createAssetsRouter(): Router {
  const router = Router();

  router.get("/", (_req, res) => {
    sendOk(res, { assets: listVaultAssets() });
  });

  router.post("/discover", validateBody(assetDiscoverSchema), async (req, res, next) => {
    try {
      const result = await discoverPublicAssets(req.body);
      sendOk(res, result);
    } catch (err) {
      next(err);
    }
  });

  router.post("/", validateBody(saveVaultAssetSchema), (req, res) => {
    const asset = saveAssetToVault(req.body, "user", req.auth?.user.id);
    sendOk(res, { asset }, 201);
  });

  router.delete("/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteVaultAsset(String(req.params.id), "user", req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "ASSET_NOT_FOUND", "Asset not found in vault");
      return;
    }
    sendOk(res, { deleted: true, id: String(req.params.id) });
  });

  router.post(
    "/:id/inject",
    validateParams(idParamSchema),
    validateBody(injectVaultAssetSchema),
    (req, res) => {
      try {
        const result = injectVaultAssetIntoClip(
          String(req.params.id),
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, result);
      } catch (err) {
        sendError(
          res,
          404,
          "INJECT_FAILED",
          err instanceof Error ? err.message : "Failed to inject asset"
        );
      }
    }
  );

  router.post(
    "/match-beats",
    validateBody(matchBeatsRequestSchema),
    (req, res) => {
      try {
        const result = matchScriptBeatsToAssets(req.body, "user", req.auth?.user.id);
        sendOk(res, result);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Beat matching failed";
        sendError(res, msg === "CLIP_NOT_FOUND" ? 404 : 400, "BEAT_MATCH_FAILED", msg);
      }
    }
  );

  return router;
}
