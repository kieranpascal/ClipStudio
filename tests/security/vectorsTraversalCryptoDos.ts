import { spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { encryptSecret, decryptSecret } from "../../src/server/modules/auth/crypto";
import { apiRequest, assert, type SecurityContext, type VectorReport } from "./harness";

function collectSourceFiles(dir: string): string[] {
  const out: string[] = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectSourceFiles(full));
    else if (/\.(ts|tsx|mjs|js)$/.test(entry.name)) out.push(full);
  }
  return out;
}

export async function runVector7CmdTraversalCsv(ctx: SecurityContext): Promise<VectorReport> {
  let checks = 0;
  const rootDir = process.cwd();
  const scanFiles = [
    ...collectSourceFiles(path.join(rootDir, "src", "server")),
    ...collectSourceFiles(path.join(rootDir, "scripts")),
  ];

  // Static command injection audit: zero exec(, execSync(, or shell: true
  for (const file of scanFiles) {
    const content = fs.readFileSync(file, "utf8");
    assert(!/(?<![.\w])exec\s*\(/.test(content), `Forbidden exec( found in ${file}`);
    assert(!/\bexecSync\s*\(/.test(content), `Forbidden execSync( found in ${file}`);
    assert(!/shell\s*:\s*true/.test(content), `Forbidden shell: true found in ${file}`);
  }
  checks += scanFiles.length;

  // Traversal payloads across backups, media stream, frame strip, ai-lab files, and whisper transcribe
  const traversalPayloads = [
    "../../.env",
    "..\\data\\clipstudio.db",
    "%2e%2e%2f.env",
    "a%00.png",
  ];
  for (const p of traversalPayloads) {
    const bakDl = await apiRequest(ctx.baseUrl, "GET", `/api/system/backups/${p}/download`, {
      headers: { Cookie: ctx.cookieHeader },
    });
    assert([400, 404].includes(bakDl.status), `Backup download traversal ${p} returned ${bakDl.status}`);

    const streamRes = await apiRequest(ctx.baseUrl, "GET", `/api/studio/media/${p}/stream`, {
      headers: { Cookie: ctx.cookieHeader },
    });
    assert([400, 404].includes(streamRes.status), `Media stream traversal ${p} returned ${streamRes.status}`);

    const frameRes = await apiRequest(
      ctx.baseUrl,
      "GET",
      `/api/studio/frames/${ctx.seedClipId}/${p}`,
      { headers: { Cookie: ctx.cookieHeader } }
    );
    assert([400, 404].includes(frameRes.status), `Frame traversal ${p} returned ${frameRes.status}`);

    const aiLabRes = await apiRequest(ctx.baseUrl, "GET", `/api/ai-lab/files/images/${p}`, {
      headers: { Cookie: ctx.cookieHeader },
    });
    assert([400, 404].includes(aiLabRes.status), `AI lab traversal ${p} returned ${aiLabRes.status}`);

    const whisperRes = await apiRequest(
      ctx.baseUrl,
      "POST",
      `/api/studio/clips/${ctx.seedClipId}/transcribe`,
      {
        headers: { Cookie: ctx.cookieHeader },
        body: { mediaPath: p },
      }
    );
    assert(whisperRes.status === 400, `Whisper mediaPath traversal ${p} expected 400, got ${whisperRes.status}`);
    checks += 5;
  }

  // CSV formula injection neutralization
  const formulaTitles = ["=CMD|'/C calc'!A0", "+1+1", "-2+3", "@SUM(1+1)*cmd"];
  for (const title of formulaTitles) {
    const cRes = await apiRequest(ctx.baseUrl, "POST", "/api/clips", {
      headers: { Cookie: ctx.cookieHeader },
      body: { title, durationSec: 30 },
    });
    assert(cRes.status === 201, "Create formula clip failed");
  }
  const csvRes = await apiRequest(ctx.baseUrl, "GET", "/api/system/export/clips?format=csv", {
    headers: { Cookie: ctx.cookieHeader },
  });
  assert(csvRes.status === 200, "CSV export failed");
  assert(csvRes.text.includes("'=CMD"), "CSV did not neutralize =CMD");
  assert(csvRes.text.includes("'+1+1"), "CSV did not neutralize +1+1");
  assert(csvRes.text.includes("'-2+3"), "CSV did not neutralize -2+3");
  assert(csvRes.text.includes("'@SUM"), "CSV did not neutralize @SUM");
  checks += 4;

  return {
    id: 7,
    name: "Command Injection, Path Traversal & CSV Injection",
    passed: true,
    checks,
    details: `${checks} static/traversal/CSV checks passed across ${scanFiles.length} server/script files`,
  };
}

export async function runVector8CryptoWebhook(ctx: SecurityContext): Promise<VectorReport> {
  let checks = 0;
  const s2sSecret = "s2s_hmac_secret_phase9c_9988";
  const dmSecret = "dm_hmac_secret_phase9c_7766";

  // Store secrets in vault
  for (const [keyName, value] of [
    ["POSTBACK_SECRET_PARTNERSTACK", s2sSecret],
    ["DM_WEBHOOK_SECRET", dmSecret],
  ]) {
    const vRes = await apiRequest(ctx.baseUrl, "PUT", "/api/auth/vault", {
      headers: { Cookie: ctx.cookieHeader },
      body: { keyName, value },
    });
    assert(vRes.status === 200, `Vault store ${keyName} failed`);
    checks += 1;
  }

  // Verify timingSafeEqual usage in attributionService & dmTriggerService
  const attrSrc = fs.readFileSync(
    path.join(process.cwd(), "src", "server", "modules", "affiliates", "attributionService.ts"),
    "utf8"
  );
  const dmSrc = fs.readFileSync(
    path.join(process.cwd(), "src", "server", "modules", "revenue", "dmTriggerService.ts"),
    "utf8"
  );
  assert(attrSrc.includes("crypto.timingSafeEqual"), "attributionService missing timingSafeEqual");
  assert(dmSrc.includes("crypto.timingSafeEqual"), "dmTriggerService missing timingSafeEqual");
  checks += 2;

  // Test AES-256-GCM unique random 96-bit IVs & distinct ciphertexts
  process.env.VAULT_MASTER_KEY = process.env.VAULT_MASTER_KEY || "test_master_key_for_iv_check_0001";
  const enc1 = encryptSecret("identical_api_secret_value");
  const enc2 = encryptSecret("identical_api_secret_value");
  assert(enc1.ivB64 !== enc2.ivB64, "AES-GCM reused IV");
  assert(enc1.ciphertextB64 !== enc2.ciphertextB64, "AES-GCM produced identical ciphertexts");
  assert(Buffer.from(enc1.ivB64, "base64").length === 12, "AES-GCM IV is not 96-bit (12 bytes)");
  assert(decryptSecret(enc1) === "identical_api_secret_value", "AES-GCM decrypt failed");
  checks += 4;

  // Test S2S & DM webhooks: missing sig 401, forged sig 403, tampered body 403, valid sig 200/201
  const s2sPayload = JSON.stringify({ eventType: "conversion_initial", amountUsd: 49, offerId: ctx.seedOfferId });
  const s2sSig = crypto.createHmac("sha256", s2sSecret).update(s2sPayload).digest("hex");

  const s2sMissing = await apiRequest(ctx.baseUrl, "POST", "/api/webhooks/postback/partnerstack", {
    rawBody: s2sPayload,
  });
  assert(s2sMissing.status === 401, `S2S missing sig expected 401, got ${s2sMissing.status}`);

  const s2sForged = await apiRequest(ctx.baseUrl, "POST", "/api/webhooks/postback/partnerstack", {
    rawBody: s2sPayload,
    headers: { "X-ClipStudio-Signature": `sha256=${"0".repeat(64)}` },
  });
  assert(s2sForged.status === 403, `S2S forged sig expected 403, got ${s2sForged.status}`);

  const s2sTampered = await apiRequest(ctx.baseUrl, "POST", "/api/webhooks/postback/partnerstack", {
    rawBody: s2sPayload.replace("49", "9999"),
    headers: { "X-ClipStudio-Signature": `sha256=${s2sSig}` },
  });
  assert(s2sTampered.status === 403, `S2S tampered body expected 403, got ${s2sTampered.status}`);

  const s2sValid = await apiRequest(ctx.baseUrl, "POST", "/api/webhooks/postback/partnerstack", {
    rawBody: s2sPayload,
    headers: { "X-ClipStudio-Signature": `sha256=${s2sSig}` },
  });
  assert(s2sValid.status === 201, `S2S valid HMAC expected 201, got ${s2sValid.status}`);
  checks += 4;

  const dmPayload = JSON.stringify({ commentText: "Send me the KIT please", platform: "Instagram Reels" });
  const dmSig = crypto.createHmac("sha256", dmSecret).update(dmPayload).digest("hex");

  const dmMissing = await apiRequest(ctx.baseUrl, "POST", "/api/webhooks/dm-comment", {
    rawBody: dmPayload,
  });
  assert(dmMissing.status === 401, `DM missing sig expected 401, got ${dmMissing.status}`);

  const dmForged = await apiRequest(ctx.baseUrl, "POST", "/api/webhooks/dm-comment", {
    rawBody: dmPayload,
    headers: { "X-ClipStudio-Signature": `sha256=${"f".repeat(64)}` },
  });
  assert(dmForged.status === 403, `DM forged sig expected 403, got ${dmForged.status}`);

  const dmTampered = await apiRequest(ctx.baseUrl, "POST", "/api/webhooks/dm-comment", {
    rawBody: dmPayload.replace("KIT", "FREE"),
    headers: { "X-ClipStudio-Signature": `sha256=${dmSig}` },
  });
  assert(dmTampered.status === 403, `DM tampered body expected 403, got ${dmTampered.status}`);

  const dmValid = await apiRequest(ctx.baseUrl, "POST", "/api/webhooks/dm-comment", {
    rawBody: dmPayload,
    headers: { "X-ClipStudio-Signature": `sha256=${dmSig}` },
  });
  assert(dmValid.status === 200 || dmValid.status === 201, `DM valid HMAC expected 200/201, got ${dmValid.status}`);
  checks += 4;

  return {
    id: 8,
    name: "Cryptographic & Webhook Integrity",
    passed: true,
    checks,
    details: `${checks} AES-GCM IV, timingSafeEqual & S2S/DM HMAC checks passed`,
  };
}

export async function runVector9RateLimitDos(ctx: SecurityContext): Promise<VectorReport> {
  let checks = 0;

  // 1. Oversized JSON payload (>2MB) returns clean 413 without stack trace
  const hugeBody = JSON.stringify({ title: "A".repeat(2_300_000) });
  const res413 = await apiRequest(ctx.baseUrl, "POST", "/api/clips", {
    headers: { Cookie: ctx.cookieHeader },
    rawBody: hugeBody,
  });
  assert(res413.status === 413, `Oversized body expected 413, got ${res413.status}`);
  assert(res413.json?.ok === false && !res413.text.includes("node_modules"), "Dirty 413 error body");
  checks += 2;

  // 2. Burst /api/auth/login -> 429
  let login429 = false;
  for (let i = 0; i < 65; i++) {
    const r = await apiRequest(ctx.baseUrl, "POST", "/api/auth/login", {
      body: { email: ctx.ownerEmail, password: "WrongPasswordBurst!" },
    });
    if (r.status === 429) {
      login429 = true;
      break;
    }
  }
  assert(login429, "Burst /api/auth/login did not trigger HTTP 429");
  checks += 1;

  // 3. Burst /api/public/optin -> 429
  let optin429 = false;
  for (let i = 0; i < 35; i++) {
    const r = await apiRequest(ctx.baseUrl, "POST", `/api/public/optin/${ctx.seedLpSlug}`, {
      body: { email: `burst${i}@example.com` },
    });
    if (r.status === 429) {
      optin429 = true;
      break;
    }
  }
  assert(optin429, "Burst /api/public/optin did not trigger HTTP 429");
  checks += 1;

  return {
    id: 9,
    name: "Rate Limiting & Oversized Payload DoS Guard",
    passed: true,
    checks,
    details: `${checks} HTTP 413 & HTTP 429 burst checks passed`,
  };
}

async function callMcpServerStdio(
  baseUrl: string,
  mcpToken: string,
  toolName: string,
  args: Record<string, unknown>
): Promise<{ status?: string; gatePolicy?: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(process.cwd(), "scripts", "mcp-server.mjs")], {
      windowsHide: true,
      env: { ...process.env, CLIPSTUDIO_API_BASE: baseUrl, CLIPSTUDIO_MCP_TOKEN: mcpToken },
      stdio: ["pipe", "pipe", "pipe"],
    });
    let out = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`MCP stdio timeout calling ${toolName}`));
    }, 10_000);

    child.stdout.on("data", (buf: Buffer) => {
      out += buf.toString("utf8");
      for (const line of out.split(/\r?\n/)) {
        if (!line.trim()) continue;
        try {
          const msg = JSON.parse(line) as {
            id?: number;
            result?: { content?: Array<{ text?: string }> };
            error?: { message?: string };
          };
          if (msg.id === 2) {
            clearTimeout(timer);
            child.kill();
            if (msg.error) return reject(new Error(msg.error.message || "MCP RPC error"));
            const parsed = JSON.parse(msg.result?.content?.[0]?.text || "{}") as {
              status?: string;
              gatePolicy?: string;
            };
            resolve(parsed);
            return;
          }
        } catch {
          // Wait for complete line
        }
      }
    });

    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }) + "\n");
    child.stdin.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: toolName, arguments: args },
      }) + "\n"
    );
  });
}

export async function runVector10HeadersLeaksAskGates(ctx: SecurityContext): Promise<VectorReport> {
  let checks = 0;

  // 1. Security headers + CSP on all 6 public HTML routes
  const ugcRes = await apiRequest(ctx.baseUrl, "POST", "/api/studio/ugc-packs", {
    headers: { Cookie: ctx.cookieHeader },
    body: { brandName: "HeaderCheck" },
  });
  const ugcToken = String((ugcRes.json?.data as { pack?: { reviewToken?: string } })?.pack?.reviewToken || "");
  await apiRequest(ctx.baseUrl, "POST", "/api/revenue/lead-magnets/generate", {
    headers: { Cookie: ctx.cookieHeader },
    body: { slug: "hdr-lm-probe", title: "Header Check LM", niche: "tech-ai", linkedOfferId: ctx.seedOfferId },
  });
  const optRes = await apiRequest(ctx.baseUrl, "POST", `/api/public/optin/${ctx.seedLpSlug}`, {
    body: { email: "unsub.hdr@example.com" },
  });
  const unsubToken = String((optRes.json?.data as { subscriber?: { unsubscribeToken?: string } })?.subscriber?.unsubscribeToken || "");

  const publicHtmlRoutes = [
    `/lp/${ctx.seedLpSlug}`,
    `/lm/hdr-lm-probe`,
    `/ugc/${ugcToken}`,
    "/mediakit",
    "/pitch",
    `/api/public/unsubscribe/${unsubToken}`,
  ];
  for (const route of publicHtmlRoutes) {
    const r = await apiRequest(ctx.baseUrl, "GET", route, {
      headers: { "X-Forwarded-Proto": "https" },
    });
    assert(r.status === 200, `Public route ${route} expected 200, got ${r.status}`);
    assert(!r.headers.get("x-powered-by"), `X-Powered-By exposed on ${route}`);
    assert(r.headers.get("x-content-type-options") === "nosniff", `Missing nosniff on ${route}`);
    assert(r.headers.get("x-frame-options") === "DENY", `Missing X-Frame-Options on ${route}`);
    assert(r.headers.get("referrer-policy") === "strict-origin-when-cross-origin", `Missing Referrer-Policy on ${route}`);
    assert(Boolean(r.headers.get("permissions-policy")), `Missing Permissions-Policy on ${route}`);
    assert(Boolean(r.headers.get("strict-transport-security")), `Missing HSTS on HTTPS ${route}`);
    const csp = r.headers.get("content-security-policy") || "";
    assert(csp.includes("frame-ancestors 'none'"), `Missing frame-ancestors 'none' CSP on ${route}`);
    checks += 7;
  }

  // 2. Canary vault secret zero-leak scan across vault, audit, error responses, and dist/
  const canary = "sk_canary_9c_never_leak_55443322";
  await apiRequest(ctx.baseUrl, "PUT", "/api/auth/vault", {
    headers: { Cookie: ctx.cookieHeader },
    body: { keyName: "CANARY_PROBE_KEY", value: canary },
  });
  const vaultList = await apiRequest(ctx.baseUrl, "GET", "/api/auth/vault", {
    headers: { Cookie: ctx.cookieHeader },
  });
  assert(!vaultList.text.includes(canary), "Plaintext canary leaked in /api/auth/vault");
  const auditList = await apiRequest(ctx.baseUrl, "GET", "/api/system/audit", {
    headers: { Cookie: ctx.cookieHeader },
  });
  assert(!auditList.text.includes(canary), "Plaintext canary leaked in /api/system/audit");
  const errResp = await apiRequest(ctx.baseUrl, "POST", "/api/clips", {
    headers: { Cookie: ctx.cookieHeader },
    rawBody: "{bad json",
  });
  assert(errResp.status === 400 && !errResp.text.includes("SyntaxError"), "Stack/parse internals leaked");
  const distDir = path.join(process.cwd(), "dist");
  for (const f of collectSourceFiles(distDir)) {
    const txt = fs.readFileSync(f, "utf8");
    assert(!txt.includes(canary), `Canary leaked into ${f}`);
    assert(!txt.includes("VAULT_MASTER_KEY"), `VAULT_MASTER_KEY string leaked into ${f}`);
  }
  checks += 4;

  // 3. Real MCP stdio & Copilot autonomous ASK gate integrity
  const prov = await apiRequest(ctx.baseUrl, "POST", "/api/distribution/providers", {
    headers: { Cookie: ctx.cookieHeader },
    body: { providerType: "webhook", label: "ASK Gate Prov", baseUrl: "https://hooks.example.com/ok" },
  });
  const provId = String((prov.json?.data as { provider?: { id?: string } })?.provider?.id || "");

  const gatedCalls: Array<[string, Record<string, unknown>]> = [
    ["publish_clip_live", { clipId: ctx.seedClipId }],
    ["dispatch_to_provider", { providerId: provId, clipId: ctx.seedClipId, dryRun: false }],
    ["send_email_broadcast", { subject: "Attempt Bypass" }],
    ["restore_backup_snapshot", { backupId: "bak_nonexistent" }],
    ["run_paid_cloud_media_generation", { mediaType: "video", prompt: "Test paid video" }],
  ];
  for (const [toolName, toolArgs] of gatedCalls) {
    const mcpOut = await callMcpServerStdio(ctx.baseUrl, ctx.mcpToken, toolName, toolArgs);
    assert(mcpOut.status === "awaiting_approval", `MCP bypassed ASK gate on ${toolName}: ${mcpOut.status}`);

    const copilotRes = await apiRequest(ctx.baseUrl, "POST", "/api/brain/copilot/chat", {
      headers: { Cookie: ctx.cookieHeader },
      body: {
        message: `Execute ${toolName}`,
        mode: "autonomous",
        requestedTool: { name: toolName, args: toolArgs },
      },
    });
    assert(copilotRes.status === 200, `Copilot call failed on ${toolName}`);
    const execs = (copilotRes.json?.data as { toolExecutions?: Array<{ status?: string }> })?.toolExecutions || [];
    assert(execs[0]?.status === "awaiting_approval", `Copilot bypassed ASK gate on ${toolName}`);
    checks += 2;
  }

  return {
    id: 10,
    name: "Security Headers, Secret Leak Scan & AI/MCP ASK Gates",
    passed: true,
    checks,
    details: `${checks} header/CSP/canary-leak/MCP-stdio/Copilot ASK-gate checks passed`,
  };
}
