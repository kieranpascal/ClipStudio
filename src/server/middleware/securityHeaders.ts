import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";

const STATIC_PUBLIC_HTML_PATTERNS = [
  /^\/ugc(?:\/|$)/i,
  /^\/api\/public\/unsubscribe(?:\/|$)/i,
];

const INTERACTIVE_PUBLIC_HTML_PATTERNS = [
  /^\/lp(?:\/|$)/i,
  /^\/lm(?:\/|$)/i,
  /^\/mediakit(?:\/|$)/i,
  /^\/pitch(?:\/|$)/i,
];

function isHttpsRequest(req: Request): boolean {
  const fwdProto = String(req.headers["x-forwarded-proto"] || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  return req.secure || fwdProto === "https";
}

function buildStaticPublicCsp(): string {
  return [
    "default-src 'none'",
    "script-src 'none'",
    "style-src 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self' data: https:",
    "form-action 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}

function buildNoncedPublicCsp(nonce: string): string {
  return [
    "default-src 'none'",
    `script-src 'nonce-${nonce}'`,
    "style-src 'unsafe-inline'",
    "img-src 'self' data: https:",
    "connect-src 'self'",
    "font-src 'self' data: https:",
    "form-action 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function getCspNonce(res: Response): string | undefined {
  const locals = res.locals as { cspNonce?: unknown } | undefined;
  return typeof locals?.cspNonce === "string" && locals.cspNonce ? locals.cspNonce : undefined;
}

export function securityHeadersMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), geolocation=(), payment=()");

  if (isHttpsRequest(req)) {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  const reqPath = req.path || "/";
  if (STATIC_PUBLIC_HTML_PATTERNS.some((rx) => rx.test(reqPath))) {
    res.setHeader("Content-Security-Policy", buildStaticPublicCsp());
  } else if (INTERACTIVE_PUBLIC_HTML_PATTERNS.some((rx) => rx.test(reqPath))) {
    const nonce = crypto.randomBytes(16).toString("base64");
    (res.locals as { cspNonce?: string }).cspNonce = nonce;
    res.setHeader("Content-Security-Policy", buildNoncedPublicCsp(nonce));
  }

  next();
}
