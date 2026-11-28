import { Router } from "express";
import { runDaemonNowSchema, updateDaemonConfigSchema } from "../../../shared/schemas";
import { sendOk, validateBody } from "../../middleware/validate";
import { runRedTeamPreMortem } from "../brain/redTeamService";
import {
  getDaemonConfig,
  listDaemonRuns,
  runMoneyDaemonCycle,
  updateDaemonConfig,
} from "./daemonService";

export function createDaemonRouter(): Router {
  const router = Router();

  router.get("/config", (_req, res) => {
    sendOk(res, { config: getDaemonConfig() });
  });

  router.patch("/config", validateBody(updateDaemonConfigSchema), (req, res) => {
    const config = updateDaemonConfig(req.body, req.auth?.user.id);
    sendOk(res, { config });
  });

  router.post("/run-now", validateBody(runDaemonNowSchema), async (req, res) => {
    const run = await runMoneyDaemonCycle(
      {
        triggerSource: "manual",
        forceThresholdOverride: req.body.forceThresholdOverride,
        niche: req.body.niche,
        userId: req.auth?.user.id,
      },
      "user"
    );
    const createdClipId =
      typeof run.createdEntities?.clipId === "string" ? run.createdEntities.clipId : undefined;
    const preMortem =
      req.body.runPreMortem && createdClipId
        ? await runRedTeamPreMortem(
            { clipId: createdClipId, niche: req.body.niche },
            "user",
            req.auth?.user.id
          )
        : undefined;
    sendOk(res, preMortem ? { run, preMortem } : { run }, 201);
  });

  router.get("/runs", (req, res) => {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    sendOk(res, { runs: listDaemonRuns(limit) });
  });

  return router;
}
