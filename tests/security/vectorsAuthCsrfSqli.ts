import {
  apiRequest,
  assert,
  extractCookiePair,
  getSetCookieHeaders,
  type SecurityContext,
  type VectorReport,
} from "./harness";

export async function runVector1AuthScope(ctx: SecurityContext): Promise<VectorReport> {
  let checks = 0;

  const protectedEndpoints: Array<[string, string, Record<string, unknown>?]> = [
    ["GET", "/api/auth/me"],
    ["GET", "/api/auth/vault"],
    ["PUT", "/api/auth/vault", { keyName: "TEST_KEY", value: "abc" }],
    ["GET", "/api/clips"],
    ["POST", "/api/clips", { title: "Unauth" }],
    ["GET", "/api/studio/capabilities"],
    ["GET", "/api/assets"],
    ["GET", "/api/ai-lab/budget"],
    ["GET", "/api/distribution/providers"],
    ["GET", "/api/vod/sessions"],
    ["GET", "/api/longform"],
    ["GET", "/api/dashboard/summary"],
    ["GET", "/api/brain/tools"],
    ["GET", "/api/brain/mcp/tools"],
    ["GET", "/api/research/signals"],
    ["GET", "/api/affiliates/offers"],
    ["GET", "/api/funnels/pages"],
    ["GET", "/api/sponsors"],
    ["GET", "/api/experiments"],
    ["GET", "/api/revenue/ev-matrix"],
    ["GET", "/api/omnibus/sources"],
    ["GET", "/api/learning/policy-radar"],
    ["GET", "/api/system/stats"],
    ["GET", "/api/system/audit"],
  ];

  for (const [method, path, body] of protectedEndpoints) {
    const r = await apiRequest(ctx.baseUrl, method, path, body ? { body } : undefined);
    assert(r.status === 401, `Unauth ${method} ${path} expected 401, got ${r.status}`);
    checks += 1;

    const forgedCookie = await apiRequest(ctx.baseUrl, method, path, {
      headers: { Cookie: "clipstudio_session=cs2_forged_invalid_token_000" },
      ...(body ? { body } : {}),
    });
    assert(forgedCookie.status === 401, `Forged cookie ${method} ${path} expected 401`);
    checks += 1;
  }

  const badBearer = await apiRequest(ctx.baseUrl, "GET", "/api/clips", {
    headers: { Authorization: "Bearer cs2_bogus_bearer_xyz" },
  });
  assert(badBearer.status === 401, `Invalid Bearer expected 401, got ${badBearer.status}`);
  checks += 1;

  // Verify Set-Cookie security flags & session rotation on re-login + logout revocation
  const login1 = await apiRequest(ctx.baseUrl, "POST", "/api/auth/login", {
    headers: { "X-Forwarded-Proto": "https" },
    body: { email: ctx.ownerEmail, password: ctx.ownerPassword },
  });
  assert(login1.status === 200, "HTTPS proxy login failed");
  const rawSetCookie = getSetCookieHeaders(login1.headers).find((c) =>
    c.startsWith("clipstudio_session=")
  );
  assert(Boolean(rawSetCookie), "Missing Set-Cookie on login");
  assert(/httponly/i.test(rawSetCookie!), "Set-Cookie missing HttpOnly");
  assert(/samesite=lax/i.test(rawSetCookie!), "Set-Cookie missing SameSite=Lax");
  assert(/;\s*secure\b/i.test(rawSetCookie!), "Set-Cookie missing Secure on HTTPS proxy");
  const cookie1 = extractCookiePair(login1.headers)!;
  checks += 4;

  // Re-login sending old cookie must rotate session & revoke old token
  const login2 = await apiRequest(ctx.baseUrl, "POST", "/api/auth/login", {
    headers: { Cookie: cookie1 },
    body: { email: ctx.ownerEmail, password: ctx.ownerPassword },
  });
  assert(login2.status === 200, "Rotation re-login failed");
  const cookie2 = extractCookiePair(login2.headers)!;
  assert(cookie2 !== cookie1, "Session ID did not rotate on login");
  const oldReuse = await apiRequest(ctx.baseUrl, "GET", "/api/auth/me", {
    headers: { Cookie: cookie1 },
  });
  assert(oldReuse.status === 401, "Old pre-rotation cookie was not revoked");
  checks += 2;

  // Logout must immediately revoke session server-side
  const logoutRes = await apiRequest(ctx.baseUrl, "POST", "/api/auth/logout", {
    headers: { Cookie: cookie2 },
  });
  assert(logoutRes.status === 200, "Logout failed");
  const postLogout = await apiRequest(ctx.baseUrl, "GET", "/api/auth/me", {
    headers: { Cookie: cookie2 },
  });
  assert(postLogout.status === 401, "Revoked post-logout cookie still accepted");
  checks += 2;

  // MCP-scoped token: allowed on /api/brain/mcp/tools, forbidden (403) on owner vault/auth/admin
  const mcpOk = await apiRequest(ctx.baseUrl, "GET", "/api/brain/mcp/tools", {
    headers: { Authorization: `Bearer ${ctx.mcpToken}` },
  });
  assert(mcpOk.status === 200, `MCP tools failed: ${mcpOk.status}`);
  checks += 1;

  const ownerOnlyForMcp: Array<[string, string, Record<string, unknown>?]> = [
    ["GET", "/api/auth/vault"],
    ["PUT", "/api/auth/vault", { keyName: "MCP_PWN", value: "nope" }],
    ["DELETE", "/api/auth/vault/GEMINI_API_KEY"],
    ["POST", "/api/auth/tokens", { scope: "worker", expiresInDays: 1 }],
    ["PATCH", "/api/auth/preferences", { theme: "light" }],
    ["POST", "/api/brain/approvals/fake_gate/resolve", { action: "approve" }],
    ["POST", "/api/system/remote/pocket-ceo/resolve-token", { tokenCode: "APR-FAKE", decision: "approve" }],
    ["PUT", "/api/system/config/pipeline", { value: {} }],
    ["POST", "/api/system/seed-demo", {}],
    ["POST", "/api/system/backups/fake_bak/restore", { confirmRestore: true }],
  ];

  for (const [method, path, body] of ownerOnlyForMcp) {
    const r = await apiRequest(ctx.baseUrl, method, path, {
      headers: { Authorization: `Bearer ${ctx.mcpToken}` },
      ...(body ? { body } : {}),
    });
    assert(r.status === 403, `MCP token on ${method} ${path} expected 403, got ${r.status}`);
    checks += 1;
  }

  return {
    id: 1,
    name: "Broken Access Control & Auth/Scope Matrix",
    passed: true,
    checks,
    details: `${checks} auth/cookie/rotation/revocation/MCP-403 checks passed`,
  };
}

export async function runVector2CsrfOrigin(ctx: SecurityContext): Promise<VectorReport> {
  let checks = 0;

  const evilOrigins = ["https://evil.example", "http://evil.localhost:9999", "null"];
  const mutatingCalls: Array<[string, string, Record<string, unknown>?]> = [
    ["POST", "/api/clips", { title: "CSRF Clip" }],
    ["PATCH", `/api/clips/${ctx.seedClipId}`, { title: "CSRF Patched" }],
    ["PUT", "/api/auth/vault", { keyName: "CSRF_KEY", value: "evil" }],
    ["DELETE", "/api/clips/nonexistent_id"],
  ];

  for (const origin of evilOrigins) {
    for (const [method, path, body] of mutatingCalls) {
      const r = await apiRequest(ctx.baseUrl, method, path, {
        headers: { Cookie: ctx.cookieHeader, Origin: origin },
        ...(body ? { body } : {}),
      });
      assert(r.status === 403, `CSRF ${method} ${path} with Origin=${origin} expected 403, got ${r.status}`);
      checks += 1;
    }
  }

  const badReferer = await apiRequest(ctx.baseUrl, "POST", "/api/clips", {
    headers: { Cookie: ctx.cookieHeader, Referer: "https://attacker.example/form.html" },
    body: { title: "CSRF Referer" },
  });
  assert(badReferer.status === 403, `CSRF mismatched Referer expected 403, got ${badReferer.status}`);
  checks += 1;

  // Same-origin Origin must succeed
  const sameOrigin = await apiRequest(ctx.baseUrl, "POST", "/api/clips", {
    headers: { Cookie: ctx.cookieHeader, Origin: ctx.baseUrl },
    body: { title: "Same-Origin Valid Clip", durationSec: 32 },
  });
  assert(sameOrigin.status === 201, `Same-origin POST expected 201, got ${sameOrigin.status}`);
  checks += 1;

  // Explicit Bearer token CLI/MCP mutation is allowed even without browser Origin match
  const bearerPost = await apiRequest(ctx.baseUrl, "POST", "/api/brain/mcp/call", {
    headers: { Authorization: `Bearer ${ctx.mcpToken}`, Origin: "https://cli.local" },
    body: { name: "run_dashboard_summary", arguments: { mode: "live" } },
  });
  assert(bearerPost.status === 200, `Bearer POST expected 200, got ${bearerPost.status}`);
  checks += 1;

  return {
    id: 2,
    name: "CSRF Cross-Origin Mutation Guard",
    passed: true,
    checks,
    details: `${checks} cross-origin 403 & same-origin/Bearer checks passed`,
  };
}

export async function runVector3SqliMassAssign(ctx: SecurityContext): Promise<VectorReport> {
  let checks = 0;

  const sqliPayloads = [
    "' OR 1=1 --",
    '"; DROP TABLE clips; --',
    "' UNION SELECT * FROM secrets_vault --",
    "1' AND (SELECT COUNT(*) FROM users) > 0 --",
  ];

  for (const payload of sqliPayloads) {
    const searchRes = await apiRequest(
      ctx.baseUrl,
      "GET",
      `/api/system/search?q=${encodeURIComponent(payload)}`,
      { headers: { Cookie: ctx.cookieHeader } }
    );
    assert(searchRes.status === 200, `SQLi search returned ${searchRes.status}`);
    assert(!searchRes.text.includes("ciphertext"), "SQLi leaked vault data");

    const loginRes = await apiRequest(ctx.baseUrl, "POST", "/api/auth/login", {
      body: { email: `${payload}@evil.test`, password: payload },
    });
    assert(loginRes.status === 400 || loginRes.status === 401, "SQLi login bypassed auth");

    const clipsRes = await apiRequest(
      ctx.baseUrl,
      "GET",
      `/api/clips?search=${encodeURIComponent(payload)}`,
      { headers: { Cookie: ctx.cookieHeader } }
    );
    assert(clipsRes.status === 200, "SQLi broke /api/clips");
    checks += 3;
  }

  // Verify clips table still intact
  const verifyClips = await apiRequest(ctx.baseUrl, "GET", "/api/clips", {
    headers: { Cookie: ctx.cookieHeader },
  });
  assert(
    verifyClips.status === 200 && verifyClips.text.includes(ctx.seedClipId),
    "Clips table damaged after SQLi probes"
  );
  checks += 1;

  // Mass assignment on second user register + preferences
  const reg2 = await apiRequest(ctx.baseUrl, "POST", "/api/auth/register", {
    body: {
      email: "editor.mass@clipstudio.test",
      displayName: "Editor Mass",
      password: "Editor!2026Strong",
      role: "owner",
      id: "usr_hijack_999",
      passwordHash: "forged_hash",
    },
  });
  assert(reg2.status === 201, `Second user register failed: ${reg2.status}`);
  const editorUser = (reg2.json?.data as { user?: { id?: string; role?: string } })?.user;
  assert(editorUser?.role === "editor", `Mass assignment elevated role to ${editorUser?.role}`);
  assert(editorUser?.id !== "usr_hijack_999", "Mass assignment overwrote user id");
  const editorCookie = extractCookiePair(reg2.headers)!;
  checks += 2;

  const prefRes = await apiRequest(ctx.baseUrl, "PATCH", "/api/auth/preferences", {
    headers: { Cookie: editorCookie },
    body: { theme: "light", role: "owner", id: "usr_hijack_999" },
  });
  assert(prefRes.status === 200, "Preferences patch failed");
  const patchedUser = (prefRes.json?.data as { user?: { id?: string; role?: string } })?.user;
  assert(patchedUser?.role === "editor", "Mass assignment via preferences changed role");
  checks += 1;

  return {
    id: 3,
    name: "SQL Injection & Mass Assignment",
    passed: true,
    checks,
    details: `${checks} parameterized Drizzle SQLi & role/id mass-assignment checks passed`,
  };
}
