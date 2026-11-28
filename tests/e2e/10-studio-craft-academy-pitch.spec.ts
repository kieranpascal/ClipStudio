import { expect, test } from "@playwright/test";
import {
  assertNoBrokenStrings,
  assertNoHorizontalOverflow,
  attachFailFastGuards,
  loadStarterDemoData,
  registerOwnerViaUi,
} from "./helpers/pageGuards";
import { startIsolatedTestServer, type IsolatedTestServer } from "./helpers/testServer";

test.describe("Spec 10 · Deep Studio Craft, 6-Prop Gallery, Living Pitch & Training Center", () => {
  let srv: IsolatedTestServer;

  test.beforeAll(async () => {
    srv = await startIsolatedTestServer("spec10-studio-craft-academy");
  });

  test.afterAll(async () => {
    await srv?.stop();
  });

  test("enforces 401/traversal/XSS guards, executes FFmpeg Auto Jump-Cut, 4-frame PNG filmstrip, Scroll-Stop, Mid-Clip CTA, UGC 3x2x2, 6-prop gallery, persistent Training Center guides + SelfMem feed & Living /pitch", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const guards = attachFailFastGuards(page);

    try {
      // 1. All new Phase 10B-Studio protected routes MUST return 401 unauthenticated
      const unauthChecks: Array<{
        method: "GET" | "POST" | "PATCH";
        path: string;
        body?: Record<string, unknown>;
      }> = [
        { method: "GET", path: "/api/studio/ugc-packs" },
        { method: "POST", path: "/api/studio/ugc-packs", body: { brandName: "Test" } },
        { method: "POST", path: "/api/studio/clips/c1/auto-jumpcut", body: {} },
        { method: "POST", path: "/api/studio/clips/c1/extract-filmstrip", body: {} },
        { method: "POST", path: "/api/studio/clips/c1/enhance-scroll-stop", body: {} },
        {
          method: "PATCH",
          path: "/api/studio/clips/c1/cta-placement",
          body: { timestampPct: 62, style: "lower_third_pill", spokenBridgeCue: "Comment KIT", linkedSlugOrKeyword: "KIT" },
        },
        { method: "GET", path: "/api/ai-lab/motion-cards" },
        { method: "GET", path: "/api/academy/catalog" },
        { method: "GET", path: "/api/academy/progress" },
        { method: "GET", path: "/api/academy/pitch-deck" },
      ];
      for (const chk of unauthChecks) {
        const res =
          chk.method === "GET"
            ? await page.request.get(`${srv.baseUrl}${chk.path}`)
            : chk.method === "POST"
              ? await page.request.post(`${srv.baseUrl}${chk.path}`, { data: chk.body })
              : await page.request.patch(`${srv.baseUrl}${chk.path}`, { data: chk.body });
        expect(res.status(), `Unauth ${chk.method} ${chk.path} must return 401`).toBe(401);
      }

      // 2. Register owner + load demo data + switch to Pro Studio (9)
      await registerOwnerViaUi(page, srv.baseUrl);
      await loadStarterDemoData(page);
      await page.getByRole("button", { name: /Pro Studio \(9\)/i }).click();

      // 3. Path traversal guard on /api/studio/frames
      for (const badPath of [
        "/api/studio/frames/demo_clip_01/../../.env",
        "/api/studio/frames/demo_clip_01/%2e%2e%2f%2e%2e%2f.env",
      ]) {
        const travRes = await page.request.get(`${srv.baseUrl}${badPath}`);
        expect([400, 404]).toContain(travRes.status());
      }

      // 4. Content Studio -> 9:16 Cut Studio -> Craft · Filmstrip · UGC 3x2x2
      await page.getByRole("button", { name: "Open Content Studio workspace", exact: true }).click();
      await page.getByRole("tab", { name: /9:16 Cut Studio/i }).click();
      await page.getByRole("button", { name: /Craft · Filmstrip · UGC 3×2×2/i }).click();

      // 4a. Execute Psychoacoustic Auto Jump-Cut
      await page.getByRole("button", { name: /Execute Auto Jump-Cut/i }).click();
      await expect(page.getByText(/JUMP-CUT READY ·/i)).toBeVisible({ timeout: 40_000 });
      const jcVideoSrc = await page.locator("video[src*='/api/studio/media/']").first().getAttribute("src");
      expect(jcVideoSrc).toBeTruthy();
      const jcRange = await page.request.get(`${srv.baseUrl}${jcVideoSrc}`, {
        headers: { Range: "bytes=0-1023" },
      });
      expect(jcRange.status()).toBe(206);

      // 4b. Extract 4-frame PNG filmstrip + verify HTTP 200 image/png
      await page.getByRole("button", { name: /Extract 4-Frame Filmstrip/i }).click();
      await expect(page.getByText("First Frame (0.0s)")).toBeVisible({ timeout: 30_000 });
      const firstFrameSrc = await page.locator("img[src*='/api/studio/frames/']").first().getAttribute("src");
      expect(firstFrameSrc).toBeTruthy();
      const frameRes = await page.request.get(`${srv.baseUrl}${firstFrameSrc}`);
      expect(frameRes.status()).toBe(200);
      expect(frameRes.headers()["content-type"]).toContain("image/png");

      // 4c. Auto-Enhance Scroll-Stop Frame
      await page.getByRole("button", { name: /Auto-Enhance Scroll-Stop Frame/i }).click();
      await expect(page.getByText(/SCROLL-STOP RE-AUDIT:/i)).toBeVisible({ timeout: 35_000 });

      // 4d. Mid-Clip Inflection CTA placement
      await page.getByLabel("Linked /go slug or DM keyword").fill("STACK_V2");
      await page.getByRole("button", { name: /Save Mid-Clip CTA Placement/i }).click();
      await expect(page.getByText(/MID-CLIP CTA @/i).first()).toBeVisible();

      // 4e. Brand UGC 3x2x2 Creative Matrix Pack + XSS-safe public /ugc/:token
      await page.getByLabel("UGC Brand Name").fill("OrbitAI <script>alert(1)</script>");
      await page.getByRole("button", { name: /Create 3×2×2 UGC Pack/i }).click();
      await expect(page.getByText("12 permutations").first()).toBeVisible();
      const ugcHref = await page.locator("a[href^='/ugc/']").first().getAttribute("href");
      expect(ugcHref).toBeTruthy();
      const ugcHtmlRes = await page.request.get(`${srv.baseUrl}${ugcHref}`);
      expect(ugcHtmlRes.status()).toBe(200);
      const ugcHtml = await ugcHtmlRes.text();
      expect(ugcHtml).toContain("12 modular ad combinations");
      expect(ugcHtml).not.toContain("<script>alert(1)</script>");

      // 5. Media & AI Lab -> 6-Prop $0 Procedural Gallery with PNG thumbnail
      await page.getByRole("button", { name: "Open Media & AI Lab workspace", exact: true }).click();
      await page.getByRole("tab", { name: /Image & Video Gen/i }).click();
      await page.getByLabel("Motion card template").selectOption("dashboard_kpi_pop");
      await page.getByRole("button", { name: /Synthesize \$0 Card/i }).click();
      await expect(page.getByText(/Visual \$0 Hook-Prop Thumbnail Gallery/i)).toBeVisible({ timeout: 30_000 });
      const thumbSrc = await page.locator("img[src*='/api/ai-lab/motion-cards/thumbs/']").first().getAttribute("src");
      expect(thumbSrc).toBeTruthy();
      const thumbRes = await page.request.get(`${srv.baseUrl}${thumbSrc}`);
      expect(thumbRes.status()).toBe(200);
      expect(thumbRes.headers()["content-type"]).toContain("image/png");
      await page.getByRole("button", { name: "Inject", exact: true }).first().click();

      // 6. System -> 20-Ch Academy -> Interactive Training Center + SQLite persistence + SelfMem Auto-Feed
      await page.getByRole("button", { name: "Open System, Backups & Academy workspace", exact: true }).click();
      await page.getByRole("tab", { name: /20-Ch Academy/i }).click();
      await page.getByRole("button", { name: "Interactive Training Center" }).click();
      await expect(page.getByText(/AUTO-GROWING VISUAL TRAINING CENTER/i)).toBeVisible();
      await expect(page.getByText(/AI LEARNING CENTER AUTO-FEED/i)).toBeVisible();

      // Promote a new SelfMem proven_winner rule and verify Auto-Feed picks it up
      const ruleRes = await page.request.post(`${srv.baseUrl}/api/brain/playbook`, {
        data: {
          domain: "hook",
          niche: "tech-ai",
          platform: "TikTok",
          ruleText: "Open with a 0.4s jump-cut + payout receipt card for +34% 3s hold.",
          confidenceScore: 0.94,
          sampleSize: 18,
          status: "proven_winner",
        },
      });
      expect(ruleRes.ok()).toBe(true);

      // Open Interactive Guide Drawer on first card, complete Step 1, reload, and verify persistence!
      await page.getByRole("button", { name: /Interactive Guide \(0\//i }).first().click();
      const guideDialog = page.getByRole("dialog", { name: /Interactive Guide:/i });
      await expect(guideDialog).toBeVisible();
      await guideDialog.getByText(/Step 1:/i).click();
      await page.waitForTimeout(300);
      await guideDialog.getByRole("button", { name: /Close Interactive Guide Drawer/i }).click();

      await page.reload({ waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: /Pro Studio \(9\)/i }).click();
      await page.getByRole("button", { name: "Open System, Backups & Academy workspace", exact: true }).click();
      await page.getByRole("tab", { name: /20-Ch Academy/i }).click();
      await page.getByRole("button", { name: "Interactive Training Center" }).click();
      await expect(page.getByText(/Open with a 0\.4s jump-cut \+ payout receipt card/i)).toBeVisible();
      await expect(page.getByRole("button", { name: /Interactive Guide \(1\//i }).first()).toBeVisible();

      // Verify Jump & Try Live navigates cleanly (f01 -> 01 · Command Dashboard)
      await page.getByRole("button", { name: /Interactive Guide \(1\//i }).first().click();
      await page.getByRole("button", { name: /Jump & Try Live/i }).first().click();
      await expect(page.getByRole("main").getByText("01 · Command Dashboard")).toBeVisible();

      // 7. System -> Living Pitch Deck + public GET /pitch
      await page.getByRole("button", { name: "Open System, Backups & Academy workspace", exact: true }).click();
      await page.getByRole("tab", { name: "Living Pitch Deck" }).click();
      await expect(page.getByText(/AUTO-GROWING LIVING PITCH DECK/i)).toBeVisible();
      await expect(page.getByText(/SLIDE 1 OF/i)).toBeVisible();
      await page.getByRole("button", { name: "Next Slide" }).click();
      await expect(page.getByText(/SLIDE 2 OF/i)).toBeVisible();

      // Verify public /pitch returns 200 HTML with embedded SVG diagrams
      const pitchRes = await page.request.get(`${srv.baseUrl}/pitch`);
      expect(pitchRes.status()).toBe(200);
      const pitchHtml = await pitchRes.text();
      expect(pitchHtml).toContain("<svg");
      expect(pitchHtml).toContain("LIVING PITCH DECK");

      // 8. Responsive overflow & broken-string check at 1440x900 & 1280x800
      for (const vp of [
        { width: 1440, height: 900 },
        { width: 1280, height: 800 },
      ]) {
        await page.setViewportSize(vp);
        await assertNoHorizontalOverflow(page, `Phase10B-Studio ${vp.width}x${vp.height}`);
        await assertNoBrokenStrings(page, `Phase10B-Studio ${vp.width}x${vp.height}`);
      }

      guards.assertZeroErrors("Spec 10 Studio Craft, Academy & Living Pitch");
    } finally {
      guards.detach();
    }
  });
});
