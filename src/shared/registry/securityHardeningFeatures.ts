import { type FeatureRegistryEntry, type FeatureSeed, hydrateFeature } from "./types";

const SECURITY_HARDENING_SEEDS: FeatureSeed[] = [
  {
    id: "p9c-01",
    title: "HTTP Security Headers, Strict Nonced CSP & 413 Payload Guard",
    workspace: "system",
    workspaceLabel: "09 · System & Academy",
    subView: "Security & API Vault",
    targetSubView: "security",
    category: "Phase 9C Security",
    engine: "securityHeaders.ts + index.ts",
    phaseAdded: "Phase-9C",
    status: "live",
    visualDiagramKey: "system_security",
    summary:
      "Disables X-Powered-By globally, enforces nosniff/DENY/Referrer-Policy/Permissions-Policy/HSTS, applies per-request nonced CSP (frame-ancestors 'none') on public HTML routes, and returns clean 413/400/500 envelopes without stack/path leaks.",
    monetizationAngle:
      "Protects public /lp, /lm, /ugc, /mediakit, and /pitch revenue surfaces from XSS injection, clickjacking, and oversized payload DoS.",
    useCaseExamples: [
      {
        scenarioTitle: "Public /lp & /lm Bridge Protection",
        setup: "Every public /lp, /lm, /mediakit, /pitch, /ugc, and /api/public/unsubscribe route runs behind securityHeadersMiddleware.",
        workflow: "Per-request cryptographic CSP nonces allow legitimate interactive opt-in & rate-card scripts while blocking any injected inline script or iframe clickjacking.",
        revenueOutcome: "Zero XSS hijacking of affiliate redirects or subscriber opt-in forms.",
      },
      {
        scenarioTitle: "Payload DoS & Stack-Trace Containment",
        setup: "Express JSON and URL-encoded parsers enforce explicit 2MB limits with global error redaction.",
        workflow: "Oversized payloads return clean HTTP 413 JSON and unexpected errors redact SQLite paths and stack frames.",
        revenueOutcome: "Keeps production VPS revenue endpoints responsive under malformed or abusive traffic.",
      },
    ],
  },
  {
    id: "p9c-02",
    title: "CSRF Origin Guard, Session Rotation, MCP Scope Isolation & Traversal Jails",
    workspace: "system",
    workspaceLabel: "09 · System & Academy",
    subView: "Security & API Vault",
    targetSubView: "security",
    category: "Phase 9C Security",
    engine: "csrfOriginGuard + auth + pathSafety + ssrfGuard",
    phaseAdded: "Phase-9C",
    status: "live",
    visualDiagramKey: "system_security",
    summary:
      "Enforces same-origin CSRF checks on cookie mutations, rotates session IDs on login/register, blocks MCP/worker Bearer tokens from owner vault/admin/ASK-resolution routes (403), jails all file routes via canonical path.resolve + realpathSync, and hardens SSRF/redirect/HMAC/CSV guards.",
    monetizationAngle:
      "Enables safe autonomous MCP & worker delegation without ever exposing owner AES-256-GCM vault keys, payout routes, or backup restores.",
    useCaseExamples: [
      {
        scenarioTitle: "Scoped MCP Agent Delegation",
        setup: "Generate an mcp-scoped Bearer token for scripts/mcp-server.mjs.",
        workflow: "MCP calls can run AUTO research/draft tools and queue ASK gates (202), while /api/auth/vault, /api/auth/tokens, and /api/brain/approvals/:id/resolve return 403 FORBIDDEN_SCOPE.",
        revenueOutcome: "Zero risk of autonomous agents self-approving live publishes, broadcasts, or vault exfiltration.",
      },
      {
        scenarioTitle: "SSRF, Open-Redirect & HMAC Attribution Integrity",
        setup: "All /go redirects, Watchdog probes, Omnibus RSS, Research crawlers, and S2S/DM webhooks run strict URL & timingSafeEqual checks.",
        workflow: "Private IPs, metadata hosts, javascript:/data: redirects, CRLF headers, and forged HMACs are blocked with 400/401/403.",
        revenueOutcome: "Guarantees 100% authentic conversion attribution and zero SSRF pivot exposure.",
      },
    ],
  },
  {
    id: "p9c-03",
    title: "10-Vector Automated Penetration Test Suite (npm run test:security)",
    workspace: "system",
    workspaceLabel: "09 · System & Academy",
    subView: "Security & API Vault",
    targetSubView: "security",
    category: "Phase 9C Verification",
    engine: "tests/security/runAll.ts",
    phaseAdded: "Phase-9C",
    status: "live",
    visualDiagramKey: "system_security",
    summary:
      "Reusable 10-vector adversarial penetration runner booting against an isolated temp SQLite DB to verify Access Control/Scope, CSRF, SQLi/Mass Assignment, XSS/XML, Open Redirect/CRLF, SSRF, Cmd/Traversal/CSV, Crypto/HMAC, Rate-Limit/413 DoS, and Secret-Leak/ASK-Gate integrity.",
    monetizationAngle:
      "Provides repeatable pre-ship release assurance alongside 13/13 Playwright E2E specs before deploying to a 24/7 production VPS.",
    useCaseExamples: [
      {
        scenarioTitle: "Pre-Deploy Security Regression Gate",
        setup: "Run npm.cmd run test:security against an ephemeral SQLite DB in os.tmpdir().",
        workflow: "Executes all 10 adversarial vectors including real stdio MCP JSON-RPC ASK-gate verification and cleans up temp artifacts automatically.",
        revenueOutcome: "Zero unresolved high/critical findings prior to VPS launch or client delivery.",
      },
      {
        scenarioTitle: "Audit & Secret-Leak Verification",
        setup: "Stores canary vault secret and tests audit logs, error responses, and dist/ bundle.",
        workflow: "Verifies AES-256-GCM random 96-bit IVs, audit_logs secret redaction, and zero plaintext exposure across APIs and client bundles.",
        revenueOutcome: "Protects affiliate network secrets, Resend/SMTP keys, and creator API credentials.",
      },
    ],
  },
];

export const SECURITY_HARDENING_FEATURES: FeatureRegistryEntry[] =
  SECURITY_HARDENING_SEEDS.map(hydrateFeature);
