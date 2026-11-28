import { Router, type Response } from "express";
import { z } from "zod";
import {
  createIngestionSourceSchema,
  importOpmlSchema,
  pauseLowRoiSourcesSchema,
  runOmnibusIngestSchema,
  updateIngestionSourceSchema,
} from "../../../shared/schemas";
import type { ConvergenceBadge } from "../../../shared/types";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  createIngestionSource,
  deleteIngestionSource,
  getSaasLaunchRadar,
  importOpmlSources,
  listIngestionSources,
  runOmnibusIngestCycle,
  spinUpLaunchOfferAndClip,
  updateIngestionSource,
} from "./connectorsService";
import { listNarrativeClusters } from "./convergenceService";
import { computeSourceRoiReport, pauseLowRoiSources } from "./sourceRoiService";

const idParamSchema = z.object({ id: z.string().trim().min(1).max(120) });
const launchIdParamSchema = z.object({ launchId: z.string().trim().min(1).max(120) });

function handleOmnibusError(res: Response, err: unknown, fallbackCode: string) {
  const msg = err instanceof Error ? err.message : "Omnibus operation failed";
  if (msg.startsWith("SSRF_BLOCKED:")) {
    sendError(res, 400, "SSRF_BLOCKED", msg.replace(/^SSRF_BLOCKED:/, ""));
    return;
  }
  if (msg.startsWith("OPML_EMPTY:")) {
    sendError(res, 400, "OPML_EMPTY", msg.replace(/^OPML_EMPTY:/, ""));
    return;
  }
  sendError(res, 400, fallbackCode, msg);
}

export function createOmnibusRouter(): Router {
  const router = Router();

  router.get("/sources", (_req, res) => {
    sendOk(res, { sources: listIngestionSources() });
  });

  router.post("/sources", validateBody(createIngestionSourceSchema), (req, res) => {
    try {
      const source = createIngestionSource(req.body, req.auth?.user.id);
      sendOk(res, { source }, 201);
    } catch (err) {
      handleOmnibusError(res, err, "SOURCE_CREATE_FAILED");
    }
  });

  router.patch(
    "/sources/:id",
    validateParams(idParamSchema),
    validateBody(updateIngestionSourceSchema),
    (req, res) => {
      try {
        const source = updateIngestionSource(String(req.params.id), req.body, req.auth?.user.id);
        if (!source) {
          sendError(res, 404, "SOURCE_NOT_FOUND", "Ingestion source not found");
          return;
        }
        sendOk(res, { source });
      } catch (err) {
        handleOmnibusError(res, err, "SOURCE_UPDATE_FAILED");
      }
    }
  );

  router.delete("/sources/:id", validateParams(idParamSchema), (req, res) => {
    const deleted = deleteIngestionSource(String(req.params.id), req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "SOURCE_NOT_FOUND", "Ingestion source not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  router.post("/sources/import-opml", validateBody(importOpmlSchema), (req, res) => {
    try {
      const out = importOpmlSources(req.body, req.auth?.user.id);
      sendOk(res, out, 201);
    } catch (err) {
      handleOmnibusError(res, err, "OPML_IMPORT_FAILED");
    }
  });

  router.post("/ingest", validateBody(runOmnibusIngestSchema), async (req, res) => {
    try {
      const report = await runOmnibusIngestCycle(req.body, "user", req.auth?.user.id);
      sendOk(res, report);
    } catch (err) {
      handleOmnibusError(res, err, "OMNIBUS_INGEST_FAILED");
    }
  });

  router.get("/clusters", (req, res) => {
    const badge =
      typeof req.query.badge === "string" &&
      ["single_source", "emerging_2x", "breakout_convergence"].includes(req.query.badge)
        ? (req.query.badge as ConvergenceBadge)
        : undefined;
    sendOk(res, { clusters: listNarrativeClusters({ badge }) });
  });

  router.get("/launch-radar", (_req, res) => {
    sendOk(res, { launches: getSaasLaunchRadar() });
  });

  router.post(
    "/launch-radar/:launchId/spin-up",
    validateParams(launchIdParamSchema),
    (req, res) => {
      try {
        const result = spinUpLaunchOfferAndClip(String(req.params.launchId), req.auth?.user.id);
        sendOk(res, result, 201);
      } catch (err) {
        handleOmnibusError(res, err, "LAUNCH_SPINUP_FAILED");
      }
    }
  );

  router.get("/source-roi", (_req, res) => {
    sendOk(res, computeSourceRoiReport());
  });

  router.post("/source-roi/pause-low-roi", validateBody(pauseLowRoiSourcesSchema), (req, res) => {
    const out = pauseLowRoiSources(req.body, req.auth?.user.id);
    sendOk(res, out);
  });

  return router;
}
