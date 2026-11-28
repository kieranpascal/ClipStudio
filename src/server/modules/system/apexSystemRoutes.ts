import { Router } from "express";
import {
  pocketCeoCommandSchema,
  roiComputeRoutePreviewSchema,
  updateRoiComputePolicySchema,
} from "../../../shared/schemas";
import { sendOk, validateBody } from "../../middleware/validate";
import { getAcademyMoneySimulator } from "./academyMoneyService";
import { getDailyOpsSentinelDigest, runPocketCeoCommand } from "./pocketCeoService";
import {
  getRoiComputePolicy,
  previewRoiComputeRoute,
  updateRoiComputePolicy,
} from "./roiComputeThrottler";

export function createApexSystemRouter(): Router {
  const router = Router();

  router.get("/compute/roi-policy", (_req, res) => {
    sendOk(res, { policy: getRoiComputePolicy() });
  });

  router.patch("/compute/roi-policy", validateBody(updateRoiComputePolicySchema), (req, res) => {
    const policy = updateRoiComputePolicy(req.body, "user", req.auth?.user.id);
    sendOk(res, { policy });
  });

  router.post(
    "/compute/route-preview",
    validateBody(roiComputeRoutePreviewSchema),
    (req, res) => {
      const preview = previewRoiComputeRoute(req.body, "user", req.auth?.user.id);
      sendOk(res, { preview });
    }
  );

  router.post("/remote/pocket-ceo", validateBody(pocketCeoCommandSchema), async (req, res, next) => {
    try {
      const result = await runPocketCeoCommand(req.body, req.auth?.user.id);
      sendOk(res, result, result.status === "awaiting_approval" ? 202 : 200);
    } catch (err) {
      next(err);
    }
  });

  router.get("/remote/ops-digest", (_req, res) => {
    sendOk(res, { digest: getDailyOpsSentinelDigest() });
  });

  router.get("/academy/money-simulator", (_req, res) => {
    sendOk(res, getAcademyMoneySimulator());
  });

  return router;
}
