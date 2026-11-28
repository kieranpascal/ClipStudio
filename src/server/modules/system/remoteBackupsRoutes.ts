import { Router } from "express";
import { z } from "zod";
import {
  createBackupSnapshotSchema,
  remoteAlertSchema,
  remoteCommandSchema,
  restoreBackupSchema,
  saveRemoteWebhookSchema,
  updateComputeRoutingSchema,
  updateRemoteBridgeSchema,
} from "../../../shared/schemas";
import { requireBrowserScope } from "../../middleware/auth";
import { hasTraversalPayload, isPathSegmentSafe } from "../../middleware/pathSafety";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  createAtomicSnapshot,
  exportMarkdownKnowledge,
  listBackupsManifest,
  resolveBackupDownloadPath,
  restoreBackupSnapshot,
} from "./backupsService";
import { getComputeRoutingSummary, updateComputeRoutingConfig } from "./computeService";
import { getGitOpsStatus } from "./gitopsService";
import {
  dispatchRemoteAlert,
  dispatchRemoteSlashCommand,
  getRemoteBridgeState,
  saveRemoteWebhook,
  updateRemoteBridgeConfig,
} from "./remoteOpsService";

const idParamSchema = z.object({ id: z.string().trim().min(1).max(120) });

export function createSystemPhase8Router(): Router {
  const router = Router();

  router.get("/compute", async (_req, res, next) => {
    try {
      sendOk(res, await getComputeRoutingSummary());
    } catch (err) {
      next(err);
    }
  });

  router.put("/compute", validateBody(updateComputeRoutingSchema), async (req, res, next) => {
    try {
      sendOk(res, await updateComputeRoutingConfig(req.body, "user", req.auth?.user.id));
    } catch (err) {
      next(err);
    }
  });

  router.get("/remote", (_req, res) => {
    sendOk(res, getRemoteBridgeState());
  });

  router.put("/remote/config", requireBrowserScope, validateBody(updateRemoteBridgeSchema), (req, res) => {
    sendOk(res, updateRemoteBridgeConfig(req.body, req.auth?.user.id));
  });

  router.post("/remote/webhook", requireBrowserScope, validateBody(saveRemoteWebhookSchema), (req, res) => {
    const out = saveRemoteWebhook(req.body.provider, req.body.webhookUrl, req.auth?.user.id);
    if (!out.ok) {
      sendError(res, 400, "SSRF_WEBHOOK_REJECTED", out.error);
      return;
    }
    sendOk(res, out.state);
  });

  router.post("/remote/command", validateBody(remoteCommandSchema), async (req, res, next) => {
    try {
      sendOk(res, await dispatchRemoteSlashCommand(req.body, req.auth?.user.id));
    } catch (err) {
      next(err);
    }
  });

  router.post("/remote/alert", validateBody(remoteAlertSchema), async (req, res, next) => {
    try {
      sendOk(res, await dispatchRemoteAlert(req.body, req.auth?.user.id));
    } catch (err) {
      sendError(res, 400, "ALERT_FAILED", err instanceof Error ? err.message : "Failed to dispatch alert");
    }
  });

  router.get("/backups", (_req, res) => {
    sendOk(res, { backups: listBackupsManifest() });
  });

  router.post("/backups/snapshot", validateBody(createBackupSnapshotSchema), (req, res) => {
    const result = createAtomicSnapshot(req.body, "user", req.auth?.user.id);
    sendOk(res, result, 201);
  });

  router.post(
    "/backups/:id/restore",
    requireBrowserScope,
    validateParams(idParamSchema),
    validateBody(restoreBackupSchema),
    async (req, res, next) => {
      const id = String(req.params.id);
      if (hasTraversalPayload(req.originalUrl) || !isPathSegmentSafe(id)) {
        sendError(res, 400, "INVALID_BACKUP_ID", "Invalid backup identifier");
        return;
      }
      try {
        const out = await restoreBackupSnapshot(
          id,
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, out, out.status === "awaiting_approval" ? 202 : 200);
      } catch (err) {
        sendError(
          res,
          400,
          "BACKUP_RESTORE_FAILED",
          err instanceof Error ? err.message : "Failed to restore snapshot"
        );
      }
    }
  );

  router.post("/backups/export-markdown", async (req, res, next) => {
    try {
      const result = await exportMarkdownKnowledge("user", req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      next(err);
    }
  });

  router.get("/backups/:id/download", validateParams(idParamSchema), (req, res) => {
    const id = String(req.params.id);
    if (hasTraversalPayload(req.originalUrl) || !isPathSegmentSafe(id)) {
      sendError(res, 400, "INVALID_BACKUP_ID", "Invalid backup identifier");
      return;
    }
    const resolved = resolveBackupDownloadPath(id);
    if (!resolved) {
      sendError(res, 404, "BACKUP_NOT_FOUND", "Backup artifact not found");
      return;
    }
    res.download(resolved.filePath, resolved.filename);
  });

  router.get("/gitops", async (_req, res, next) => {
    try {
      sendOk(res, await getGitOpsStatus());
    } catch (err) {
      next(err);
    }
  });

  return router;
}
