import { Router, type Response } from "express";
import { z } from "zod";
import {
  atomizeClipOmnibusSchema,
  createDistributionProviderSchema,
  dispatchDistributionProviderSchema,
  testDistributionProviderSchema,
  updateDistributionProviderSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { atomizeClipOmnibus } from "./atomizerService";
import {
  createDistributionProvider,
  deleteDistributionProvider,
  dispatchToDistributionProvider,
  listDistributionProviders,
  testDistributionProvider,
  updateDistributionProvider,
} from "./providerBridgeService";

const idParamSchema = z.object({ id: z.string().trim().min(1).max(120) });
const clipIdParamSchema = z.object({ clipId: z.string().trim().min(1).max(120) });

function handleProviderError(res: Response, err: unknown, fallbackCode: string) {
  const msg = err instanceof Error ? err.message : "Operation failed";
  if (msg.startsWith("SSRF_BLOCKED:")) {
    sendError(res, 400, "SSRF_BLOCKED", msg.replace(/^SSRF_BLOCKED:/, ""));
    return;
  }
  if (msg === "PROVIDER_NOT_FOUND" || msg === "CLIP_OR_BLUEPRINT_NOT_FOUND") {
    sendError(res, 404, "NOT_FOUND", msg);
    return;
  }
  sendError(res, 400, fallbackCode, msg);
}

export function createOmnibusDistributionRouter(): Router {
  const router = Router();

  router.get("/providers", (_req, res) => {
    sendOk(res, listDistributionProviders());
  });

  router.post("/providers", validateBody(createDistributionProviderSchema), (req, res) => {
    try {
      const provider = createDistributionProvider(req.body, req.auth?.user.id);
      sendOk(res, { provider }, 201);
    } catch (err) {
      handleProviderError(res, err, "PROVIDER_CREATE_FAILED");
    }
  });

  router.patch(
    "/providers/:id",
    validateParams(idParamSchema),
    validateBody(updateDistributionProviderSchema),
    (req, res) => {
      try {
        const provider = updateDistributionProvider(String(req.params.id), req.body, req.auth?.user.id);
        if (!provider) {
          sendError(res, 404, "PROVIDER_NOT_FOUND", "Distribution provider not found");
          return;
        }
        sendOk(res, { provider });
      } catch (err) {
        handleProviderError(res, err, "PROVIDER_UPDATE_FAILED");
      }
    }
  );

  router.delete("/providers/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteDistributionProvider(String(req.params.id), req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "PROVIDER_NOT_FOUND", "Distribution provider not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  router.post(
    "/providers/:id/test",
    validateParams(idParamSchema),
    validateBody(testDistributionProviderSchema),
    async (req, res) => {
      try {
        const result = await testDistributionProvider(String(req.params.id), req.body, req.auth?.user.id);
        sendOk(res, result);
      } catch (err) {
        handleProviderError(res, err, "PROVIDER_TEST_FAILED");
      }
    }
  );

  router.post(
    "/providers/:id/dispatch",
    validateParams(idParamSchema),
    validateBody(dispatchDistributionProviderSchema),
    async (req, res) => {
      try {
        const result = await dispatchToDistributionProvider(
          String(req.params.id),
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, result, result.status === "awaiting_approval" ? 202 : 200);
      } catch (err) {
        handleProviderError(res, err, "PROVIDER_DISPATCH_FAILED");
      }
    }
  );

  router.post(
    "/atomize/:clipId",
    validateParams(clipIdParamSchema),
    validateBody(atomizeClipOmnibusSchema),
    (req, res) => {
      try {
        const pack = atomizeClipOmnibus(
          String(req.params.clipId),
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, { pack });
      } catch (err) {
        handleProviderError(res, err, "ATOMIZE_FAILED");
      }
    }
  );

  return router;
}
