import fs from "node:fs";
import path from "node:path";

const TRAVERSAL_RE = /\.\.|\\|\0|%2e|%2f|%5c|%00/i;

export function hasTraversalPayload(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== "string") return false;
  return TRAVERSAL_RE.test(raw);
}

export function isPathSegmentSafe(segment: string | null | undefined): boolean {
  if (!segment || typeof segment !== "string") return false;
  const trimmed = segment.trim();
  if (!trimmed || trimmed === "." || trimmed === "..") return false;
  if (trimmed.includes("/") || trimmed.includes("\\")) return false;
  return !hasTraversalPayload(trimmed);
}

export function resolveInsideBoundary(
  baseDir: string,
  targetPath: string
): string | null {
  if (!baseDir || !targetPath || targetPath.includes("\0")) return null;
  const canonicalBase = path.resolve(baseDir);
  const resolved = path.resolve(targetPath);

  const normalizedBase =
    process.platform === "win32" ? canonicalBase.toLowerCase() : canonicalBase;
  const normalizedTarget =
    process.platform === "win32" ? resolved.toLowerCase() : resolved;

  if (!normalizedTarget.startsWith(normalizedBase + path.sep)) {
    return null;
  }

  try {
    if (fs.existsSync(resolved) && fs.existsSync(canonicalBase)) {
      const realBase = fs.realpathSync(canonicalBase);
      const realTarget = fs.realpathSync(resolved);
      const cmpBase = process.platform === "win32" ? realBase.toLowerCase() : realBase;
      const cmpTarget = process.platform === "win32" ? realTarget.toLowerCase() : realTarget;
      if (!cmpTarget.startsWith(cmpBase + path.sep)) {
        return null;
      }
    }
  } catch {
    return null;
  }

  return resolved;
}
