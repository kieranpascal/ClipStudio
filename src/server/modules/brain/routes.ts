import { Router } from "express";
import { z } from "zod";
import { copilotChatSchema, resolveApprovalSchema } from "../../../shared/schemas";
import { invokeTool, listMcpToolSchemas } from "../../ai/toolRegistry";
import { requireBrowserScope } from "../../middleware/auth";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { createBrainApexRouter } from "./apexBrainRoutes";
import { createMissionsRouter } from "./missionRoutes";
import { createPlaybookRouter } from "./playbookRoutes";
import {
  handleCopilotChat,
  listApprovalGates,
  listToolSpecs,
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

  router.get("/mcp/tools", (_req, res) => {
    const tools = listMcpToolSchemas();
    sendOk(res, { count: tools.length, tools });
  });

  router.post(
    "/mcp/call",
    validateBody(
      z.object({
        name: z.string().trim().min(1).max(120),
        arguments: z.record(z.string(), z.unknown()).optional().default({}),
      })
    ),
    async (req, res, next) => {
      try {
        const execution = await invokeTool(req.body.name, req.body.arguments || {}, {
          actor: "mcp",
          mode: "autonomous",
          userId: req.auth?.user.id,
        });
        sendOk(res, { execution }, execution.status === "awaiting_approval" ? 202 : 200);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/copilot/chat",
    validateBody(copilotChatSchema),
    async (req, res, next) => {
      try {
        const result = await handleCopilotChat(req.body, req.auth?.user.id);
        sendOk(res, result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get("/approvals", (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    sendOk(res, { approvals: listApprovalGates(status) });
  });

  router.post(
    "/approvals/:id/resolve",
    requireBrowserScope,
    validateParams(gateIdParamSchema),
    validateBody(resolveApprovalSchema),
    async (req, res, next) => {
      try {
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
      } catch (err) {
        next(err);
      }
    }
  );

  router.use(createPlaybookRouter());
  router.use(createBrainApexRouter());
  router.use("/missions", createMissionsRouter());

  return router;
}
