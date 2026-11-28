import { Router } from "express";
import { z } from "zod";
import { psychoacousticScanRequestSchema } from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  getClipTelemetryScans,
  runPsychoacousticScan,
} from "../../render/psychoacousticScanner";

const clipIdParamSchema = z.object({ id: z.string().trim().min(1) });

export function createStudioApexRouter(): Router {
  const router = Router();

  router.post(
    "/clips/:id/psychoacoustic-scan",
    validateParams(clipIdParamSchema),
    validateBody(psychoacousticScanRequestSchema),
    async (req, res, next) => {
      try {
        const result = await runPsychoacousticScan(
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

  router.get("/clips/:id/telemetry", validateParams(clipIdParamSchema), (req, res) => {
    const scans = getClipTelemetryScans(String(req.params.id));
    sendOk(res, { scans });
  });

  return router;
}
