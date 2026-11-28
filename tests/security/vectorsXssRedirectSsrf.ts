import { apiRequest, assert, type SecurityContext, type VectorReport } from "./harness";

const XSS_PROBES = [
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  '"><svg/onload=alert(1)>',
  "</script><script>alert(9)</script>",
];

function assertNoRawXss(body: string, label: string): void {
  for (const probe of XSS_PROBES) {
    assert(!body.includes(probe), `Unescaped XSS payload (${probe}) found in ${label}`);
  }
  assert(!/<svg\/onload=/i.test(body), `Executable svg/onload found in ${label}`);
  assert(!/<img\s+src=x\s+onerror=/i.test(body), `Executable img onerror found in ${label}`);
}

export async function runVector4XssXml(ctx: SecurityContext): Promise<VectorReport> {
  let checks = 0;
  const comboPayload = XSS_PROBES.join(" ");

  // 1. /lp/:slug (stored + reflected query)
  const lpRes = await apiRequest(ctx.baseUrl, "POST", "/api/funnels/pages", {
    headers: { Cookie: ctx.cookieHeader },
    body: {
      slug: "xss-lp-probe",
      headline: `Kit ${comboPayload}`,
      subheadline: comboPayload,
      leadMagnetTitle: `Magnet ${comboPayload}`,
      ctaButtonText: `Go <script>alert(1)</script> "><svg/onload=alert(1)>`,
      linkedOfferId: ctx.seedOfferId,
      active: true,
    },
  });
  assert(lpRes.status === 201, `Create XSS LP failed: ${lpRes.status} ${lpRes.text}`);

  const lpHtml = await apiRequest(
    ctx.baseUrl,
    "GET",
    `/lp/xss-lp-probe?clip_id=${encodeURIComponent("</script><script>alert(9)</script>")}`
  );
  assert(lpHtml.status === 200, "GET /lp/xss-lp-probe failed");
  assertNoRawXss(lpHtml.text, "/lp/:slug");
  assert(lpHtml.text.includes("&lt;script&gt;alert(1)&lt;/script&gt;"), "Expected escaped HTML in /lp");
  checks += 2;

  // 2. /lm/:slug
  const lmRes = await apiRequest(ctx.baseUrl, "POST", "/api/revenue/lead-magnets/generate", {
    headers: { Cookie: ctx.cookieHeader },
    body: {
      slug: "xss-lm-probe",
      title: `LM ${comboPayload}`,
      niche: "tech-ai",
      linkedOfferId: ctx.seedOfferId,
    },
  });
  assert(lmRes.status === 201, `Create XSS LM failed: ${lmRes.status}`);
  const lmHtml = await apiRequest(ctx.baseUrl, "GET", "/lm/xss-lm-probe");
  assert(lmHtml.status === 200, "GET /lm/xss-lm-probe failed");
  assertNoRawXss(lmHtml.text, "/lm/:slug");
  checks += 2;

  // 3. /ugc/:token
  const ugcRes = await apiRequest(ctx.baseUrl, "POST", "/api/studio/ugc-packs", {
    headers: { Cookie: ctx.cookieHeader },
    body: {
      brandName: `Brand <script>alert(1)</script> "><svg/onload=alert(1)>`,
      targetPlatform: "TikTok",
      hooks: [{ id: "h1", label: "H1", text: comboPayload, angle: "<img src=x onerror=alert(1)>" }],
      bodies: [{ id: "b1", label: "B1", text: comboPayload }],
      ctas: [{ id: "c1", label: "C1", text: comboPayload }],
    },
  });
  assert(ugcRes.status === 201, `Create XSS UGC failed: ${ugcRes.status} ${ugcRes.text}`);
  const ugcToken = String((ugcRes.json?.data as { pack?: { reviewToken?: string } })?.pack?.reviewToken || "");
  const ugcHtml = await apiRequest(ctx.baseUrl, "GET", `/ugc/${encodeURIComponent(ugcToken)}`);
  assert(ugcHtml.status === 200, "GET /ugc/:token failed");
  assertNoRawXss(ugcHtml.text, "/ugc/:token");
  checks += 2;

  // 4. /mediakit
  const mkUpdate = await apiRequest(ctx.baseUrl, "PUT", "/api/sponsors/mediakit", {
    headers: { Cookie: ctx.cookieHeader },
    body: {
      creatorName: `Creator <script>alert(1)</script> "><svg/onload=alert(1)>`,
      handle: "@sec_probe",
      tagline: comboPayload,
      niche: "tech-ai",
      contactEmail: "partners@clipstudio.local",
      basePostRateUsd: 1200,
      usageRightsPct: 35,
      exclusivityPct: 75,
    },
  });
  assert(mkUpdate.status === 200, `Update mediakit failed: ${mkUpdate.status} ${mkUpdate.text}`);
  const mkHtml = await apiRequest(ctx.baseUrl, "GET", "/mediakit");
  assert(mkHtml.status === 200, "GET /mediakit failed");
  assertNoRawXss(mkHtml.text, "/mediakit");
  checks += 2;

  // 5. /pitch
  const pitchPatch = await apiRequest(ctx.baseUrl, "PATCH", "/api/academy/pitch-deck/slides/01_positioning", {
    headers: { Cookie: ctx.cookieHeader },
    body: { subtitle: `Pitch ${comboPayload}`, bodyMarkdown: comboPayload },
  });
  assert(pitchPatch.status === 200, "Patch pitch slide failed");
  const pitchHtml = await apiRequest(ctx.baseUrl, "GET", "/pitch");
  assert(pitchHtml.status === 200, "GET /pitch failed");
  assertNoRawXss(pitchHtml.text, "/pitch");
  checks += 2;

  // 6. Sandbox Emails
  const seqRes = await apiRequest(ctx.baseUrl, "POST", "/api/funnels/sequences", {
    headers: { Cookie: ctx.cookieHeader },
    body: { name: "XSS Email Seq", niche: "tech-ai", triggerLpId: null, linkedOfferId: ctx.seedOfferId },
  });
  assert(seqRes.status === 201, "Create sequence failed");
  const seqId = String((seqRes.json?.data as { sequence?: { id?: string } })?.sequence?.id || "");
  const stepRes = await apiRequest(ctx.baseUrl, "POST", `/api/funnels/sequences/${seqId}/steps`, {
    headers: { Cookie: ctx.cookieHeader },
    body: {
      stepOrder: 0,
      delayHours: 0,
      subjectA: `Subject ${comboPayload}`,
      bodyMarkdown: `Hello ${comboPayload} [click](https://example.com/offer)`,
    },
  });
  assert(stepRes.status === 201, "Create step failed");
  const testEmailRes = await apiRequest(ctx.baseUrl, "POST", "/api/funnels/sandbox-inbox/test-drip", {
    headers: { Cookie: ctx.cookieHeader },
    body: { sequenceId: seqId, recipientEmail: "xss.sub@example.com", firstName: "<script>alert(1)</script><img src=x onerror=alert(1)>" },
  });
  assert(testEmailRes.status === 201, `Send sandbox email failed: ${testEmailRes.status}`);
  const sandboxHtml = String((testEmailRes.json?.data as { delivery?: { renderedHtml?: string } })?.delivery?.renderedHtml || "");
  assertNoRawXss(sandboxHtml, "Sandbox Email");
  checks += 2;

  // 7. /feed/podcast.xml & /feed/clips.xml
  const xmlClip = await apiRequest(ctx.baseUrl, "POST", "/api/clips", {
    headers: { Cookie: ctx.cookieHeader },
    body: {
      title: `XML Probe ${comboPayload} & <tag>`,
      transcript: `Transcript ${comboPayload}`,
      durationSec: 40,
    },
  });
  assert(xmlClip.status === 201, "Create XML clip failed");
  for (const feedPath of ["/feed/podcast.xml", "/feed/clips.xml"]) {
    const rss = await apiRequest(ctx.baseUrl, "GET", feedPath);
    assert(rss.status === 200, `${feedPath} failed`);
    assertNoRawXss(rss.text, feedPath);
    assert(rss.text.includes("&lt;script&gt;alert(1)&lt;/script&gt;"), `Missing XML escaping in ${feedPath}`);
    checks += 2;
  }

  return {
    id: 4,
    name: "Stored & Reflected XSS + XML Injection",
    passed: true,
    checks,
    details: `${checks} HTML/script/XML escaping checks across 8 surfaces passed`,
  };
}

export async function runVector5OpenRedirectCrlf(ctx: SecurityContext): Promise<VectorReport> {
  let checks = 0;

  const evilTargets = [
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "file:///etc/passwd",
    "//evil.example/phish",
    "https://safe.example.com@evil.example/steal",
    "https://evil.example/%0d%0aSet-Cookie:pwn=1",
    "https://evil.example/\r\nSet-Cookie:pwn=1",
  ];

  for (const badTarget of evilTargets) {
    const offerRes = await apiRequest(ctx.baseUrl, "POST", "/api/affiliates/offers", {
      headers: { Cookie: ctx.cookieHeader },
      body: {
        partnerName: "Bad Offer",
        track: "evergreen_recurring",
        payoutModel: "monthly_recurring",
        offerHook: "Test",
        destinationUrl: badTarget,
      },
    });
    assert(offerRes.status === 400, `Offer with ${badTarget} expected 400, got ${offerRes.status}`);

    const linkRes = await apiRequest(ctx.baseUrl, "POST", "/api/affiliates/links", {
      headers: { Cookie: ctx.cookieHeader },
      body: {
        slug: `bad-${checks}`,
        label: "Bad Redirect",
        defaultOfferId: ctx.seedOfferId,
        fallbackUrl: badTarget,
        geoRouting: { DE: badTarget },
        deviceRouting: { mobile: badTarget },
      },
    });
    assert(linkRes.status === 400, `Link with ${badTarget} expected 400, got ${linkRes.status}`);
    checks += 2;
  }

  // Test /go/:slug CRLF query params never inject response headers
  const goCrlf = await apiRequest(
    ctx.baseUrl,
    "GET",
    `/go/${ctx.seedLinkSlug}?platform=web%0d%0aSet-Cookie:pwn=1`
  );
  assert(goCrlf.status === 302, `/go/${ctx.seedLinkSlug} expected 302, got ${goCrlf.status}`);
  const setCookies = goCrlf.headers.get("set-cookie") || "";
  assert(!setCookies.includes("pwn=1"), "CRLF injected Set-Cookie header on /go");
  assert(goCrlf.headers.get("pwn") === null, "CRLF injected custom header on /go");
  checks += 2;

  return {
    id: 5,
    name: "Open Redirect & CRLF Header Injection",
    passed: true,
    checks,
    details: `${checks} redirect scheme/credential/CRLF guard checks passed`,
  };
}

export async function runVector6Ssrf(ctx: SecurityContext): Promise<VectorReport> {
  let checks = 0;

  const ssrfTargets = [
    "http://127.0.0.1:8080/admin",
    "http://localhost:3000/api/health",
    "http://[::1]:3000/internal",
    "http://0.0.0.0:3000/internal",
    "http://169.254.169.254/latest/meta-data/",
    "http://10.0.0.5/hook",
    "http://172.16.0.1/hook",
    "http://192.168.1.1/hook",
    "file:///etc/passwd",
  ];

  for (const target of ssrfTargets) {
    const remoteRes = await apiRequest(ctx.baseUrl, "POST", "/api/system/remote/webhook", {
      headers: { Cookie: ctx.cookieHeader },
      body: { provider: "discord", webhookUrl: target },
    });
    assert(remoteRes.status === 400, `Remote webhook SSRF ${target} expected 400, got ${remoteRes.status}`);

    const probeRes = await apiRequest(ctx.baseUrl, "POST", "/api/revenue/watchdog/probe", {
      headers: { Cookie: ctx.cookieHeader },
      body: { customTargetUrl: target, dryRun: true },
    });
    assert(probeRes.status === 400, `Watchdog probe SSRF ${target} expected 400, got ${probeRes.status}`);

    const provRes = await apiRequest(ctx.baseUrl, "POST", "/api/distribution/providers", {
      headers: { Cookie: ctx.cookieHeader },
      body: { providerType: "webhook", label: "SSRF Probe", baseUrl: target },
    });
    assert(provRes.status === 400, `Provider Bridge SSRF ${target} expected 400, got ${provRes.status}`);

    const omniRes = await apiRequest(ctx.baseUrl, "POST", "/api/omnibus/sources", {
      headers: { Cookie: ctx.cookieHeader },
      body: { name: "SSRF Source", connectorType: "custom_rss", urlOrQuery: target },
    });
    assert(omniRes.status === 400, `Omnibus source SSRF ${target} expected 400, got ${omniRes.status}`);

    const crawlerRes = await apiRequest(ctx.baseUrl, "POST", "/api/research/crawlers", {
      headers: { Cookie: ctx.cookieHeader },
      body: { name: "SSRF Crawler", feedType: "rss", targetUrlOrQuery: target },
    });
    assert(crawlerRes.status === 400, `Research crawler SSRF ${target} expected 400, got ${crawlerRes.status}`);

    checks += 5;
  }

  return {
    id: 6,
    name: "SSRF & Private Network Penetration",
    passed: true,
    checks,
    details: `${checks} SSRF checks blocked across Remote Ops, Watchdog, Providers, Omnibus & Crawlers`,
  };
}
