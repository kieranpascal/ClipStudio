import "dotenv/config";
import { createServer as createHttpServer } from "node:http";
import path from "node:path";
import express from "express";
import { createServer as createViteServer } from "vite";
import { closeDb, dbPath, isWalEnabled } from "./db/client";
import { importV1Data } from "./db/importV1";
import { runMigrations } from "./db/migrate";
import { syncSchedulerWithBrainPolicy } from "./ai/promptCompiler";
import { jobQueue } from "./jobs/queue";
import { jobScheduler } from "./jobs/scheduler";
import { requireApiAuth } from "./middleware/auth";
import { csrfOriginGuard } from "./middleware/csrfOriginGuard";
import { securityHeadersMiddleware } from "./middleware/securityHeaders";
import { sendError, sendOk } from "./middleware/validate";
import { createAcademyRouter, createPublicPitchRouter } from "./modules/academy/routes";
import { createAffiliatesRouter } from "./modules/affiliates/routes";
import {
  createPublicRedirectRouter,
  createWebhooksRouter,
} from "./modules/affiliates/publicRoutes";
import { createAiLabRouter } from "./modules/ai-lab/routes";
import { createAssetsRouter } from "./modules/assets/routes";
import { bootstrapEnvSecrets } from "./modules/auth/envBootstrap";
import { createAuthRouter } from "./modules/auth/routes";
import { createBrainRouter } from "./modules/brain/routes";
import { runScheduledSelfLearnCycle } from "./modules/brain/trainingService";
import { createClipsRouter } from "./modules/clips/routes";
import { createDashboardRouter } from "./modules/dashboard/routes";
import { createDistributionRouter } from "./modules/distribution/routes";
import { createPublicRssFeedRouter } from "./modules/distribution/rssFeedRoutes";
import { registerFleetOpsJobHandlers } from "./modules/distribution/waveCascadeAutoService";
import { createLearningRouter, registerLearningJobHandlers } from "./modules/learning/routes";
import { createOmnibusRouter } from "./modules/omnibus/routes";
import { registerOmnibusJobHandlers } from "./modules/omnibus/connectorsService";
import { createExperimentsRouter } from "./modules/experiments/routes";
import { registerEmailJobHandlers } from "./modules/funnels/emailService";
import { registerOfferLadderJobHandlers } from "./modules/funnels/offerLadderService";
import {
  createPublicFunnelsApiRouter,
  createPublicLandingRouter,
} from "./modules/funnels/publicRoutes";
import { createFunnelsRouter } from "./modules/funnels/routes";
import { createLongFormRouter } from "./modules/longform/routes";
import {
  registerResearchJobHandlers,
  syncCrawlerSchedule,
} from "./modules/research/crawlerService";
import { createResearchRouter } from "./modules/research/routes";
import {
  createPublicMediaKitRouter,
  createSponsorsRouter,
} from "./modules/sponsors/routes";
import { createStudioRouter } from "./modules/studio/routes";
import { createAtomicSnapshot, exportMarkdownKnowledge } from "./modules/system/backupsService";
import { createSystemRouter } from "./modules/system/routes";
import { createVodRouter } from "./modules/vod/routes";
import { registerRenderJobHandlers } from "./render/ffmpegRenderer";
import { registerRevenueJobHandlers, syncRevenueSchedules } from "./modules/revenue/daemonService";
import { createDaemonRouter } from "./modules/revenue/daemonRoutes";
import {
  createDmWebhookRouter,
  createPublicLeadMagnetRouter,
  createPublicUgcRouter,
} from "./modules/revenue/publicRoutes";
import { createRevenueRouter } from "./modules/revenue/routes";
import { createWizardsRouter } from "./modules/revenue/wizardsRoutes";

export function createApp(): express.Express {
  registerEmailJobHandlers();
  registerOfferLadderJobHandlers();
  registerFleetOpsJobHandlers();
  registerOmnibusJobHandlers();
  registerLearningJobHandlers();
  const app = express();
  app.disable("x-powered-by");
  app.use(securityHeadersMiddleware);
  app.use(
    express.json({
      limit: "2mb",
      verify: (req, _res, buf) => {
        (req as unknown as { rawBody?: string }).rawBody = buf.toString("utf8");
      },
    })
  );
  app.use(express.urlencoded({ extended: false, limit: "2mb" }));

  app.get("/api/health", (_req, res) => {
    sendOk(res, {
      status: "healthy",
      version: "2.0.0",
      sqliteWalMode: isWalEnabled(),
      dbPath: path.basename(dbPath),
      timestamp: new Date().toISOString(),
    });
  });

  // Public funnel routes (rate-limited, strict validation/HMAC guards)
  app.use("/go", createPublicRedirectRouter());
  app.use("/lp", createPublicLandingRouter());
  app.use("/lm", createPublicLeadMagnetRouter());
  app.use("/ugc", createPublicUgcRouter());
  app.use("/mediakit", createPublicMediaKitRouter());
  app.use("/pitch", createPublicPitchRouter());
  app.use("/feed", createPublicRssFeedRouter());
  app.use("/api/public", createPublicFunnelsApiRouter());
  app.use("/api/webhooks/dm-comment", createDmWebhookRouter());
  app.use("/api/webhooks", createWebhooksRouter());

  app.use("/api", csrfOriginGuard);
  app.use("/api", requireApiAuth);
  app.use("/api/auth", createAuthRouter());
  app.use("/api/clips", createClipsRouter());
  app.use("/api/studio", createStudioRouter());
  app.use("/api/assets", createAssetsRouter());
  app.use("/api/ai-lab", createAiLabRouter());
  app.use("/api/distribution", createDistributionRouter());
  app.use("/api/vod", createVodRouter());
  app.use("/api/longform", createLongFormRouter());
  app.use("/api/dashboard", createDashboardRouter());
  app.use("/api/brain", createBrainRouter());
  app.use("/api/research", createResearchRouter());
  app.use("/api/affiliates", createAffiliatesRouter());
  app.use("/api/funnels", createFunnelsRouter());
  app.use("/api/sponsors", createSponsorsRouter());
  app.use("/api/experiments", createExperimentsRouter());
  app.use("/api/revenue", createRevenueRouter());
  app.use("/api/wizards", createWizardsRouter());
  app.use("/api/daemon", createDaemonRouter());
  app.use("/api/academy", createAcademyRouter());
  app.use("/api/omnibus", createOmnibusRouter());
  app.use("/api/learning", createLearningRouter());
  app.use("/api/system", createSystemRouter());

  app.use("/api/{*splat}", (_req, res) => {
    sendError(res, 404, "NOT_FOUND", "API endpoint not found");
  });

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      const httpErr = err as { type?: string; status?: number; statusCode?: number };
      if (
        httpErr?.type === "entity.too.large" ||
        httpErr?.status === 413 ||
        httpErr?.statusCode === 413
      ) {
        sendError(
          res,
          413,
          "PAYLOAD_TOO_LARGE",
          "Request payload exceeds the maximum allowed size."
        );
        return;
      }
      if (
        httpErr?.type === "entity.parse.failed" ||
        (err instanceof SyntaxError && (httpErr?.status === 400 || httpErr?.statusCode === 400))
      ) {
        sendError(res, 400, "INVALID_JSON", "Malformed JSON request body.");
        return;
      }
      sendError(
        res,
        500,
        "INTERNAL_ERROR",
        "An unexpected internal server error occurred."
      );
    }
  );

  return app;
}

export async function startServer(): Promise<void> {
  bootstrapEnvSecrets();
  runMigrations();
  const importReport =
    process.env.CLIPSTUDIO_SKIP_V1_IMPORT === "true"
      ? { pipelineConfigFound: false, workspaceJsonFound: false, inserted: {} }
      : importV1Data();
  const recovered = jobQueue.recoverStaleJobs();

  jobQueue.registerHandler("self_learn_cycle", async () => {
    const report = await runScheduledSelfLearnCycle("scheduler");
    return {
      summary: report.summary,
      proposedCount: report.proposedRules.length,
      autoPromotedCount: report.autoPromotedRuleIds.length,
    };
  });
  jobQueue.registerHandler("backup_snapshot", async (payload) => {
    const snap = createAtomicSnapshot(
      { notes: typeof payload.notes === "string" ? payload.notes : "Scheduled backup" },
      "scheduler"
    );
    const md = await exportMarkdownKnowledge("scheduler");
    return {
      snapshotId: snap.manifest.id,
      markdownExportId: md.manifest.id,
      sizeBytes: snap.manifest.sizeBytes,
    };
  });
  registerResearchJobHandlers();
  registerRenderJobHandlers();
  registerEmailJobHandlers();
  registerOfferLadderJobHandlers();
  registerFleetOpsJobHandlers();
  registerOmnibusJobHandlers();
  registerLearningJobHandlers();
  registerRevenueJobHandlers();
  syncCrawlerSchedule();
  syncSchedulerWithBrainPolicy();
  syncRevenueSchedules();

  jobQueue.start();
  jobScheduler.start();

  const app = createApp();
  const rootDir = process.cwd();

  if (process.env.NODE_ENV === "production") {
    const distDir = path.join(rootDir, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT || 3000);
  const httpServer = createHttpServer(app);

  const shutdown = () => {
    jobScheduler.stop();
    jobQueue.stop();
    httpServer.close(() => {
      closeDb();
      process.exit(0);
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);

  httpServer.listen(port, "0.0.0.0", () => {
    console.log(
      `[ClipStudio V2] http://localhost:${port} | WAL=${isWalEnabled()} | recoveredJobs=${recovered} | v1Inserted=${JSON.stringify(importReport.inserted)}`
    );
  });
}

const isEntrypoint =
  typeof process.argv[1] === "string" &&
  path.resolve(process.argv[1]).toLowerCase() ===
    path.resolve(import.meta.filename).toLowerCase();

if (isEntrypoint) {
  void startServer();
}
