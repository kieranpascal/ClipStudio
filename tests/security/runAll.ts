import { bootSecurityContext, type VectorReport } from "./harness";
import {
  runVector1AuthScope,
  runVector2CsrfOrigin,
  runVector3SqliMassAssign,
} from "./vectorsAuthCsrfSqli";
import {
  runVector4XssXml,
  runVector5OpenRedirectCrlf,
  runVector6Ssrf,
} from "./vectorsXssRedirectSsrf";
import {
  runVector7CmdTraversalCsv,
  runVector8CryptoWebhook,
  runVector9RateLimitDos,
  runVector10HeadersLeaksAskGates,
} from "./vectorsTraversalCryptoDos";

async function main(): Promise<void> {
  const ctx = await bootSecurityContext();
  const reports: VectorReport[] = [];

  try {
    const runners: Array<{ id: number; name: string; fn: () => Promise<VectorReport> }> = [
      { id: 1, name: "Broken Access Control & Auth/Scope Matrix", fn: () => runVector1AuthScope(ctx) },
      { id: 2, name: "CSRF Cross-Origin Mutation Guard", fn: () => runVector2CsrfOrigin(ctx) },
      { id: 3, name: "SQL Injection & Mass Assignment", fn: () => runVector3SqliMassAssign(ctx) },
      { id: 4, name: "Stored & Reflected XSS + XML Injection", fn: () => runVector4XssXml(ctx) },
      { id: 5, name: "Open Redirect & CRLF Header Injection", fn: () => runVector5OpenRedirectCrlf(ctx) },
      { id: 6, name: "SSRF & Private Network Penetration", fn: () => runVector6Ssrf(ctx) },
      { id: 7, name: "Command Injection, Path Traversal & CSV Injection", fn: () => runVector7CmdTraversalCsv(ctx) },
      { id: 8, name: "Cryptographic & Webhook Integrity", fn: () => runVector8CryptoWebhook(ctx) },
      { id: 10, name: "Security Headers, Secret Leak Scan & AI/MCP ASK Gates", fn: () => runVector10HeadersLeaksAskGates(ctx) },
      // Run Vector 9 (rate-limit burst) last so 429 counters do not affect earlier vectors
      { id: 9, name: "Rate Limiting & Oversized Payload DoS Guard", fn: () => runVector9RateLimitDos(ctx) },
    ];

    for (const r of runners) {
      const start = Date.now();
      try {
        const rep = await r.fn();
        reports.push(rep);
        console.log(
          `[PASS] Vector ${String(rep.id).padStart(2, "0")} (${Date.now() - start}ms): ${rep.name} — ${rep.details}`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        reports.push({
          id: r.id,
          name: r.name,
          passed: false,
          checks: 0,
          details: msg,
        });
        console.error(`[FAIL] Vector ${String(r.id).padStart(2, "0")}: ${r.name} — ${msg}`);
      }
    }
  } finally {
    await ctx.srv.stop();
  }

  const ordered = [...reports].sort((a, b) => a.id - b.id);
  const passedCount = ordered.filter((r) => r.passed).length;
  const totalChecks = ordered.reduce((s, r) => s + r.checks, 0);
  console.log(
    `\n=== ClipStudio V2 Security Penetration Suite: ${passedCount}/${ordered.length} Vectors PASSED (${totalChecks} total adversarial checks) ===`
  );

  if (passedCount !== 10) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[SECURITY SUITE FATAL]", err);
  process.exit(1);
});
