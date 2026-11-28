import { Router } from "express";
import {
  installPlaybookPackSchema,
  redTeamPreMortemSchema,
  syncCausalCreditSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody } from "../../middleware/validate";
import {
  computeCausalRuleCredit,
  syncCausalCreditToPlaybook,
} from "./causalCreditService";
import { installPlaybookPack, listPlaybookPacks } from "./playbookPacksService";
import { runRedTeamPreMortem } from "./redTeamService";

export function createBrainApexRouter(): Router {
  const router = Router();

  router.get("/causal-credit", (_req, res) => {
    sendOk(res, computeCausalRuleCredit());
  });

  router.post("/causal-credit/sync", validateBody(syncCausalCreditSchema), (req, res) => {
    const result = syncCausalCreditToPlaybook(req.body.ruleIds, "user", req.auth?.user.id);
    sendOk(res, result);
  });

  router.post("/red-team", validateBody(redTeamPreMortemSchema), async (req, res) => {
    try {
      const result = await runRedTeamPreMortem(req.body, "user", req.auth?.user.id);
      sendOk(res, { preMortem: result });
    } catch (err) {
      sendError(
        res,
        500,
        "RED_TEAM_FAILED",
        err instanceof Error ? err.message : "Red-Team Pre-Mortem failed"
      );
    }
  });

  router.get("/playbook/packs", (_req, res) => {
    sendOk(res, { packs: listPlaybookPacks() });
  });

  router.post(
    "/playbook/install-pack",
    validateBody(installPlaybookPackSchema),
    (req, res) => {
      try {
        const result = installPlaybookPack(req.body.packId, "user", req.auth?.user.id);
        sendOk(res, result, 201);
      } catch (err) {
        sendError(
          res,
          400,
          "PACK_INSTALL_FAILED",
          err instanceof Error ? err.message : "Playbook pack install failed"
        );
      }
    }
  );

  return router;
}
