import { Router } from "express";
import { z } from "zod";
import {
  clipQuickStatusSchema,
  dashboardSummaryQuerySchema,
  promoteExperimentWinnerSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  getDashboardSummary,
  promoteExperimentWinner,
  quickUpdateClipStatus,
} from "./service";

const idParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

export function createDashboardRouter(): Router {
  const router = Router();

  router.get("/summary", async (req, res) => {
    const parsed = dashboardSummaryQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendError(
        res,
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid dashboard mode query",
        parsed.error.issues
      );
      return;
    }

    const summary = await getDashboardSummary(parsed.data.mode);
    sendOk(res, summary);
  });

  router.patch(
    "/clips/:id/status",
    validateParams(idParamSchema),
    validateBody(clipQuickStatusSchema),
    (req, res) => {
      const updated = quickUpdateClipStatus(
        String(req.params.id),
        req.body,
        req.auth?.user.id
      );
      if (!updated) {
        sendError(res, 404, "CLIP_NOT_FOUND", "Clip not found");
        return;
      }
      sendOk(res, { clip: updated });
    }
  );

  router.post(
    "/experiments/:id/promote",
    validateParams(idParamSchema),
    validateBody(promoteExperimentWinnerSchema),
    (req, res) => {
      const promoted = promoteExperimentWinner(
        String(req.params.id),
        req.body,
        req.auth?.user.id
      );
      if (!promoted) {
        sendError(res, 404, "EXPERIMENT_NOT_FOUND", "Experiment not found");
        return;
      }
      sendOk(res, promoted);
    }
  );

  return router;
}
