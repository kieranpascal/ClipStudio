import { expect, test } from "@playwright/test";
import {
  assertNoBrokenStrings,
  assertNoHorizontalOverflow,
  attachFailFastGuards,
  loadStarterDemoData,
  registerOwnerViaUi,
} from "./helpers/pageGuards";
import { startIsolatedTestServer, type IsolatedTestServer } from "./helpers/testServer";

test.describe("Spec 8 · Apex Intelligence, Causal Brain & Psychoacoustic Studio (Phase 10A)", () => {
  let srv: IsolatedTestServer;

  test.beforeAll(async () => {
    srv = await startIsolatedTestServer("spec8-apex-intel");
  });

  test.afterAll(async () => {
    await srv?.stop();
  });

  test("enforces 401/SSRF guards, verifies Morning CEO Briefing, Half-Life Decay, Rival X-Ray, Cross-Niche DNA, Causal Credit + Red-Team, Psychoacoustic Scan, $0 Motion Card MP4 & Beat Matcher", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const guards = attachFailFastGuards(page);

    try {
      // 1. All new Phase 10A endpoints MUST return 401 unauthenticated
      const unauthChecks: Array<{ method: "GET" | "POST"; path: string; body?: Record<string, unknown> }> = [
        { method: "GET", path: "/api/revenue/briefing" },
        { method: "GET", path: "/api/research/rival-xray" },
        { method: "POST", path: "/api/research/rival-xray", body: { competitorHandle: "@test", platform: "TikTok", transcriptOrNotes: "test note" } },
        { method: "POST", path: "/api/research/cross-niche-transfer", body: { sourceNiche: "finance", targetNiche: "tech-ai", targetPlatform: "YouTube Shorts" } },
        { method: "GET", path: "/api/brain/causal-credit" },
        { method: "POST", path: "/api/brain/red-team", body: { draftBrief: "Test brief" } },
        { method: "POST", path: "/api/studio/clips/clip_1/psychoacoustic-scan", body: {} },
        { method: "POST", path: "/api/ai-lab/motion-cards/generate", body: { headline: "TEST" } },
        { method: "POST", path: "/api/assets/match-beats", body: { clipId: "clip_1" } },
      ];
      for (const chk of unauthChecks) {
        const res =
          chk.method === "GET"
            ? await page.request.get(`${srv.baseUrl}${chk.path}`)
            : await page.request.post(`${srv.baseUrl}${chk.path}`, { data: chk.body });
        expect(res.status(), `Unauth ${chk.method} ${chk.path} must return 401`).toBe(401);
      }

      // 2. Register owner + seed starter demo data -> verify Dashboard Morning CEO Briefing
      await registerOwnerViaUi(page, srv.baseUrl);
      await loadStarterDemoData(page);
      await expect(
        page.getByText("60-Second Morning CEO Briefing & Portfolio Capital Allocator")
      ).toBeVisible();
      await expect(page.getByText(/PORTFOLIO CAPITAL ALLOCATOR \(\$\/PRODUCTION HOUR/i)).toBeVisible();
      await expect(page.getByText(/SCALE UP|HOLD|CUT DEAD WEIGHT/i).first()).toBeVisible();

      await page.getByRole("button", { name: /Pro Studio \(9\)/i }).click();

      // 3. Enforce SSRF validation on Rival X-Ray sourceUrl
      for (const badUrl of [
        "javascript:alert(1)",
        "http://127.0.0.1:3000/internal",
        "http://169.254.169.254/latest/meta-data",
      ]) {
        const badRes = await page.request.post(`${srv.baseUrl}/api/research/rival-xray`, {
          data: {
            competitorHandle: "@evil",
            platform: "TikTok",
            sourceUrl: badUrl,
            transcriptOrNotes: "Comment LINK for checklist",
          },
        });
        expect(badRes.status(), `Unsafe Rival X-Ray sourceUrl ${badUrl} must return 400`).toBe(400);
      }

      // 4. Affiliates -> Autopilot & EV -> Verify Half-Life Decay Clock badges on EV Matrix
      await page
        .getByRole("button", { name: "Open Affiliates & Funnels workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /Autopilot & EV/i }).click();
      await expect(page.getByText("Money-Backward Expected Value (EV) Matrix")).toBeVisible();
      await expect(page.getByText(/t½ \d+h/i).first()).toBeVisible();

      // 5. Research & Intel -> Gap & Rival Radar -> Rival X-Ray + Cross-Niche DNA Transfer
      await page
        .getByRole("button", { name: "Open Research & Intel workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /Gap & Rival Radar/i }).click();
      await expect(page.getByText("Competitor Monetization X-Ray")).toBeVisible();
      await page.getByRole("button", { name: /Run X-Ray/i }).click();
      await expect(page.getByText("DM:STACK").first()).toBeVisible();

      await page.getByRole("button", { name: /Port DNA/i }).click();
      await expect(page.getByText(/PORTED FINANCE → TECH-AI/i).first()).toBeVisible();
      await page.getByRole("button", { name: /Save to Playbook/i }).click();

      // 6. AI Brain -> SelfMem Playbook -> 1-Click Playbook Pack (idempotent) + Causal Credit Sync
      await page
        .getByRole("button", { name: "Open AI Brain & Training workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /SelfMem Playbook/i }).click();
      await expect(page.getByText("1-Click Business-Model Playbook Packs")).toBeVisible();
      await page.getByRole("button", { name: /Install Recurring Pack/i }).click();
      await expect(page.getByText(/\[SaaS MRR\]/i).first()).toBeVisible();
      // Second install must remain idempotent (0 duplicates)
      const secondPackRes = await page.request.post(
        `${srv.baseUrl}/api/brain/playbook/install-pack`,
        { data: { packId: "recurring_saas_affiliate" } }
      );
      expect(secondPackRes.ok()).toBe(true);
      const secondPackJson = (await secondPackRes.json()) as {
        data: { insertedRules: unknown[]; skippedExistingCount: number };
      };
      expect(secondPackJson.data.insertedRules.length).toBe(0);
      expect(secondPackJson.data.skippedExistingCount).toBeGreaterThanOrEqual(4);

      await expect(
        page.getByText("Causal Rule Credit Assignment (Shapley Marginal Lift)")
      ).toBeVisible();
      await page.getByRole("button", { name: /Sync Confidence to Playbook/i }).click();

      // AI Brain -> 12-Stage Missions -> Red-Team Pre-Mortem
      await page.getByRole("tab", { name: /12-Stage Missions/i }).click();
      await page.getByRole("button", { name: /Run Red-Team Pre-Mortem/i }).click();
      await expect(page.getByText(/RISK \d+\/100/i).first()).toBeVisible();

      // 7. Content Studio -> 9:16 Cut Studio -> FFmpeg Psychoacoustic & First-Frame Audit
      await page
        .getByRole("button", { name: "Open Content Studio workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /9:16 Cut Studio/i }).click();
      await page.getByRole("button", { name: /Run Psychoacoustic Scan/i }).click();
      await expect(page.getByText("PACING SCORE", { exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText("FIRST-FRAME", { exact: true })).toBeVisible();
      await expect(page.getByText(/Dead-Zone Cut List/i).first()).toBeVisible();

      // 8. Media & AI Lab -> Image & Video Gen -> $0 Procedural Motion Card MP4 + HTTP Range stream
      await page
        .getByRole("button", { name: "Open Media & AI Lab workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /Image & Video Gen/i }).click();
      await page.getByRole("button", { name: /Synthesize \$0 Card/i }).click();
      await expect(page.getByText(/READY · 1080×1920 MP4/i)).toBeVisible();

      const streamPath = await page.locator("video[src*='/api/studio/media/']").first().getAttribute("src");
      expect(streamPath).toBeTruthy();
      const rangeRes = await page.request.get(`${srv.baseUrl}${streamPath}`, {
        headers: { Range: "bytes=0-1023" },
      });
      expect(rangeRes.status()).toBe(206);

      // Media & AI Lab -> Asset Vault -> Semantic Beat-to-B-Roll Matcher + Inject All Cues
      await page.getByRole("tab", { name: /Asset Vault & Discovery/i }).click();
      await page.getByRole("button", { name: /Score 3s Beats/i }).click();
      await expect(page.getByText(/BEAT 1 \(0s–3s\)/i)).toBeVisible();
      await page.getByRole("button", { name: /Inject All Cues into Clip/i }).click();

      // Responsive & broken-string checks at 1440x900 & 1280x800
      for (const vp of [
        { width: 1440, height: 900 },
        { width: 1280, height: 800 },
      ]) {
        await page.setViewportSize(vp);
        await assertNoHorizontalOverflow(page, `Phase10A ${vp.width}x${vp.height}`);
        await assertNoBrokenStrings(page, `Phase10A ${vp.width}x${vp.height}`);
      }

      guards.assertZeroErrors("Spec 8 Apex Intelligence Studio");
    } finally {
      guards.detach();
    }
  });
});
