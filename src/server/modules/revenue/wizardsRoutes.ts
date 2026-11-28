import { Router } from "express";
import { runWizardSchema } from "../../../shared/schemas";
import { sendError, sendOk, validateBody } from "../../middleware/validate";
import { REVENUE_WIZARD_CATALOG, runRevenueWizard } from "./wizardsService";

export function createWizardsRouter(): Router {
  const router = Router();

  router.get("/", (_req, res) => {
    sendOk(res, { wizards: REVENUE_WIZARD_CATALOG });
  });

  router.post("/run", validateBody(runWizardSchema), async (req, res) => {
    try {
      const result = await runRevenueWizard(req.body, "user", req.auth?.user.id);
      sendOk(res, result, result.mode === "auto_execute" ? 201 : 200);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Wizard run failed";
      sendError(res, 400, "WIZARD_RUN_FAILED", msg);
    }
  });

  return router;
}
