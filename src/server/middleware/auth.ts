import type { NextFunction, Request, Response } from "express";
import type { AuthUserProfile, SessionScope } from "../../shared/types";
import { validateSessionToken } from "../modules/auth/service";
import { sendError } from "./validate";

export const SESSION_COOKIE_NAME = "clipstudio_session";

declare global {
  namespace Express {
    interface Request {
      auth?: {
        user: AuthUserProfile;
        sessionId: string;
        scope: SessionScope;
        token: string;
      };
    }
  }
}

export function extractRequestToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    const name = part.slice(0, eqIdx).trim();
    if (name === SESSION_COOKIE_NAME) {
      const val = decodeURIComponent(part.slice(eqIdx + 1).trim());
      if (val) return val;
    }
  }
  return null;
}

const PUBLIC_API_EXACT_PATHS = new Set([
  "/health",
  "/auth/status",
  "/auth/register",
  "/auth/login",
  "/auth/logout",
]);

function isPublicApiPath(reqPath: string): boolean {
  if (PUBLIC_API_EXACT_PATHS.has(reqPath)) return true;
  if (reqPath.startsWith("/public/")) return true;
  if (reqPath.startsWith("/webhooks/")) return true;
  return false;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractRequestToken(req);
  if (!token) {
    sendError(res, 401, "UNAUTHORIZED", "Authentication required");
    return;
  }

  const verified = validateSessionToken(token);
  if (!verified) {
    sendError(res, 401, "UNAUTHORIZED", "Session expired or invalid");
    return;
  }

  req.auth = { ...verified, token };
  next();
}

export function requireApiAuth(req: Request, res: Response, next: NextFunction): void {
  if (isPublicApiPath(req.path)) {
    next();
    return;
  }
  requireAuth(req, res, next);
}

export function requireBrowserScope(req: Request, res: Response, next: NextFunction): void {
  if (!req.auth) {
    sendError(res, 401, "UNAUTHORIZED", "Authentication required");
    return;
  }
  if (req.auth.scope !== "browser") {
    sendError(
      res,
      403,
      "FORBIDDEN_SCOPE",
      "This owner administration endpoint requires a browser session and cannot be accessed with an MCP or worker Bearer token."
    );
    return;
  }
  next();
}
