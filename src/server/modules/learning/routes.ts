import { Router, type Response } from "express";
import { z } from "zod";
import {
  applyPolicyPatchSchema,
  applySkillGapHypothesisSchema,
  generateBriefingSchema,
  pushBriefingRemoteSchema,
  scanPolicyRadarSchema,
  updatePolicyStatusSchema,
} from "../../../shared/schemas";
import type { PolicyRadarStatus } from "../../../shared/types";
import { jobQueue } from "../../jobs/queue";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  generateIntelligenceBriefing,
  listIntelligenceBriefings,
  pushBriefingToRemote,
} from "./briefingDigestService";
import {
  applyPolicyPatchToGuard,
  listPolicyRadarAlerts,
  scanPolicyRadar,
  updatePolicyAlertStatus,
} from "./policyRadarService";
import { applySkillGapHypothesis, diagnoseSkillGaps } from "./skillGapService";

const idParamSchema = z.object({ id: z.string().trim().min(1).max(120) });
let learningJobsRegistered = false;

function handleLearningError(res: Response, err: unknown, fallbackCode: string) {
  const msg = err instanceof Error ? err.message : "Learning engine operation failed";
  if (msg.startsWith("SSRF_BLOCKED:")) {
    sendError(res, 400, "SSRF_BLOCKED", msg.replace(/^SSRF_BLOCKED:/, ""));
    return;
  }
  if (msg === "POLICY_ALERT_NOT_FOUND" || msg === "BRIEFING_NOT_FOUND") {
    sendError(res, 404, "NOT_FOUND", msg);
    return;
  }
  sendError(res, 400, fallbackCode, msg);
}

export function registerLearningJobHandlers(): void {
  if (learningJobsRegistered) return;
  learningJobsRegistered = true;

  jobQueue.registerHandler("policy_radar_scan", async () => {
    const out = await scanPolicyRadar({ dryRun: true }, "scheduler");
    return { scannedCount: out.scannedCount, newlyDetectedCount: out.newlyDetectedCount };
  });

  jobQueue.registerHandler("intelligence_briefing_cycle", async () => {
    const briefing = generateIntelligenceBriefing(
      { cadence: "daily", includeAudioWav: true },
      "scheduler"
    );
    return { briefingId: briefing.id, exportPath: briefing.exportPath };
  });
}

export function createLearningRouter(): Router {
  const router = Router();

  router.get("/policy-radar", (req, res) => {
    const status =
      typeof req.query.status === "string" &&
      ["unread", "acknowledged", "applied_to_guard", "dismissed"].includes(req.query.status)
        ? (req.query.status as PolicyRadarStatus)
        : undefined;
    const platform = typeof req.query.platform === "string" ? req.query.platform : undefined;
    sendOk(res, { alerts: listPolicyRadarAlerts({ status, platform }) });
  });

  router.post("/policy-radar/scan", validateBody(scanPolicyRadarSchema), async (req, res) => {
    try {
      const out = await scanPolicyRadar(req.body, "user", req.auth?.user.id);
      sendOk(res, out);
    } catch (err) {
      handleLearningError(res, err, "POLICY_SCAN_FAILED");
    }
  });

  router.patch(
    "/policy-radar/:id/status",
    validateParams(idParamSchema),
    validateBody(updatePolicyStatusSchema),
    (req, res) => {
      const alert = updatePolicyAlertStatus(String(req.params.id), req.body.status, req.auth?.user.id);
      if (!alert) {
        sendError(res, 404, "NOT_FOUND", "Policy Radar alert not found");
        return;
      }
      sendOk(res, { alert });
    }
  );

  router.post(
    "/policy-radar/:id/apply-patch",
    validateParams(idParamSchema),
    validateBody(applyPolicyPatchSchema),
    (req, res) => {
      try {
        const out = applyPolicyPatchToGuard(
          String(req.params.id),
          { approvedGateId: req.body.approvedGateId },
          "user",
          req.auth?.user.id
        );
        sendOk(res, out, out.status === "awaiting_approval" ? 202 : 200);
      } catch (err) {
        handleLearningError(res, err, "POLICY_PATCH_FAILED");
      }
    }
  );

  router.get("/briefings", (_req, res) => {
    sendOk(res, { briefings: listIntelligenceBriefings() });
  });

  router.post("/briefings/generate", validateBody(generateBriefingSchema), (req, res) => {
    try {
      const briefing = generateIntelligenceBriefing(req.body, "user", req.auth?.user.id);
      sendOk(res, { briefing }, 201);
    } catch (err) {
      handleLearningError(res, err, "BRIEFING_GENERATE_FAILED");
    }
  });

  router.post(
    "/briefings/:id/push-remote",
    validateParams(idParamSchema),
    validateBody(pushBriefingRemoteSchema),
    async (req, res) => {
      try {
        const out = await pushBriefingToRemote(
          String(req.params.id),
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, out, out.status === "awaiting_approval" ? 202 : 200);
      } catch (err) {
        handleLearningError(res, err, "BRIEFING_PUSH_FAILED");
      }
    }
  );

  router.get("/skill-gaps", (_req, res) => {
    sendOk(res, diagnoseSkillGaps());
  });

  router.post("/skill-gaps/apply-hypothesis", validateBody(applySkillGapHypothesisSchema), (req, res) => {
    const out = applySkillGapHypothesis(req.body, req.auth?.user.id);
    sendOk(res, out, 201);
  });

  return router;
}
