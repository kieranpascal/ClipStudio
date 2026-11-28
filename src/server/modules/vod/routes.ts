import { Router } from "express";
import { z } from "zod";
import {
  vodMontageSchema,
  vodPromoteMomentSchema,
  vodPromptSearchSchema,
  vodSessionCreateSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  buildVodMontage,
  createVodSession,
  deleteVodSession,
  listVodSessions,
  promoteVodMomentToClip,
  scrubVodFillers,
  searchVodMoments,
} from "./service";

const vodIdSchema = z.object({ id: z.string().trim().min(1) });

export function createVodRouter(): Router {
  const router = Router();

  router.get("/sessions", (_req, res) => {
    sendOk(res, { sessions: listVodSessions() });
  });

  router.post("/sessions", validateBody(vodSessionCreateSchema), async (req, res, next) => {
    try {
      const session = await createVodSession(req.body, "user", req.auth?.user.id);
      sendOk(res, { session }, 201);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/sessions/:id/search",
    validateParams(vodIdSchema),
    validateBody(vodPromptSearchSchema),
    async (req, res, next) => {
      try {
        const moments = await searchVodMoments(
          String(req.params.id),
          req.body.query,
          req.body.padContextArc
        );
        sendOk(res, { moments });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post("/sessions/:id/scrub-fillers", validateParams(vodIdSchema), (req, res, next) => {
    try {
      sendOk(res, scrubVodFillers(String(req.params.id)));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/sessions/:id/promote",
    validateParams(vodIdSchema),
    validateBody(vodPromoteMomentSchema),
    (req, res, next) => {
      try {
        const clip = promoteVodMomentToClip(
          String(req.params.id),
          req.body,
          req.auth?.user.id
        );
        sendOk(res, { clip }, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post("/montage", validateBody(vodMontageSchema), (req, res, next) => {
    try {
      sendOk(res, { montage: buildVodMontage(req.body) }, 201);
    } catch (err) {
      next(err);
    }
  });

  router.delete("/sessions/:id", validateParams(vodIdSchema), (req, res) => {
    const ok = deleteVodSession(String(req.params.id));
    if (!ok) {
      sendError(res, 404, "NOT_FOUND", "VOD session not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  return router;
}
