import { Router } from "express";
import {
  netMarginLedgerQuerySchema,
  opsDigestDispatchSchema,
  pocketCeoCommandSchema,
  resolvePocketCeoTokenSchema,
  roiComputeRoutePreviewSchema,
  updateRoiComputePolicySchema,
} from "../../../shared/schemas";
import { requireBrowserScope } from "../../middleware/auth";
import { sendError, sendOk, validateBody } from "../../middleware/validate";
import { getAcademyMoneySimulator } from "./academyMoneyService";
import { getNetMarginLedger } from "./netMarginLedgerService";
import { getDailyOpsSentinelDigest, runPocketCeoCommand } from "./pocketCeoService";
import {
  dispatchOpsSentinelDigest,
  listPocketCeoTokens,
  resolvePocketCeoToken,
} from "./pocketCeoTokenService";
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

  router.get("/remote/pocket-ceo/tokens", (_req, res) => {
    sendOk(res, { tokens: listPocketCeoTokens() });
  });

  router.post(
    "/remote/pocket-ceo/resolve-token",
    requireBrowserScope,
    validateBody(resolvePocketCeoTokenSchema),
    async (req, res, next) => {
      try {
        const result = await resolvePocketCeoToken(req.body, req.auth?.user.id);
        if (!result.ok) {
          sendError(res, result.status, result.code, result.message);
          return;
        }
        sendOk(res, result.data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/remote/ops-digest/dispatch",
    validateBody(opsDigestDispatchSchema),
    async (req, res) => {
      try {
        const out = await dispatchOpsSentinelDigest(req.body, req.auth?.user.id);
        sendOk(res, out, out.status === "awaiting_approval" ? 202 : 200);
      } catch (err) {
        sendError(
          res,
          400,
          "OPS_DIGEST_DISPATCH_FAILED",
          err instanceof Error ? err.message : "Failed to dispatch Ops Digest"
        );
      }
    }
  );

  router.get("/compute/net-margin-ledger", (req, res) => {
    const parsed = netMarginLedgerQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid days query");
      return;
    }
    sendOk(res, getNetMarginLedger({ days: parsed.data.days }));
  });

  router.get("/academy/money-simulator", (_req, res) => {
    sendOk(res, getAcademyMoneySimulator());
  });

  return router;
}
