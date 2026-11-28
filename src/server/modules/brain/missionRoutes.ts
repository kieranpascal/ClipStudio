import { Router } from "express";
import { z } from "zod";
import {
  advanceMissionSchema,
  patchMissionConfigSchema,
  startMissionSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  MISSION_PRESETS,
  advanceMission,
  getMissionById,
  listMissions,
  startMission,
  updateMissionConfig,
} from "./missionEngine";
import { runRedTeamPreMortem } from "./redTeamService";

const missionIdParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

export function createMissionsRouter(): Router {
  const router = Router();

  router.get("/", (_req, res) => {
    sendOk(res, {
      missions: listMissions(25),
      presets: MISSION_PRESETS,
    });
  });

  router.get("/:id", validateParams(missionIdParamSchema), (req, res) => {
    const mission = getMissionById(String(req.params.id));
    if (!mission) {
      sendError(res, 404, "MISSION_NOT_FOUND", "Mission not found");
      return;
    }
    sendOk(res, { mission });
  });

  router.post("/start", validateBody(startMissionSchema), async (req, res, next) => {
    try {
      const result = await startMission(req.body, req.auth?.user.id);
      const preMortem = req.body.runPreMortem
        ? await runRedTeamPreMortem(
            {
              missionId: result.mission.id,
              clipId: result.mission.activeClipId || undefined,
              draftBrief: req.body.prompt,
              niche: req.body.nicheFocus,
              platform: req.body.platform,
            },
            "mission",
            req.auth?.user.id
          )
        : undefined;
      sendOk(res, preMortem ? { ...result, preMortem } : result, 201);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/:id/advance",
    validateParams(missionIdParamSchema),
    validateBody(advanceMissionSchema),
    async (req, res, next) => {
      try {
        const id = String(req.params.id);
        if (!getMissionById(id)) {
          sendError(res, 404, "MISSION_NOT_FOUND", "Mission not found");
          return;
        }
        const result = await advanceMission(id, req.body.mode, {
          userId: req.auth?.user.id,
        });
        sendOk(res, result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/:id/config",
    validateParams(missionIdParamSchema),
    validateBody(patchMissionConfigSchema),
    (req, res) => {
      const updated = updateMissionConfig(
        String(req.params.id),
        req.body,
        req.auth?.user.id
      );
      if (!updated) {
        sendError(res, 404, "MISSION_NOT_FOUND", "Mission not found");
        return;
      }
      sendOk(res, { mission: updated });
    }
  );

  return router;
}
