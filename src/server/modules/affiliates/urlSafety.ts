export function isSafeHttpUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed || /[\r\n\0]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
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
