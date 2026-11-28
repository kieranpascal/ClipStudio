import { Router, type Request, type Response } from "express";
import {
  createScopedTokenSchema,
  loginSchema,
  registerSchema,
  secretKeyParamSchema,
  updatePreferencesSchema,
  upsertSecretSchema,
} from "../../../shared/schemas";
import {
  extractRequestToken,
  requireAuth,
  requireBrowserScope,
  SESSION_COOKIE_NAME,
} from "../../middleware/auth";
import { authRateLimiter } from "../../middleware/rateLimit";
import { sendError, sendOk, validateBody, validateParams } from "../../middleware/validate";
import {
  createSessionForUser,
  deleteVaultSecret,
  hasAnyUsers,
  listVaultSecrets,
  loginUser,
  registerUser,
  revokeSessionToken,
  updateUserPreferences,
  upsertVaultSecret,
} from "./service";

function isRequestHttps(req: Request): boolean {
  const fwdProto = String(req.headers["x-forwarded-proto"] || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  return req.secure || fwdProto === "https" || process.env.COOKIE_SECURE === "true";
}

function setSessionCookie(req: Request, res: Response, token: string, expiresAt: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isRequestHttps(req),
    expires: new Date(expiresAt),
    path: "/",
  });
}

export function createAuthRouter(): Router {
  const router = Router();

  router.get("/status", (req, res) => {
    const token = extractRequestToken(req);
    res.setHeader("Cache-Control", "no-store");
    sendOk(res, {
      initialized: hasAnyUsers(),
      hasCookieOrToken: Boolean(token),
    });
  });

  router.post(
    "/register",
    authRateLimiter,
    validateBody(registerSchema),
    (req, res) => {
      try {
        const prior = extractRequestToken(req);
        const result = registerUser(req.body);
        if (prior) revokeSessionToken(prior);
        setSessionCookie(req, res, result.token, result.expiresAt);
        sendOk(res, { user: result.user, expiresAt: result.expiresAt }, 201);
      } catch (err) {
        if (err instanceof Error && err.message === "EMAIL_EXISTS") {
          sendError(res, 409, "EMAIL_EXISTS", "An account with that email already exists");
          return;
        }
        sendError(res, 500, "REGISTER_FAILED", "Failed to register account");
      }
    }
  );

  router.post(
    "/login",
    authRateLimiter,
    validateBody(loginSchema),
    (req, res) => {
      const prior = extractRequestToken(req);
      const result = loginUser(req.body);
      if (!result) {
        sendError(res, 401, "INVALID_CREDENTIALS", "Invalid email or password");
        return;
      }
      if (prior) revokeSessionToken(prior);
      setSessionCookie(req, res, result.token, result.expiresAt);
      sendOk(res, { user: result.user, expiresAt: result.expiresAt });
    }
  );

  router.post("/logout", (req, res) => {
    const token = extractRequestToken(req);
    if (token) revokeSessionToken(token);
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: "lax",
      secure: isRequestHttps(req),
      path: "/",
    });
    sendOk(res, { signedOut: true });
  });

  router.get("/me", requireAuth, (req, res) => {
    sendOk(res, {
      user: req.auth!.user,
      scope: req.auth!.scope,
    });
  });

  router.patch(
    "/preferences",
    requireAuth,
    requireBrowserScope,
    validateBody(updatePreferencesSchema),
    (req, res) => {
      const updated = updateUserPreferences(req.auth!.user.id, req.body);
      sendOk(res, { user: updated });
    }
  );

  router.post(
    "/tokens",
    requireAuth,
    requireBrowserScope,
    validateBody(createScopedTokenSchema),
    (req, res) => {
      const ttlMs = req.body.expiresInDays * 24 * 60 * 60 * 1000;
      const created = createSessionForUser(
        req.auth!.user.id,
        req.body.scope,
        ttlMs
      );
      sendOk(
        res,
        {
          token: created.token,
          scope: req.body.scope,
          expiresAt: created.expiresAt,
        },
        201
      );
    }
  );

  router.get("/vault", requireAuth, requireBrowserScope, (_req, res) => {
    sendOk(res, { secrets: listVaultSecrets() });
  });

  router.put(
    "/vault",
    requireAuth,
    requireBrowserScope,
    validateBody(upsertSecretSchema),
    (req, res) => {
      const saved = upsertVaultSecret(
        req.body.keyName,
        req.body.value,
        req.auth!.user.id
      );
      sendOk(res, { secret: saved });
    }
  );

  router.delete(
    "/vault/:keyName",
    requireAuth,
    requireBrowserScope,
    validateParams(secretKeyParamSchema),
    (req, res) => {
      const keyName = String(req.params.keyName);
      const deleted = deleteVaultSecret(keyName, req.auth!.user.id);
      if (!deleted) {
        sendError(res, 404, "SECRET_NOT_FOUND", `Secret ${keyName} not found`);
        return;
      }
      sendOk(res, { deleted: true, keyName });
    }
  );

  return router;
}
