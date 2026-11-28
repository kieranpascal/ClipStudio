import { Router } from "express";
import {
  analyzeCommentsRequestSchema,
  counterClipRequestSchema,
  createCrawlerSchema,
  crossNicheTransferSchema,
  deepScanRequestSchema,
  draftCommentReplyRequestSchema,
  formatDnaRequestSchema,
  gapsScanRequestSchema,
  newsRequestSchema,
  patchCrawlerSchema,
  patchSignalRequestSchema,
  promoteSignalPlaybookSchema,
  rivalXrayRequestSchema,
  saveFormatDnaSchema,
  signalsQuerySchema,
  trendsRequestSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody } from "../../middleware/validate";
import { transferCrossNicheDna } from "./crossNicheService";
import {
  listRivalMonetizationProfiles,
  runRivalMonetizationXray,
} from "./rivalXrayService";
import {
  analyzeCommentsAndBuyingIntent,
  draftOrUpdateBuyingIntentReply,
  listBuyingIntentInbox,
} from "./commentsService";
import {
  createCrawlerFeed,
  deleteCrawlerFeed,
  listCrawlersWithTelemetry,
  triggerCrawlerRunJob,
  updateCrawlerFeed,
} from "./crawlerService";
import {
  createClipFromSignal,
  listResearchSignals,
  promoteSignalToPlaybook,
  runDeepResearchScan,
  updateResearchSignal,
} from "./deepScanService";
import { extractFormatDna, saveFormatDnaToPlaybook } from "./formatDnaService";
import { createCounterClip, runGapAndRivalScan } from "./gapRivalService";
import { listIndustryNews, listTrends, scanOrPromoteIndustryNews, scanOrUpdateTrends } from "./trendsNewsService";

export function createResearchRouter(): Router {
  const router = Router();

  router.get("/signals", (req, res) => {
    const parsed = signalsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "Invalid query");
      return;
    }
    sendOk(res, listResearchSignals(parsed.data));
  });

  router.post("/deep-scan", validateBody(deepScanRequestSchema), async (req, res) => {
    try {
      const result = await runDeepResearchScan(req.body, "user", req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      sendError(res, 500, "DEEP_SCAN_FAILED", err instanceof Error ? err.message : "Deep scan failed");
    }
  });

  router.patch("/signals/:id", validateBody(patchSignalRequestSchema), (req, res) => {
    const updated = updateResearchSignal(req.params.id, req.body, req.auth?.user.id);
    if (!updated) {
      sendError(res, 404, "SIGNAL_NOT_FOUND", "Research signal not found");
      return;
    }
    sendOk(res, { signal: updated });
  });

  router.post(
    "/signals/:id/promote-playbook",
    validateBody(promoteSignalPlaybookSchema),
    (req, res) => {
      const result = promoteSignalToPlaybook(req.params.id, req.body, req.auth?.user.id);
      if (!result) {
        sendError(res, 404, "SIGNAL_NOT_FOUND", "Research signal not found");
        return;
      }
      sendOk(res, result, 201);
    }
  );

  router.post("/signals/:id/create-clip", async (req, res) => {
    try {
      const result = await createClipFromSignal(req.params.id, "user", req.auth?.user.id);
      if (!result) {
        sendError(res, 404, "SIGNAL_NOT_FOUND", "Research signal not found");
        return;
      }
      sendOk(res, result, 201);
    } catch (err) {
      sendError(res, 500, "CLIP_CREATE_FAILED", err instanceof Error ? err.message : "Failed to create clip");
    }
  });

  router.post("/gaps", validateBody(gapsScanRequestSchema), async (req, res) => {
    try {
      const result = await runGapAndRivalScan(req.body, req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      sendError(res, 500, "GAP_SCAN_FAILED", err instanceof Error ? err.message : "Gap scan failed");
    }
  });

  router.post("/counter-clip", validateBody(counterClipRequestSchema), async (req, res) => {
    try {
      const result = await createCounterClip(req.body, "user", req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      sendError(res, 500, "COUNTER_CLIP_FAILED", err instanceof Error ? err.message : "Counter-clip creation failed");
    }
  });

  router.post("/format-dna", validateBody(formatDnaRequestSchema), async (req, res) => {
    try {
      const result = await extractFormatDna(req.body, "user", req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      sendError(res, 500, "FORMAT_DNA_FAILED", err instanceof Error ? err.message : "Format DNA extraction failed");
    }
  });

  router.post("/format-dna/save-to-playbook", validateBody(saveFormatDnaSchema), (req, res) => {
    try {
      const result = saveFormatDnaToPlaybook(req.body, "user", req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      sendError(res, 400, "FORMAT_DNA_SAVE_FAILED", err instanceof Error ? err.message : "Could not save Format DNA");
    }
  });

  router.post("/comments/analyze", validateBody(analyzeCommentsRequestSchema), async (req, res) => {
    try {
      const result = await analyzeCommentsAndBuyingIntent(req.body, "user", req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      sendError(res, 500, "COMMENTS_ANALYZE_FAILED", err instanceof Error ? err.message : "Comment analysis failed");
    }
  });

  router.get("/comments/draft-reply", (_req, res) => {
    sendOk(res, listBuyingIntentInbox());
  });

  router.post("/comments/draft-reply", validateBody(draftCommentReplyRequestSchema), async (req, res) => {
    try {
      const result = await draftOrUpdateBuyingIntentReply(req.body, req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      sendError(res, 500, "DRAFT_REPLY_FAILED", err instanceof Error ? err.message : "Draft reply failed");
    }
  });

  router.get("/trends", (_req, res) => {
    sendOk(res, listTrends());
  });

  router.post("/trends", validateBody(trendsRequestSchema), async (req, res) => {
    try {
      const result = await scanOrUpdateTrends(req.body, req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      sendError(res, 500, "TRENDS_FAILED", err instanceof Error ? err.message : "Trends scan failed");
    }
  });

  router.get("/news", (req, res) => {
    const category = typeof req.query.category === "string" ? req.query.category : "all";
    sendOk(res, { items: listIndustryNews(category) });
  });

  router.post("/news", validateBody(newsRequestSchema), async (req, res) => {
    try {
      const result = await scanOrPromoteIndustryNews(req.body, req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      sendError(res, 500, "NEWS_FAILED", err instanceof Error ? err.message : "Industry news scan failed");
    }
  });

  router.get("/crawlers", (_req, res) => {
    sendOk(res, listCrawlersWithTelemetry());
  });

  router.post("/crawlers", validateBody(createCrawlerSchema), (req, res) => {
    try {
      const crawler = createCrawlerFeed(req.body, req.auth?.user.id);
      sendOk(res, { crawler }, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Crawler creation failed";
      const status = msg.startsWith("SSRF_BLOCKED:") || msg.startsWith("UNSAFE_URL:") ? 400 : 500;
      sendError(res, status, "SSRF_BLOCKED", msg);
    }
  });

  router.patch("/crawlers/:id", validateBody(patchCrawlerSchema), (req, res) => {
    try {
      const updated = updateCrawlerFeed(req.params.id, req.body, req.auth?.user.id);
      if (!updated) {
        sendError(res, 404, "CRAWLER_NOT_FOUND", "Crawler feed not found");
        return;
      }
      sendOk(res, { crawler: updated });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Crawler update failed";
      const status = msg.startsWith("SSRF_BLOCKED:") || msg.startsWith("UNSAFE_URL:") ? 400 : 500;
      sendError(res, status, "SSRF_BLOCKED", msg);
    }
  });

  router.delete("/crawlers/:id", (req, res) => {
    const deleted = deleteCrawlerFeed(req.params.id, req.auth?.user.id);
    if (!deleted) {
      sendError(res, 404, "CRAWLER_NOT_FOUND", "Crawler feed not found");
      return;
    }
    sendOk(res, { deleted: true });
  });

  router.post("/crawlers/:id/run", async (req, res) => {
    try {
      const result = await triggerCrawlerRunJob(req.params.id, req.auth?.user.id);
      if (!result) {
        sendError(res, 404, "CRAWLER_NOT_FOUND", "Crawler feed not found");
        return;
      }
      sendOk(res, result, 201);
    } catch (err) {
      sendError(res, 500, "CRAWLER_RUN_FAILED", err instanceof Error ? err.message : "Crawler run failed");
    }
  });

  router.get("/rival-xray", (_req, res) => {
    sendOk(res, { profiles: listRivalMonetizationProfiles(30) });
  });

  router.post("/rival-xray", validateBody(rivalXrayRequestSchema), async (req, res) => {
    try {
      const result = await runRivalMonetizationXray(req.body, "user", req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Rival X-Ray failed";
      sendError(res, msg.startsWith("UNSAFE_URL:") ? 400 : 500, "RIVAL_XRAY_FAILED", msg);
    }
  });

  router.post(
    "/cross-niche-transfer",
    validateBody(crossNicheTransferSchema),
    async (req, res) => {
      try {
        const result = await transferCrossNicheDna(req.body, "user", req.auth?.user.id);
        sendOk(res, result, 201);
      } catch (err) {
        sendError(
          res,
          500,
          "CROSS_NICHE_TRANSFER_FAILED",
          err instanceof Error ? err.message : "Cross-niche transfer failed"
        );
      }
    }
  );

  return router;
}
