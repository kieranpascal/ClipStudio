import net from "node:net";

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().replace(/^\[|\]$/g, "").toLowerCase();
  if (!ip) return true;
  const kind = net.isIP(ip);
  if (kind === 4) {
    return isPrivateOrReservedIpv4(ip);
  }
  if (kind === 6) {
    if (ip === "::" || ip === "::1") return true;
    if (ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80")) return true;
    if (ip.startsWith("::ffff:")) {
      const mapped = ip.slice(7);
      if (net.isIP(mapped) === 4) return isPrivateOrReservedIpv4(mapped);
    }
    return false;
  }
  return false;
}

export function isStrictPublicDestinationUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed || /[\s\r\n\0]|%0[da]|%00/i.test(trimmed)) return false;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
  if (parsed.username || parsed.password) return false;

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".home.arpa")
  ) {
    return false;
  }
  if (net.isIP(hostname) !== 0) {
    return false;
  }
  if (!hostname.includes(".")) return false;
  return true;
}

export function assertStrictPublicDestinationUrl(
  raw: string,
  label = "Destination URL"
): string {
  const trimmed = raw.trim();
  if (!isStrictPublicDestinationUrl(trimmed)) {
    throw new Error(
      `UNSAFE_URL:${label} must be a public http:// or https:// domain without credentials, localhost, or private/IP literals`
    );
  }
  return trimmed;
}

export function isSafeHttpUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed || /[\s\r\n\0]|%0[da]|%00/i.test(trimmed)) return false;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return false;
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function assertSafeHttpUrl(raw: string, label = "Target URL"): string {
  const trimmed = raw.trim();
  if (!isSafeHttpUrl(trimmed)) {
    throw new Error(`UNSAFE_URL:${label} must be a valid http:// or https:// URL`);
  }
  return trimmed;
}

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function escapeHtml(raw: unknown): string {
  const str = String(raw ?? "");
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function appendSubIdParams(
  targetUrl: string,
  params: { subid: string; clickId: string; extra?: Record<string, string | undefined> }
): string {
  const safe = assertSafeHttpUrl(targetUrl);
  const parsed = new URL(safe);
  parsed.searchParams.set("subid", params.subid);
  parsed.searchParams.set("click_id", params.clickId);
  if (params.extra) {
    for (const [key, val] of Object.entries(params.extra)) {
      if (val && val.trim()) {
        parsed.searchParams.set(key, val.trim());
      }
    }
  }
  return parsed.toString();
}
