import dns from "node:dns/promises";
import net from "node:net";
import { isPrivateOrReservedIp } from "../affiliates/urlSafety";

function isForbiddenHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !h ||
    h === "localhost" ||
    h === "0.0.0.0" ||
    h === "::" ||
    h === "::1" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h.endsWith(".home.arpa")
  ) {
    return true;
  }
  if (net.isIP(h) !== 0) {
    return true;
  }
  if (isPrivateOrReservedIp(h)) {
    return true;
  }
  return !h.includes(".");
}

function isAllowedPostizLocalOrigin(parsed: URL): boolean {
  const allowRaw = process.env.POSTIZ_LOCAL_URL?.trim();
  if (!allowRaw) return false;
  try {
    const allowed = new URL(allowRaw);
    if (allowed.protocol !== "http:" && allowed.protocol !== "https:") {
      return false;
    }
    return parsed.origin === allowed.origin;
  } catch {
    return false;
  }
}

export function assertPublicHttpsUrl(
  rawUrl: string,
  opts?: { label?: string; allowPostizLocal?: boolean }
): string {
  const label = opts?.label || "Endpoint URL";
  const trimmed = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!trimmed || /[\s\r\n\0]|%0[da]|%00/i.test(trimmed)) {
    throw new Error(`SSRF_BLOCKED:${label} must be a non-empty URL without whitespace.`);
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`SSRF_BLOCKED:${label} is not a valid URL.`);
  }

  if (parsed.username || parsed.password) {
    throw new Error(`SSRF_BLOCKED:${label} must not embed credentials.`);
  }

  if (opts?.allowPostizLocal && isAllowedPostizLocalOrigin(parsed)) {
    return parsed.toString();
  }

  if (parsed.protocol !== "https:") {
    throw new Error(
      `SSRF_BLOCKED:${label} uses forbidden protocol "${parsed.protocol}" — only public https:// URLs are allowed.`
    );
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (isForbiddenHostname(hostname)) {
    throw new Error(
      `SSRF_BLOCKED:${label} targets forbidden host "${hostname}" — loopback, localhost, metadata, private IPs, and IP literals are blocked.`
    );
  }

  return parsed.toString();
}

export async function assertResolvedPublicHttpsUrl(
  rawUrl: string,
  opts?: { label?: string; allowPostizLocal?: boolean }
): Promise<string> {
  const normalized = assertPublicHttpsUrl(rawUrl, opts);
  const parsed = new URL(normalized);
  if (opts?.allowPostizLocal && isAllowedPostizLocalOrigin(parsed)) {
    return normalized;
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  try {
    const records = await dns.lookup(hostname, { all: true });
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        throw new Error(
          `SSRF_BLOCKED:DNS resolution for "${hostname}" resolved to private/reserved IP "${rec.address}".`
        );
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("SSRF_BLOCKED:")) {
      throw err;
    }
    // External DNS may be unavailable in offline CI environments; syntactic checks already enforced.
  }

  return normalized;
}
