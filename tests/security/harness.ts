import { startIsolatedTestServer, type IsolatedTestServer } from "../e2e/helpers/testServer";

export interface HttpResult {
  status: number;
  headers: Headers;
  text: string;
  json: Record<string, unknown> | null;
}

export interface VectorReport {
  id: number;
  name: string;
  passed: boolean;
  checks: number;
  details: string;
}

export interface SecurityContext {
  srv: IsolatedTestServer;
  baseUrl: string;
  cookieHeader: string;
  mcpToken: string;
  ownerEmail: string;
  ownerPassword: string;
  seedClipId: string;
  seedOfferId: string;
  seedLinkSlug: string;
  seedLpSlug: string;
}

export function assert(cond: unknown, msg: string): void {
  if (!cond) {
    throw new Error(`Security assertion failed: ${msg}`);
  }
}

export function extractCookiePair(headers: Headers, cookieName = "clipstudio_session"): string | null {
  const rawList =
    typeof (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie === "function"
      ? (headers as unknown as { getSetCookie: () => string[] }).getSetCookie()
      : headers.get("set-cookie")
        ? [headers.get("set-cookie")!]
        : [];
  for (const item of rawList) {
    const first = item.split(";")[0]?.trim() || "";
    if (first.startsWith(`${cookieName}=`)) {
      return first;
    }
  }
  return null;
}

export function getSetCookieHeaders(headers: Headers): string[] {
  if (typeof (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie === "function") {
    return (headers as unknown as { getSetCookie: () => string[] }).getSetCookie();
  }
  const single = headers.get("set-cookie");
  return single ? [single] : [];
}

export async function apiRequest(
  baseUrl: string,
  method: string,
  reqPath: string,
  opts?: {
    headers?: Record<string, string>;
    body?: unknown;
    rawBody?: string;
    redirect?: RequestRedirect;
  }
): Promise<HttpResult> {
  const hdrs: Record<string, string> = { ...(opts?.headers || {}) };
  let payload: string | undefined;
  if (opts?.rawBody !== undefined) {
    payload = opts.rawBody;
    if (!hdrs["Content-Type"]) hdrs["Content-Type"] = "application/json";
  } else if (opts?.body !== undefined) {
    payload = JSON.stringify(opts.body);
    if (!hdrs["Content-Type"]) hdrs["Content-Type"] = "application/json";
  }

  const res = await fetch(`${baseUrl}${reqPath}`, {
    method,
    headers: hdrs,
    body: payload,
    redirect: opts?.redirect || "manual",
  });
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = null;
  }
  return { status: res.status, headers: res.headers, text, json };
}

export async function bootSecurityContext(): Promise<SecurityContext> {
  const srv = await startIsolatedTestServer("sec-pentest");
  const baseUrl = srv.baseUrl;
  const ownerEmail = "owner.sec@clipstudio.test";
  const ownerPassword = "SecAudit!2026Strong";

  const reg = await apiRequest(baseUrl, "POST", "/api/auth/register", {
    body: { email: ownerEmail, displayName: "Sec Owner", password: ownerPassword },
  });
  assert(reg.status === 201, `Owner register expected 201, got ${reg.status}`);
  const cookieHeader = extractCookiePair(reg.headers);
  assert(Boolean(cookieHeader), "Owner register did not return session cookie");

  const seedRes = await apiRequest(baseUrl, "POST", "/api/system/seed-demo", {
    headers: { Cookie: cookieHeader! },
    body: {},
  });
  assert(seedRes.status === 201 || seedRes.status === 200, `Seed demo failed: ${seedRes.status}`);

  const tokRes = await apiRequest(baseUrl, "POST", "/api/auth/tokens", {
    headers: { Cookie: cookieHeader! },
    body: { scope: "mcp", expiresInDays: 7 },
  });
  assert(tokRes.status === 201, `MCP token creation failed: ${tokRes.status}`);
  const mcpToken = String((tokRes.json?.data as { token?: string } | undefined)?.token || "");
  assert(mcpToken.startsWith("cs2_"), "MCP token missing cs2_ prefix");

  return {
    srv,
    baseUrl,
    cookieHeader: cookieHeader!,
    mcpToken,
    ownerEmail,
    ownerPassword,
    seedClipId: "demo_clip_01",
    seedOfferId: "demo_offer_rec_01",
    seedLinkSlug: "studio-kit",
    seedLpSlug: "ai-clip-playbook",
  };
}
