import { Router } from "express";
import { z } from "zod";
import {
  applyDisclosureSchema,
  brandPresetCreateSchema,
  carouselExportSchema,
  carouselGenerateSchema,
  carouselUpdateSchema,
  complianceCheckSchema,
  localizeClipSchema,
  renderVideoRequestSchema,
  reviewNoteCreateSchema,
  slangDictionaryPutSchema,
  subtitleGuardSchema,
  voiceoverMasterSchema,
} from "../../../shared/schemas";
import type { StudioCapabilitiesResponse } from "../../../shared/types";
import { jobQueue } from "../../jobs/queue";
import { hasTraversalPayload, isPathSegmentSafe } from "../../middleware/pathSafety";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import { LOUDNESS_PRESETS, masterVoiceoverWav } from "../../render/audioDsp";
import { probeFfmpegCapabilities } from "../../render/ffmpegProbe";
import { listRenderEngines } from "../../render/types";
import { createStudioApexRouter } from "./apexStudioRoutes";
import { createStudioPhase9aRouter } from "./phase9aRoutes";
import { createStudioCraftRouter } from "./studioCraftRoutes";
import { transcribeWithLocalWhisper } from "../../render/whisperTranscribe";
import {
  exportCarouselDeck,
  generateCarouselDeck,
  listCarousels,
  updateCarouselDeck,
} from "./carouselService";
import {
  calculateClipHealth,
  gradeClipHook,
  runClipQaAudit,
} from "./clipScoringService";
import {
  SUPPORTED_LOCALES,
  applyComplianceDisclosure,
  generateTrialReelHooks,
  localizeClipContent,
  runCompliancePreflight,
} from "./studioAiService";
import {
  addBrandPreset,
  addClipReviewNote,
  analyzeAssetAlignment,
  applySlangToClip,
  checkClipSubtitleGuard,
  enqueueVideoRenderJob,
  getBrandPresets,
  getSlangDictionary,
  injectAlignedBrollDips,
  listClipAssets,
  resolveSafeAssetFile,
  saveSlangDictionary,
  toggleClipReviewNote,
} from "./studioService";

const clipIdSchema = z.object({ id: z.string().trim().min(1) });
const jobIdSchema = z.object({ jobId: z.string().trim().min(1) });
const assetIdSchema = z.object({ assetId: z.string().trim().min(1) });
const noteParamSchema = z.object({
  id: z.string().trim().min(1),
  noteId: z.string().trim().min(1),
});

export function createStudioRouter(): Router {
  const router = Router();
  router.use(createStudioPhase9aRouter());
  router.use(createStudioApexRouter());
  router.use(createStudioCraftRouter());

  router.get("/capabilities", async (_req, res) => {
    const renderProbe = await probeFfmpegCapabilities();
    const payload: StudioCapabilitiesResponse = {
      renderProbe,
      engines: listRenderEngines(),
      loudnessPresets: LOUDNESS_PRESETS,
      locales: SUPPORTED_LOCALES,
      slangDictionary: getSlangDictionary(),
      brandPresets: getBrandPresets(),
    };
    sendOk(res, payload);
  });

  router.post("/clips/:id/hook-grade", validateParams(clipIdSchema), async (req, res, next) => {
    try {
      const result = await gradeClipHook(String(req.params.id), "user", req.auth?.user.id);
      sendOk(res, result);
    } catch (err) {
      next(err);
    }
  });

  router.post("/clips/:id/health", validateParams(clipIdSchema), (req, res, next) => {
    try {
      const result = calculateClipHealth(String(req.params.id), "user", req.auth?.user.id);
      sendOk(res, result);
    } catch (err) {
      next(err);
    }
  });

  router.post("/clips/:id/qa", validateParams(clipIdSchema), (req, res, next) => {
    try {
      const result = runClipQaAudit(String(req.params.id), "user", req.auth?.user.id);
      sendOk(res, result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/clips/:id/localize",
    validateParams(clipIdSchema),
    validateBody(localizeClipSchema),
    async (req, res, next) => {
      try {
        const result = await localizeClipContent(
          String(req.params.id),
          req.body.locale,
          "user",
          req.auth?.user.id
        );
        sendOk(res, result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post("/clips/:id/trial-hooks", validateParams(clipIdSchema), async (req, res, next) => {
    try {
      const result = await generateTrialReelHooks(String(req.params.id), "user", req.auth?.user.id);
      sendOk(res, result);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    "/clips/:id/compliance-check",
    validateParams(clipIdSchema),
    validateBody(complianceCheckSchema),
    (req, res, next) => {
      try {
        const result = runCompliancePreflight(
          String(req.params.id),
          req.body,
          "user",
          req.auth?.user.id
        );
        sendOk(res, result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/clips/:id/compliance-disclosure",
    validateParams(clipIdSchema),
    validateBody(applyDisclosureSchema),
    (req, res, next) => {
      try {
        const result = applyComplianceDisclosure(
          String(req.params.id),
          req.body.jurisdiction,
          req.body.disclosureText,
          "user",
          req.auth?.user.id
        );
        sendOk(res, result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/clips/:id/subtitle-guard",
    validateParams(clipIdSchema),
    validateBody(subtitleGuardSchema),
    (req, res, next) => {
      try {
        const result = checkClipSubtitleGuard(String(req.params.id), req.body);
        sendOk(res, result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/clips/:id/voiceover",
    validateParams(clipIdSchema),
    validateBody(voiceoverMasterSchema),
    async (req, res, next) => {
      try {
        const clipId = String(req.params.id);
        const result = await masterVoiceoverWav({
          clipId,
          voiceName: req.body.voiceName,
          style: req.body.style,
          script: req.body.script || "Broadcast Studio voiceover track",
          presetId: req.body.presetId,
          highPassHz: req.body.highPassHz,
          voicePresenceEq: req.body.voicePresenceEq,
          paceMultiplier: req.body.paceMultiplier,
        });
        sendOk(res, result, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post("/clips/:id/transcribe", validateParams(clipIdSchema), async (req, res, next) => {
    try {
      const mediaPath = typeof req.body?.mediaPath === "string" ? req.body.mediaPath : null;
      const result = await transcribeWithLocalWhisper({
        clipId: String(req.params.id),
        mediaPath,
      });
      sendOk(res, result);
    } catch (err) {
      if (err instanceof Error && err.message === "INVALID_MEDIA_PATH") {
        sendError(res, 400, "INVALID_MEDIA_PATH", "Media path must stay inside the data directory");
        return;
      }
      next(err);
    }
  });

  router.post(
    "/clips/:id/render",
    validateParams(clipIdSchema),
    validateBody(renderVideoRequestSchema),
    (req, res, next) => {
      try {
        const job = enqueueVideoRenderJob(String(req.params.id), req.body, req.auth?.user.id);
        sendOk(res, { job }, 202);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get("/clips/:id/assets", validateParams(clipIdSchema), (req, res) => {
    sendOk(res, { assets: listClipAssets(String(req.params.id)) });
  });

  router.get("/jobs/:jobId", validateParams(jobIdSchema), (req, res) => {
    const job = jobQueue.getJob(String(req.params.jobId));
    if (!job) {
      sendError(res, 404, "NOT_FOUND", "Render job not found");
      return;
    }
    sendOk(res, { job });
  });

  router.get("/assets/:assetId/file", validateParams(assetIdSchema), (req, res) => {
    const assetId = String(req.params.assetId);
    if (hasTraversalPayload(req.originalUrl) || !isPathSegmentSafe(assetId)) {
      sendError(res, 400, "INVALID_ASSET_ID", "Invalid asset identifier");
      return;
    }
    const resolved = resolveSafeAssetFile(assetId);
    if (!resolved) {
      sendError(res, 404, "NOT_FOUND", "Asset file not found");
      return;
    }
    res.sendFile(resolved.filePath);
  });

  router.post("/clips/:id/apply-slang", validateParams(clipIdSchema), (req, res, next) => {
    try {
      sendOk(res, applySlangToClip(String(req.params.id)));
    } catch (err) {
      next(err);
    }
  });

  router.get("/slang-dictionary", (_req, res) => {
    sendOk(res, { entries: getSlangDictionary() });
  });

  router.put("/slang-dictionary", validateBody(slangDictionaryPutSchema), (req, res) => {
    sendOk(res, { entries: saveSlangDictionary(req.body.entries) });
  });

  router.get("/brand-presets", (_req, res) => {
    sendOk(res, { presets: getBrandPresets() });
  });

  router.post("/brand-presets", validateBody(brandPresetCreateSchema), (req, res) => {
    sendOk(res, { presets: addBrandPreset(req.body) }, 201);
  });

  router.post(
    "/clips/:id/review-notes",
    validateParams(clipIdSchema),
    validateBody(reviewNoteCreateSchema),
    (req, res, next) => {
      try {
        sendOk(res, addClipReviewNote(String(req.params.id), req.body), 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch("/clips/:id/review-notes/:noteId/toggle", validateParams(noteParamSchema), (req, res) => {
    const clip = toggleClipReviewNote(String(req.params.id), String(req.params.noteId));
    if (!clip) {
      sendError(res, 404, "NOT_FOUND", "Clip not found");
      return;
    }
    sendOk(res, { clip });
  });

  router.get("/clips/:id/asset-alignment", validateParams(clipIdSchema), (req, res, next) => {
    try {
      sendOk(res, analyzeAssetAlignment(String(req.params.id)));
    } catch (err) {
      next(err);
    }
  });

  router.post("/clips/:id/asset-alignment/inject", validateParams(clipIdSchema), (req, res, next) => {
    try {
      sendOk(res, injectAlignedBrollDips(String(req.params.id)));
    } catch (err) {
      next(err);
    }
  });

  router.get("/carousels", (_req, res) => {
    sendOk(res, { carousels: listCarousels() });
  });

  router.post("/carousels/generate", validateBody(carouselGenerateSchema), async (req, res, next) => {
    try {
      const result = await generateCarouselDeck(req.body, "user", req.auth?.user.id);
      sendOk(res, result, 201);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    "/carousels/:id",
    validateParams(clipIdSchema),
    validateBody(carouselUpdateSchema),
    (req, res) => {
      const clip = updateCarouselDeck(String(req.params.id), req.body);
      if (!clip) {
        sendError(res, 404, "NOT_FOUND", "Carousel not found");
        return;
      }
      sendOk(res, { clip });
    }
  );

  router.post(
    "/carousels/:id/export",
    validateParams(clipIdSchema),
    validateBody(carouselExportSchema),
    async (req, res, next) => {
      try {
        const result = await exportCarouselDeck(String(req.params.id), req.body);
        sendOk(res, result, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
