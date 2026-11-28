import { count, desc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import {
  enqueueJobSchema,
  exportEntityParamSchema,
  exportFormatQuerySchema,
  globalSearchQuerySchema,
  workspaceConfigKeySchema,
  workspaceConfigPutSchema,
} from "../../../shared/schemas";
import type { SystemStats } from "../../../shared/types";
import { db, dbPath, isWalEnabled } from "../../db/client";
import {
  affiliateOffers,
  auditLogs,
  clips,
  jobs,
  landingPages,
  longFormBlueprints,
  playbookRules,
  researchSignals,
  secretsVault,
  vodSessions,
  workspaceConfig,
} from "../../db/schema";
import { jobQueue } from "../../jobs/queue";
import { jobScheduler } from "../../jobs/scheduler";
import { requireBrowserScope } from "../../middleware/auth";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { writeAuditLog } from "../auth/audit";
import { createApexSystemRouter } from "./apexSystemRoutes";
import { readExportableRows, serializeRowsToCsv } from "./exportService";
import { getSystemDiagnostics, searchGlobalEntities } from "./phase9aService";
import { createSystemPhase8Router } from "./remoteBackupsRoutes";
import { runIdempotentDemoSeed } from "./seedDemo";

function readCount(table: Parameters<typeof db.select>[0] extends never ? never : any): number {
  const row = db.select({ total: count() }).from(table).get();
  return Number(row?.total || 0);
}

export function createSystemRouter(): Router {
  const router = Router();

  router.get("/stats", (_req, res) => {
    const jobsQueued =
      db
        .select({ total: count() })
        .from(jobs)
        .where(eq(jobs.status, "queued"))
        .get()?.total ?? 0;
    const jobsRunning =
      db
        .select({ total: count() })
        .from(jobs)
        .where(eq(jobs.status, "running"))
        .get()?.total ?? 0;

    const stats: SystemStats = {
      sqliteWalMode: isWalEnabled(),
      dbPath,
      counts: {
        clips: readCount(clips),
        vodSessions: readCount(vodSessions),
        longFormBlueprints: readCount(longFormBlueprints),
        researchSignals: readCount(researchSignals),
        affiliateOffers: readCount(affiliateOffers),
        landingPages: readCount(landingPages),
        playbookRules: readCount(playbookRules),
        jobsQueued: Number(jobsQueued),
        jobsRunning: Number(jobsRunning),
        auditLogs: readCount(auditLogs),
        secretsStored: readCount(secretsVault),
      },
      scheduler: jobScheduler.getStatus(),
    };

    sendOk(res, stats);
  });

  router.get("/config", (_req, res) => {
    const rows = db.select().from(workspaceConfig).all();
    const map: Record<string, unknown> = {};
    for (const row of rows) {
      map[row.key] = row.valueJson;
    }
    sendOk(res, { config: map });
  });

  router.put(
    "/config/:key",
    requireBrowserScope,
    validateParams(z.object({ key: workspaceConfigKeySchema })),
    validateBody(workspaceConfigPutSchema),
    (req, res) => {
      const key = String(req.params.key);
      const now = new Date().toISOString();

      db.insert(workspaceConfig)
        .values({
          key,
          valueJson: req.body.value,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: workspaceConfig.key,
          set: {
            valueJson: req.body.value,
            updatedAt: now,
          },
        })
        .run();

      writeAuditLog({
        actor: "user",
        action: "workspace_config_updated",
        entityType: "workspace_config",
        entityId: key,
        status: "executed",
        details: { userId: req.auth?.user.id ?? null },
      });

      sendOk(res, { key, value: req.body.value, updatedAt: now });
    }
  );

  router.get("/jobs", (_req, res) => {
    sendOk(res, { jobs: jobQueue.listJobs(50) });
  });

  router.post("/jobs", validateBody(enqueueJobSchema), (req, res) => {
    const created = jobQueue.enqueue(req.body);
    writeAuditLog({
      actor: "user",
      action: "job_enqueued",
      entityType: "job",
      entityId: created.id,
      status: "executed",
      details: { jobType: created.jobType },
    });
    sendOk(res, { job: created }, 201);
  });

  router.get("/audit", (_req, res) => {
    const logs = db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(60)
      .all()
      .map((row) => ({
        id: row.id,
        actor: row.actor,
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        status: row.status,
        details: row.detailsJson ?? null,
        createdAt: row.createdAt,
      }));
    sendOk(res, { logs });
  });

  router.get("/search", (req, res) => {
    const parsed = globalSearchQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid search query");
      return;
    }
    sendOk(res, searchGlobalEntities(parsed.data.q, parsed.data.limit));
  });

  router.get("/diagnostics", async (_req, res, next) => {
    try {
      const diagnostics = await getSystemDiagnostics();
      sendOk(res, diagnostics);
    } catch (err) {
      next(err);
    }
  });

  router.get(
    "/export/:entity",
    validateParams(exportEntityParamSchema),
    (req, res) => {
      const parsed = exportFormatQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid format");
        return;
      }
      const entity = exportEntityParamSchema.parse(req.params).entity;
      const format = parsed.data.format;
      const rows = readExportableRows(entity);
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const filename = `clipstudio-${entity}-${stamp}.${format}`;

      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("X-Content-Type-Options", "nosniff");

      if (format === "json") {
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.status(200).send(JSON.stringify({ entity, count: rows.length, exportedAt: new Date().toISOString(), rows }, null, 2));
        return;
      }

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.status(200).send(serializeRowsToCsv(rows));
    }
  );

  router.post("/seed-demo", requireBrowserScope, (req, res) => {
    if (req.auth?.user.role !== "owner") {
      sendError(res, 403, "FORBIDDEN", "Only the workspace owner can load starter demo data");
      return;
    }
    const outcome = runIdempotentDemoSeed(req.auth.user.id);
    sendOk(res, outcome, outcome.seeded ? 201 : 200);
  });

  router.use(createSystemPhase8Router());
  router.use(createApexSystemRouter());

  return router;
}
