import { Router } from "express";
import { z } from "zod";
import {
  analyticsQuerySchema,
  createExperimentSchema,
  promoteExperimentWinnerV2Schema,
  promoteHeatmapSlotSchema,
  recordExperimentOutcomeSchema,
  updateExperimentSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  getConversionHeatmap,
  getSponsorHealthAndClipRoi,
  promoteHeatmapSlotToSelfMem,
} from "./analyticsHeatmapSponsor";
import {
  getAttributionSankey,
  getGrowthVelocityAndForecast,
} from "./analyticsSankeyVelocity";
import { rebalanceExperimentWeights } from "./routingService";
import { getContextualBanditSlicesReport } from "./contextualBanditService";
import { getCohortLtvAndKillSwitch } from "./cohortLtvService";
import { getReadyExperimentWinners } from "./readyWinnersService";
import {
  createExperiment,
  getExperimentById,
  listExperiments,
  promoteExperimentWinnerToSelfMem,
  recordExperimentOutcome,
  updateExperiment,
} from "./service";

const idParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

export function createExperimentsRouter(): Router {
  const router = Router();

  // Analytics routes MUST precede /:id
  router.get("/analytics/sankey", (req, res) => {
    const parsed = analyticsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid query");
      return;
    }
    sendOk(res, getAttributionSankey({ mode: parsed.data.mode, days: parsed.data.days }));
  });

  router.get("/analytics/velocity", (req, res) => {
    const parsed = analyticsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid query");
      return;
    }
    sendOk(res, getGrowthVelocityAndForecast({ mode: parsed.data.mode, days: parsed.data.days }));
  });

  router.get("/analytics/heatmap", (req, res) => {
    const parsed = analyticsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid query");
      return;
    }
    sendOk(
      res,
      getConversionHeatmap({
        mode: parsed.data.mode,
        days: parsed.data.days,
        platform: parsed.data.platform,
      })
    );
  });

  router.post("/analytics/heatmap/promote-slot", validateBody(promoteHeatmapSlotSchema), (req, res) => {
    const rule = promoteHeatmapSlotToSelfMem(req.body, "user", req.auth?.user.id);
    sendOk(res, { rule }, 201);
  });

  router.get("/analytics/sponsor-health", (_req, res) => {
    sendOk(res, getSponsorHealthAndClipRoi());
  });

  router.get("/analytics/cohort-ltv", (req, res) => {
    const parsed = analyticsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid query");
      return;
    }
    sendOk(res, getCohortLtvAndKillSwitch(parsed.data.mode));
  });

  router.get("/ready-winners", (_req, res) => {
    sendOk(res, getReadyExperimentWinners());
  });

  router.get("/", (req, res) => {
    const scope = typeof req.query.scope === "string" ? req.query.scope : undefined;
    const stage = typeof req.query.stage === "string" ? req.query.stage : undefined;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const items = listExperiments({ scope, stage, status });
    sendOk(res, {
      experiments: items,
      summary: {
        total: items.length,
        running: items.filter((e) => e.status === "running").length,
        completed: items.filter((e) => e.status === "completed" || e.status === "winner_locked").length,
        promoted: items.filter((e) => Boolean(e.promotedRuleId)).length,
      },
    });
  });

  router.get("/:id", validateParams(idParamSchema), (req, res) => {
    const exp = getExperimentById(String(req.params.id));
    if (!exp) {
      sendError(res, 404, "EXPERIMENT_NOT_FOUND", "Experiment not found");
      return;
    }
    sendOk(res, { experiment: exp });
  });

  router.get("/:id/contextual-slices", validateParams(idParamSchema), (req, res) => {
    const report = getContextualBanditSlicesReport(String(req.params.id));
    if (!report) {
      sendError(res, 404, "EXPERIMENT_NOT_FOUND", "Experiment not found");
      return;
    }
    sendOk(res, report);
  });

  router.post("/", validateBody(createExperimentSchema), (req, res) => {
    const experiment = createExperiment(req.body, "user", req.auth?.user.id);
    sendOk(res, { experiment }, 201);
  });

  router.patch("/:id", validateParams(idParamSchema), validateBody(updateExperimentSchema), (req, res) => {
    const experiment = updateExperiment(String(req.params.id), req.body, "user", req.auth?.user.id);
    if (!experiment) {
      sendError(res, 404, "EXPERIMENT_NOT_FOUND", "Experiment not found");
      return;
    }
    sendOk(res, { experiment });
  });

  router.post(
    "/:id/record-outcome",
    validateParams(idParamSchema),
    validateBody(recordExperimentOutcomeSchema),
    (req, res) => {
      try {
        const experiment = recordExperimentOutcome(
          String(req.params.id),
          req.body,
          "user",
          req.auth?.user.id
        );
        if (!experiment) {
          sendError(res, 404, "EXPERIMENT_NOT_FOUND", "Experiment not found");
          return;
        }
        sendOk(res, { experiment });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to record outcome";
        sendError(res, msg === "ARM_NOT_FOUND" ? 404 : 400, "RECORD_OUTCOME_FAILED", msg);
      }
    }
  );

  router.post("/:id/rebalance", validateParams(idParamSchema), (req, res) => {
    const experiment = rebalanceExperimentWeights(String(req.params.id));
    if (!experiment) {
      sendError(res, 404, "EXPERIMENT_NOT_FOUND", "Experiment not found");
      return;
    }
    sendOk(res, { experiment });
  });

  router.post(
    "/:id/promote-winner",
    validateParams(idParamSchema),
    validateBody(promoteExperimentWinnerV2Schema),
    (req, res) => {
      try {
        const result = promoteExperimentWinnerToSelfMem(
          String(req.params.id),
          req.body,
          "user",
          req.auth?.user.id
        );
        if (!result) {
          sendError(res, 404, "EXPERIMENT_NOT_FOUND", "Experiment not found");
          return;
        }
        sendOk(res, result);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Promote winner failed";
        sendError(res, 400, "PROMOTE_WINNER_FAILED", msg);
      }
    }
  );

  return router;
}
