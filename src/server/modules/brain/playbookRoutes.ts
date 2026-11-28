import { Router } from "express";
import { z } from "zod";
import {
  createPlaybookRuleSchema,
  createSwipeFileSchema,
  mergePlaybookRulesSchema,
  patchBrainPolicySchema,
  patchPlaybookRuleSchema,
  playbookDomainSchema,
  playbookStatusSchema,
  promoteFeedbackSchema,
  promptPreviewQuerySchema,
  reflectDraftSchema,
  rollbackPlaybookRuleSchema,
  trainingFeedbackSchema,
} from "../../../shared/schemas";
import {
  compilePlaybookPrompt,
  getBrainPolicy,
  saveBrainPolicy,
} from "../../ai/promptCompiler";
import { runGroundedReflection } from "../../ai/reflection";
import {
  addPlaybookRule,
  deletePlaybookRule,
  demotePlaybookRule,
  listPlaybookRules,
  mergePlaybookRules,
  promotePlaybookRule,
  replacePlaybookRule,
  updatePlaybookRule,
} from "../../ai/selfMem";
import { getPlaybookRuleLineage, rollbackPlaybookRule } from "../../ai/selfMemLineage";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  createSwipeFileEntry,
  deleteSwipeFileEntry,
  listSwipeFile,
  listTrainingFeedback,
  promoteFeedbackToPlaybook,
  recordTrainingFeedback,
  runScheduledSelfLearnCycle,
} from "./trainingService";

const idParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

export function createPlaybookRouter(): Router {
  const router = Router();

  router.get("/playbook", (req, res) => {
    const parsedDomain = req.query.domain
      ? playbookDomainSchema.safeParse(req.query.domain)
      : null;
    const parsedStatus = req.query.status
      ? playbookStatusSchema.safeParse(req.query.status)
      : null;

    const rules = listPlaybookRules({
      domain: parsedDomain?.success ? parsedDomain.data : undefined,
      status: parsedStatus?.success ? parsedStatus.data : undefined,
      niche: typeof req.query.niche === "string" && req.query.niche.trim() ? req.query.niche.trim() : undefined,
      platform: typeof req.query.platform === "string" && req.query.platform.trim() ? req.query.platform.trim() : undefined,
      search: typeof req.query.q === "string" && req.query.q.trim() ? req.query.q.trim() : undefined,
    });
    sendOk(res, { rules });
  });

  router.post("/playbook", validateBody(createPlaybookRuleSchema), (req, res) => {
    const rule = addPlaybookRule(req.body, "user", req.auth?.user.id);
    sendOk(res, { rule }, 201);
  });

  router.post("/playbook/merge", validateBody(mergePlaybookRulesSchema), (req, res) => {
    const outcome = mergePlaybookRules(req.body, "user", req.auth?.user.id);
    if ("error" in outcome) {
      sendError(res, 400, "MERGE_FAILED", "Select at least 2 valid rules to merge");
      return;
    }
    sendOk(res, outcome, 201);
  });

  router.patch(
    "/playbook/:id",
    validateParams(idParamSchema),
    validateBody(patchPlaybookRuleSchema),
    (req, res) => {
      const id = String(req.params.id);
      const body = req.body;
      const userId = req.auth?.user.id;

      if (body.action === "promote") {
        const rule = promotePlaybookRule(
          id,
          {
            targetStatus: body.status,
            confidenceScore: body.confidenceScore,
            sampleSize: body.sampleSize,
            liftPct: body.liftPct,
            rationale: body.rationale,
          },
          "user",
          userId
        );
        if (!rule) {
          sendError(res, 404, "RULE_NOT_FOUND", "Playbook rule not found");
          return;
        }
        sendOk(res, { rule });
        return;
      }

      if (body.action === "demote" || body.action === "retire") {
        const rule = demotePlaybookRule(
          id,
          {
            retire: body.action === "retire",
            isAntiPattern: body.isAntiPattern,
            confidenceScore: body.confidenceScore,
            rationale: body.rationale,
          },
          "user",
          userId
        );
        if (!rule) {
          sendError(res, 404, "RULE_NOT_FOUND", "Playbook rule not found");
          return;
        }
        sendOk(res, { rule });
        return;
      }

      if (body.action === "replace") {
        if (!body.ruleText) {
          sendError(res, 400, "VALIDATION_ERROR", "ruleText is required to replace a rule");
          return;
        }
        const replaced = replacePlaybookRule(
          id,
          {
            ruleText: body.ruleText,
            domain: body.domain,
            niche: body.niche,
            platform: body.platform,
            confidenceScore: body.confidenceScore,
            sampleSize: body.sampleSize,
            liftPct: body.liftPct,
            status: body.status,
            rationale: body.rationale,
            markPreviousAntiPattern: body.markPreviousAntiPattern,
          },
          "user",
          userId
        );
        if (!replaced) {
          sendError(res, 404, "RULE_NOT_FOUND", "Playbook rule not found");
          return;
        }
        sendOk(res, { rule: replaced.replacement, previous: replaced.previous });
        return;
      }

      const rule = updatePlaybookRule(id, body, "user", userId);
      if (!rule) {
        sendError(res, 404, "RULE_NOT_FOUND", "Playbook rule not found");
        return;
      }
      sendOk(res, { rule });
    }
  );

  router.delete("/playbook/:id", validateParams(idParamSchema), (req, res) => {
    const ok = deletePlaybookRule(String(req.params.id), "user", req.auth?.user.id);
    if (!ok) {
      sendError(res, 404, "RULE_NOT_FOUND", "Playbook rule not found");
      return;
    }
    sendOk(res, { deleted: true, id: String(req.params.id) });
  });

  router.get("/playbook/:id/lineage", validateParams(idParamSchema), (req, res) => {
    const lineage = getPlaybookRuleLineage(String(req.params.id));
    if (!lineage) {
      sendError(res, 404, "RULE_NOT_FOUND", "Playbook rule not found");
      return;
    }
    sendOk(res, lineage);
  });

  router.post(
    "/playbook/:id/rollback",
    validateParams(idParamSchema),
    validateBody(rollbackPlaybookRuleSchema),
    (req, res) => {
      try {
        const outcome = rollbackPlaybookRule(
          String(req.params.id),
          req.body.targetRuleId,
          req.body.rationale,
          "user",
          req.auth?.user.id
        );
        if (!outcome) {
          sendError(res, 404, "RULE_NOT_FOUND", "Playbook rule not found");
          return;
        }
        sendOk(res, outcome, 201);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Rollback failed";
        sendError(res, 400, "ROLLBACK_FAILED", msg);
      }
    }
  );

  router.get("/prompt-preview", (req, res) => {
    const parsed = promptPreviewQuerySchema.safeParse({
      domain: req.query.domain || "hook",
      niche: typeof req.query.niche === "string" ? req.query.niche : undefined,
      platform: typeof req.query.platform === "string" ? req.query.platform : undefined,
    });
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid query");
      return;
    }
    const compiled = compilePlaybookPrompt(parsed.data);
    sendOk(res, { compiled });
  });

  router.post("/reflect", validateBody(reflectDraftSchema), async (req, res, next) => {
    try {
      const trace = await runGroundedReflection({
        domain: req.body.domain,
        niche: req.body.niche,
        platform: req.body.platform,
        topic: req.body.topic,
        initialDraft: req.body.draft,
        maxPasses: req.body.maxPasses,
      });
      sendOk(res, { trace });
    } catch (err) {
      next(err);
    }
  });

  router.get("/feedback", (_req, res) => {
    sendOk(res, { feedback: listTrainingFeedback(60) });
  });

  router.post("/feedback", validateBody(trainingFeedbackSchema), (req, res) => {
    const created = recordTrainingFeedback(req.body, req.auth?.user.id);
    sendOk(res, { feedback: created }, 201);
  });

  router.post(
    "/feedback/:id/promote",
    validateParams(idParamSchema),
    validateBody(promoteFeedbackSchema),
    (req, res) => {
      const outcome = promoteFeedbackToPlaybook(
        String(req.params.id),
        req.body,
        req.auth?.user.id
      );
      if ("error" in outcome) {
        sendError(res, 404, "FEEDBACK_NOT_FOUND", "Training feedback entry not found");
        return;
      }
      sendOk(res, outcome, 201);
    }
  );

  router.get("/swipe-file", (req, res) => {
    const entries = listSwipeFile({
      domain: typeof req.query.domain === "string" && req.query.domain ? req.query.domain : undefined,
      niche: typeof req.query.niche === "string" && req.query.niche ? req.query.niche : undefined,
      platform: typeof req.query.platform === "string" && req.query.platform ? req.query.platform : undefined,
      q: typeof req.query.q === "string" && req.query.q ? req.query.q : undefined,
    });
    sendOk(res, { entries });
  });

  router.post("/swipe-file", validateBody(createSwipeFileSchema), (req, res) => {
    const entry = createSwipeFileEntry(req.body, req.auth?.user.id);
    sendOk(res, { entry }, 201);
  });

  router.delete("/swipe-file/:id", validateParams(idParamSchema), (req, res) => {
    const ok = deleteSwipeFileEntry(String(req.params.id), req.auth?.user.id);
    if (!ok) {
      sendError(res, 404, "SWIPE_NOT_FOUND", "Swipe File entry not found");
      return;
    }
    sendOk(res, { deleted: true, id: String(req.params.id) });
  });

  router.get("/policy", (_req, res) => {
    sendOk(res, { policy: getBrainPolicy() });
  });

  router.patch("/policy", validateBody(patchBrainPolicySchema), (req, res) => {
    const policy = saveBrainPolicy(req.body, req.auth?.user.id);
    sendOk(res, { policy });
  });

  router.post("/learning/run-now", async (req, res, next) => {
    try {
      const report = await runScheduledSelfLearnCycle("user", req.auth?.user.id);
      sendOk(res, { report, policy: getBrainPolicy() });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
