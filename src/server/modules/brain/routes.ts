import { Router } from "express";
import { z } from "zod";
import {
  copilotChatSchema,
  resolveApprovalSchema,
  trainingFeedbackSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  handleCopilotChat,
  listApprovalGates,
  listToolSpecs,
  listTrainingFeedback,
  recordTrainingFeedback,
  resolveApprovalGate,
} from "./service";

const gateIdParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

export function createBrainRouter(): Router {
  const router = Router();

  router.get("/tools", (_req, res) => {
    sendOk(res, { tools: listToolSpecs() });
  });

  router.post(
    "/copilot/chat",
    validateBody(copilotChatSchema),
    async (req, res) => {
      const result = await handleCopilotChat(req.body, req.auth?.user.id);
      sendOk(res, result);
    }
  );

  router.get("/approvals", (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    sendOk(res, { approvals: listApprovalGates(status) });
  });

  router.post(
    "/approvals/:id/resolve",
    validateParams(gateIdParamSchema),
    validateBody(resolveApprovalSchema),
    async (req, res) => {
      const outcome = await resolveApprovalGate(
        String(req.params.id),
        req.body,
        req.auth?.user.id
      );
      if ("error" in outcome) {
        if (outcome.error === "NOT_FOUND") {
          sendError(res, 404, "APPROVAL_NOT_FOUND", "Approval gate not found");
          return;
        }
        sendError(
          res,
          409,
          "APPROVAL_ALREADY_RESOLVED",
          "Approval gate has already been resolved"
        );
        return;
      }
      sendOk(res, outcome);
    }
  );

  router.get("/feedback", (_req, res) => {
    sendOk(res, { feedback: listTrainingFeedback(30) });
  });

  router.post(
    "/feedback",
    validateBody(trainingFeedbackSchema),
    (req, res) => {
      const created = recordTrainingFeedback(req.body, req.auth?.user.id);
      sendOk(res, { feedback: created }, 201);
    }
  );

  return router;
}
