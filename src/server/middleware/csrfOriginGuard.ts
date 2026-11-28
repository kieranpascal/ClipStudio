import type { NextFunction, Request, Response } from "express";
import { SESSION_COOKIE_NAME } from "./auth";
import { sendError } from "./validate";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const CSRF_EXEMPT_EXACT_PATHS = new Set([
  "/health",
  "/auth/status",
  "/auth/register",
  "/auth/login",
]);

function isCsrfExemptPath(reqPath: string): boolean {
  if (CSRF_EXEMPT_EXACT_PATHS.has(reqPath)) return true;
  if (reqPath.startsWith("/public/")) return true;
  if (reqPath.startsWith("/webhooks/")) return true;
  return false;
}

function hasSessionCookie(req: Request): boolean {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return false;
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    if (part.slice(0, eqIdx).trim() === SESSION_COOKIE_NAME) {
      return Boolean(part.slice(eqIdx + 1).trim());
    }
  }
  return false;
}

function resolveExpectedHost(req: Request): string {
  const fwdHost = String(req.headers["x-forwarded-host"] || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (fwdHost) return fwdHost;
  return String(req.get("host") || "").trim().toLowerCase();
}

function matchesExpectedHost(rawUrl: string, expectedHost: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.toLowerCase() === "null" || !expectedHost) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    return parsed.host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

export function csrfOriginGuard(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  if (isCsrfExemptPath(req.path)) {
    next();
    return;
  }

  // Explicit Bearer-token CLI/MCP/worker requests are immune to ambient browser cookie CSRF
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    next();
    return;
  }

  if (!hasSessionCookie(req)) {
    next();
    return;
  }

  const originHeader = typeof req.headers.origin === "string" ? req.headers.origin : "";
  const refererHeader = typeof req.headers.referer === "string" ? req.headers.referer : "";

  // Non-browser same-origin API callers (e.g. Playwright page.request, curl) omit Origin/Referer
  if (!originHeader && !refererHeader) {
    next();
    return;
  }

  const expectedHost = resolveExpectedHost(req);
  if (originHeader) {
    if (!matchesExpectedHost(originHeader, expectedHost)) {
      sendError(res, 403, "CSRF_ORIGIN_MISMATCH", "Cross-origin state-changing request rejected.");
      return;
    }
    next();
    return;
  }

  if (!matchesExpectedHost(refererHeader, expectedHost)) {
    sendError(res, 403, "CSRF_ORIGIN_MISMATCH", "Cross-origin state-changing request rejected.");
    return;
  }

  next();
}
