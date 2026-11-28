import { expect, test } from "@playwright/test";
import {
  assertNoBrokenStrings,
  assertNoHorizontalOverflow,
  attachFailFastGuards,
  loadStarterDemoData,
  registerOwnerViaUi,
} from "./helpers/pageGuards";
import { startIsolatedTestServer, type IsolatedTestServer } from "./helpers/testServer";

test.describe("Spec 7 · Autonomous Revenue Engine (Phase 9B.5)", () => {
  let srv: IsolatedTestServer;

  test.beforeAll(async () => {
    srv = await startIsolatedTestServer("spec7-autonomous-revenue");
  });

  test.afterAll(async () => {
    await srv?.stop();
  });

  test("enforces 401/SSRF guards, runs EV Matrix, 5 Money Wizards, DM Triggers + /lm, Geo/Failover Watchdog, Objection Heal, Persona Panel & Money Daemon", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const guards = attachFailFastGuards(page);

    try {
      // 1. Unauthenticated endpoints MUST return 401
      for (const path of [
        "/api/revenue/ev-matrix",
        "/api/wizards",
        "/api/daemon/config",
        "/api/revenue/watchdog/status",
      ]) {
        const res = await page.request.get(`${srv.baseUrl}${path}`);
        expect(res.status(), `Unauth GET ${path} must return 401`).toBe(401);
      }

      // 2. Register owner + seed starter demo data
      await registerOwnerViaUi(page, srv.baseUrl);
      await loadStarterDemoData(page);
      await expect(page.getByText("Autonomous Money Daemon & Wizards")).toBeVisible();
      await page.getByRole("button", { name: /Pro Studio \(9\)/i }).click();

      // 3. Reject unsafe SSRF / open-redirect URLs in geo & fallback routing
      const linksRes = await page.request.get(`${srv.baseUrl}/api/affiliates/links`);
      expect(linksRes.ok()).toBe(true);
      const linksJson = (await linksRes.json()) as {
        data: { links: Array<{ id: string; slug: string; defaultOfferId: string }> };
      };
      const primaryLink = linksJson.data.links[0];
      expect(primaryLink).toBeTruthy();

      for (const badUrl of [
        "javascript:alert(1)",
        "http://127.0.0.1:3000/internal",
        "http://169.254.169.254/latest/meta-data",
      ]) {
        const badRes = await page.request.patch(
          `${srv.baseUrl}/api/affiliates/links/${primaryLink.id}`,
          {
            data: { fallbackUrl: badUrl },
          }
        );
        expect(badRes.status(), `Unsafe fallbackUrl ${badUrl} must be rejected`).toBe(400);
      }

      // 4. Open Affiliates -> Autopilot & EV -> EV Matrix + Execute Play
      await page
        .getByRole("button", { name: "Open Affiliates & Funnels workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /Autopilot & EV/i }).click();
      await expect(
        page.getByText("Money-Backward Expected Value (EV) Matrix")
      ).toBeVisible();
      await expect(page.getByText(/\/ 1k views/i).first()).toBeVisible();

      await page.getByRole("button", { name: /Execute Play/i }).first().click();
      await expect(page.getByText(/9:16 Cut Studio/i).first()).toBeVisible();

      // 5. Cut Studio -> 5-Persona Stress Test + Auto-Fix Weak Beats
      await page.getByRole("button", { name: /Run 5-Persona Stress Test/i }).click();
      await expect(page.getByText(/Skeptical Scroller:/i)).toBeVisible();
      await expect(page.getByText("SENDS / REACH", { exact: true })).toBeVisible();
      await expect(page.getByText("MID-CLIP CTA", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: /Auto-Fix Weak Beats/i }).click();
      await expect(page.getByText(/DM Sharer:/i)).toBeVisible();

      // Verify Platform Uniqueness selector exists in CutRenderDock
      await expect(page.getByLabel("Platform uniqueness mutator")).toBeVisible();

      // 6. Return to Affiliates -> Autopilot & EV -> 5 Money Wizards (Affiliate Sprint + Brand UGC Pack)
      await page
        .getByRole("button", { name: "Open Affiliates & Funnels workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /Autopilot & EV/i }).click();
      await page.getByRole("button", { name: /2\. 5 Money Wizards/i }).click();

      const autoBtns = page.getByRole("button", { name: /Run 1-Click Auto/i });
      await autoBtns.nth(0).click();
      await expect(page.getByText(/Affiliate Sprint built clip/i).first()).toBeVisible();

      const lmHref = await page
        .locator('a[href^="/lm/"]')
        .first()
        .getAttribute("href");
      expect(lmHref).toBeTruthy();

      await autoBtns.nth(4).click();
      await expect(page.getByText(/Built 3×2×2 Brand UGC Creative Pack/i).first()).toBeVisible();
      const ugcHref = await page
        .locator('a[href^="/ugc/"]')
        .first()
        .getAttribute("href");
      expect(ugcHref).toBeTruthy();

      // 7. DM Triggers & Lead Magnets -> Create "KIT" Trigger + Simulate Comment
      await page.getByRole("button", { name: /3\. DM Triggers & \/lm/i }).click();
      await page.getByRole("button", { name: /Add Trigger/i }).click();
      await expect(page.getByText("KIT", { exact: true }).first()).toBeVisible();
      await page.getByRole("button", { name: /Simulate/i }).click();
      await expect(page.getByText(/DM SENT:/i)).toBeVisible();

      // 8. Watchdog & Geo-Routing -> Configure DE geo & fallback -> Verify 302 Geo + Watchdog Failover
      await page.getByRole("button", { name: /4\. Watchdog & Geo \/go/i }).click();
      await page.getByLabel("Backup fallback offer").selectOption("");
      await page.getByRole("button", { name: /Save Geo & Failover Routing/i }).click();
      await expect(page.getByText(/Active Geo Rules:/i)).toBeVisible();

      const geoRes = await page.request.get(`${srv.baseUrl}/go/${primaryLink.slug}`, {
        maxRedirects: 0,
        headers: { "Accept-Language": "de-DE,de;q=0.9" },
      });
      expect(geoRes.status()).toBe(302);
      expect(geoRes.headers()["location"]).toContain("https://example.com/de-offer");

      // Pause primary offer -> Run Watchdog Audit -> verify automatic failover to backup URL
      const pauseRes = await page.request.patch(
        `${srv.baseUrl}/api/affiliates/offers/${primaryLink.defaultOfferId}`,
        { data: { status: "paused" } }
      );
      expect(pauseRes.ok()).toBe(true);

      await page.getByRole("button", { name: /Run Watchdog Audit/i }).click();
      await expect(page.getByText(/AUTO-FAILOVER:/i).first()).toBeVisible();

      const failoverRes = await page.request.get(`${srv.baseUrl}/go/${primaryLink.slug}`, {
        maxRedirects: 0,
      });
      expect(failoverRes.status()).toBe(302);
      expect(failoverRes.headers()["location"]).toContain("https://example.com/safe-backup");

      // Restore primary offer & link failover flag so dashboard remains clean
      await page.request.patch(
        `${srv.baseUrl}/api/affiliates/offers/${primaryLink.defaultOfferId}`,
        { data: { status: "active" } }
      );
      await page.request.patch(`${srv.baseUrl}/api/affiliates/links/${primaryLink.id}`, {
        data: { failoverActive: false },
      });

      // 9. Self-Healing Objections & UGC -> Run Heal Objections
      await page.getByRole("button", { name: /5\. Self-Healing & UGC/i }).click();
      await page.getByRole("button", { name: /Heal Objections/i }).click();
      await expect(page.getByText(/1\. ASK FAQ GATE/i)).toBeVisible();
      await expect(page.getByText(/2\. STEP-2 EMAIL/i)).toBeVisible();
      await expect(page.getByText(/3\. 35S CLIP/i)).toBeVisible();

      // 10. Money Daemon -> Run Daemon Cycle Now
      await page.getByRole("button", { name: /6\. Money Daemon/i }).click();
      await page.getByRole("button", { name: /Run Daemon Cycle Now/i }).click();
      await expect(page.getByText(/COMPLETED \(manual\)/i).first()).toBeVisible();

      // Responsive & broken-string check at 1440x900 & 1280x800
      for (const vp of [
        { width: 1440, height: 900 },
        { width: 1280, height: 800 },
      ]) {
        await page.setViewportSize(vp);
        await assertNoHorizontalOverflow(page, `Autopilot ${vp.width}x${vp.height}`);
        await assertNoBrokenStrings(page, `Autopilot ${vp.width}x${vp.height}`);
      }

      // 11. Verify public /lm/:slug and /ugc/:token pages render cleanly
      await page.goto(`${srv.baseUrl}${lmHref}`, { waitUntil: "domcontentloaded" });
      await expect(page.getByText(/FTC \/ UK ASA Affiliate Disclosure/i)).toBeVisible();

      await page.goto(`${srv.baseUrl}${ugcHref}`, { waitUntil: "domcontentloaded" });
      await expect(page.getByText(/MODULAR 3×2×2 CREATIVE PACK/i)).toBeVisible();
      await expect(page.getByText(/Full Buyout Total/i)).toBeVisible();

      guards.assertZeroErrors("Spec 7 Autonomous Revenue Engine");
    } finally {
      guards.detach();
    }
  });
});
