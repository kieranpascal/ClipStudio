import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import {
  aiLabChatSchema,
  aiLabImageSchema,
  aiLabMusicSchema,
  aiLabTranscribeSchema,
  aiLabVideoSchema,
  aiLabVoiceProducerSchema,
  generateMotionCardSchema,
} from "../../../shared/schemas";
import { sendError, sendOk, validateBody } from "../../middleware/validate";
import { resolveDataDir } from "../../db/client";
import { listProceduralMotionCards, synthesizeMotionCard } from "../../render/motionCardSynth";
import { getAiLabBudgetSummary } from "./costGuard";
import { resolveAiLabDir } from "./localGenerators";
import {
  runAiLabChat,
  runAiLabImage,
  runAiLabMusic,
  runAiLabTranscribe,
  runAiLabVideo,
  runVoiceProducerCue,
} from "./service";

const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+$/;

export function createAiLabRouter(): Router {
  const router = Router();

  router.get("/budget", async (_req, res, next) => {
    try {
      const budget = await getAiLabBudgetSummary();
      sendOk(res, budget);
    } catch (err) {
      next(err);
    }
  });

  router.post("/chat", validateBody(aiLabChatSchema), async (req, res, next) => {
    try {
      const out = await runAiLabChat(req.body);
      sendOk(res, out);
    } catch (err) {
      next(err);
    }
  });

  router.post("/voice-producer", validateBody(aiLabVoiceProducerSchema), async (req, res, next) => {
    try {
      const out = await runVoiceProducerCue(req.body);
      sendOk(res, out);
    } catch (err) {
      next(err);
    }
  });

  router.post("/image", validateBody(aiLabImageSchema), async (req, res, next) => {
    try {
      const out = await runAiLabImage(req.body, "user", req.auth?.user.id);
      sendOk(res, out, out.status === "awaiting_approval" ? 202 : 200);
    } catch (err) {
      if (err instanceof Error && err.message.includes("spend cap")) {
        sendError(res, 402, "BUDGET_CAP_EXCEEDED", err.message);
        return;
      }
      next(err);
    }
  });

  router.post("/video", validateBody(aiLabVideoSchema), async (req, res, next) => {
    try {
      const out = await runAiLabVideo(req.body, "user", req.auth?.user.id);
      sendOk(res, out, out.status === "awaiting_approval" ? 202 : 200);
    } catch (err) {
      if (err instanceof Error && err.message.includes("spend cap")) {
        sendError(res, 402, "BUDGET_CAP_EXCEEDED", err.message);
        return;
      }
      next(err);
    }
  });

  router.post("/transcribe", validateBody(aiLabTranscribeSchema), async (req, res, next) => {
    try {
      const out = await runAiLabTranscribe(req.body, "user", req.auth?.user.id);
      sendOk(res, out);
    } catch (err) {
      next(err);
    }
  });

  router.post("/music", validateBody(aiLabMusicSchema), async (req, res, next) => {
    try {
      const out = await runAiLabMusic(req.body, "user", req.auth?.user.id);
      sendOk(res, out, out.status === "awaiting_approval" ? 202 : 200);
    } catch (err) {
      if (err instanceof Error && err.message.includes("spend cap")) {
        sendError(res, 402, "BUDGET_CAP_EXCEEDED", err.message);
        return;
      }
      next(err);
    }
  });

  router.get("/motion-cards", (_req, res) => {
    sendOk(res, { cards: listProceduralMotionCards() });
  });

  router.get("/motion-cards/thumbs/:filename", (req, res) => {
    const filename = String(req.params.filename);
    if (
      req.originalUrl.includes("..") ||
      req.originalUrl.toLowerCase().includes("%2e") ||
      !SAFE_FILENAME_RE.test(filename) ||
      !filename.toLowerCase().endsWith(".png")
    ) {
      sendError(res, 400, "INVALID_THUMB_PATH", "Invalid motion-card thumbnail path");
      return;
    }
    const baseDir = path.resolve(resolveDataDir(), "motion-cards", "thumbs");
    const targetPath = path.resolve(baseDir, filename);
    if (!targetPath.startsWith(baseDir + path.sep) || !fs.existsSync(targetPath)) {
      sendError(res, 404, "THUMB_NOT_FOUND", "Motion-card thumbnail not found");
      return;
    }
    res.setHeader("Content-Type", "image/png");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.sendFile(targetPath);
  });

  router.post(
    "/motion-cards/generate",
    validateBody(generateMotionCardSchema),
    async (req, res, next) => {
      try {
        const result = await synthesizeMotionCard(req.body, "user", req.auth?.user.id);
        sendOk(res, result, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get("/files/:folder/:filename", (req, res) => {
    const folder = String(req.params.folder);
    const filename = String(req.params.filename);
    if (
      (folder !== "images" && folder !== "videos" && folder !== "audio") ||
      !SAFE_FILENAME_RE.test(filename)
    ) {
      sendError(res, 400, "INVALID_FILE_PATH", "Invalid generated media path");
      return;
    }

    const baseDir = resolveAiLabDir(folder);
    const targetPath = path.resolve(baseDir, filename);
    if (!targetPath.startsWith(path.resolve(baseDir)) || !fs.existsSync(targetPath)) {
      sendError(res, 404, "FILE_NOT_FOUND", "Generated media file not found");
      return;
    }
    res.sendFile(targetPath);
  });

  return router;
}
