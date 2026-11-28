import { expect, test } from "@playwright/test";
import {
  assertNoBrokenStrings,
  assertNoHorizontalOverflow,
  attachFailFastGuards,
  loadStarterDemoData,
  registerOwnerViaUi,
} from "./helpers/pageGuards";
import { startIsolatedTestServer, type IsolatedTestServer } from "./helpers/testServer";

test.describe("Spec 9 · Apex Delta 2: Quant Conversion, Contextual Bandits, Wave Cascade & Pocket CEO (Phase 10B)", () => {
  let srv: IsolatedTestServer;

  test.beforeAll(async () => {
    srv = await startIsolatedTestServer("spec9-apex-quant-fleet");
  });

  test.afterAll(async () => {
    await srv?.stop();
  });

  test("enforces 401/ASK gates and verifies Offer Ladder, Sponsor Buyout, Contextual Bandits, Cohort LTV, Wave Cascade, Golden Hour, Sentinel, ROI Throttler, Pocket CEO & Money Simulator", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const guards = attachFailFastGuards(page, {
      ignoreConsolePatterns: [/Blocked script execution in 'about:srcdoc'/],
    });

    try {
      // 1. All new Phase 10B management endpoints MUST return HTTP 401 unauthenticated
      const unauthChecks: Array<{
        method: "GET" | "POST" | "PATCH";
        path: string;
        body?: Record<string, unknown>;
      }> = [
        { method: "GET", path: "/api/funnels/offer-ladders" },
        {
          method: "POST",
          path: "/api/funnels/offer-ladders",
          body: { name: "Test", primaryOfferId: "o1", downsellOfferId: "o2" },
        },
        {
          method: "POST",
          path: "/api/sponsors/buyout-calculator",
          body: { organicReachBaseline: 50000, whitelistingDays: 30, rawFootageBuyout: false, exclusivityDays: 30, bundleCount: 1 },
        },
        { method: "GET", path: "/api/experiments/demo_exp_01/contextual-slices" },
        { method: "GET", path: "/api/experiments/analytics/cohort-ltv" },
        { method: "GET", path: "/api/distribution/cascades" },
        { method: "POST", path: "/api/distribution/cascades", body: { clipId: "demo_clip_01" } },
        { method: "POST", path: "/api/distribution/golden-hour/demo_clip_01", body: {} },
        { method: "GET", path: "/api/distribution/sentinel" },
        { method: "POST", path: "/api/distribution/sentinel/check", body: {} },
        { method: "GET", path: "/api/system/compute/roi-policy" },
        { method: "PATCH", path: "/api/system/compute/roi-policy", body: { roiThrottleEnabled: true } },
        { method: "POST", path: "/api/system/remote/pocket-ceo", body: { instruction: "show status" } },
        { method: "GET", path: "/api/system/remote/ops-digest" },
        { method: "GET", path: "/api/system/academy/money-simulator" },
      ];

      for (const chk of unauthChecks) {
        const res =
          chk.method === "GET"
            ? await page.request.get(`${srv.baseUrl}${chk.path}`)
            : chk.method === "PATCH"
              ? await page.request.patch(`${srv.baseUrl}${chk.path}`, { data: chk.body })
              : await page.request.post(`${srv.baseUrl}${chk.path}`, { data: chk.body });
        expect(res.status(), `Unauth ${chk.method} ${chk.path} must return 401`).toBe(401);
      }

      // 2. Register owner + seed starter demo data
      await registerOwnerViaUi(page, srv.baseUrl);
      await loadStarterDemoData(page);
      await page.getByRole("button", { name: /Pro Studio \(9\)/i }).click();

      // Seed an active subscriber onto demo LP so Offer Ladder Day-4 evaluation finds a real non-clicker
      const pagesRes = await page.request.get(`${srv.baseUrl}/api/funnels/pages`);
      const pagesJson = (await pagesRes.json()) as { data: { pages: Array<{ slug: string }> } };
      const firstSlug = pagesJson.data.pages[0]?.slug;
      if (firstSlug) {
        await page.request.post(`${srv.baseUrl}/api/public/optin/${firstSlug}`, {
          data: { email: "day4-nonclicker@clipstudio.test", firstName: "Alex" },
        });
      }

      // 3. Workspace 5: Offer Ladder + Day-4 Pivot into Sandbox Inbox + Sponsor Buyout Calculator
      await page
        .getByRole("button", { name: "Open Affiliates & Funnels workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /Email & Sandbox/i }).click();
      await expect(page.getByText("Offer Ladder & Automatic Day-4 Downsell Sequencer")).toBeVisible();
      await page.getByRole("button", { name: /Add Offer Ladder/i }).click();
      await expect(page.getByRole("main").getByText("Core SaaS -> Day-4 Starter Downsell")).toBeVisible();
      await page.getByRole("button", { name: /Evaluate Day-4 Pivot \(Sandbox\)/i }).first().click();
      await expect(page.getByRole("main").getByText(/Pivots Queued: 1/i).first()).toBeVisible();

      await page.getByRole("tab", { name: /Sponsors & Media Kit/i }).click();
      await expect(page.getByText("Sponsor Counter-Offer, Paid Whitelisting & Buyout Calculator")).toBeVisible();
      await page.getByRole("button", { name: /Calculate Buyout/i }).click();
      await expect(page.getByText("WALK-AWAY FLOOR", { exact: true })).toBeVisible();
      await expect(page.getByText(/NEGOTIATION SCRIPT/i).first()).toBeVisible();

      // 4. Workspace 6: Contextual Bandit /go routing + Segments + Cohort LTV & Kill-Switch
      const ctxLinkRes = await page.request.post(`${srv.baseUrl}/api/affiliates/links`, {
        data: {
          slug: "ctx-bandit-test",
          label: "Contextual Bandit Link",
          defaultOfferId: "demo_offer_rec_01",
          experimentId: "demo_exp_01",
        },
      });
      expect(ctxLinkRes.ok()).toBe(true);

      const goRes = await page.request.get(`${srv.baseUrl}/go/ctx-bandit-test?platform=tiktok`, {
        headers: { "X-Geo-Country": "GB" },
        maxRedirects: 0,
      });
      expect(goRes.status()).toBe(302);

      const slicesRes = await page.request.get(
        `${srv.baseUrl}/api/experiments/demo_exp_01/contextual-slices`
      );
      expect(slicesRes.ok()).toBe(true);
      const slicesJson = (await slicesRes.json()) as {
        data: { segments: Array<{ contextKey: string }> };
      };
      expect(slicesJson.data.segments.some((s) => s.contextKey.startsWith("tiktok:GB:"))).toBe(true);

      await page
        .getByRole("button", { name: "Open Split-Test & ROI Lab workspace", exact: true })
        .click();
      await expect(
        page.getByText("Contextual Multi-Armed Bandit Segments (Platform × Geo × Device)")
      ).toBeVisible();
      await expect(page.getByText(/tiktok:GB:/i).first()).toBeVisible();

      await page.getByRole("tab", { name: /Sponsor Health & Clip ROI/i }).click();
      await expect(
        page.getByText("Churn-Adjusted Cohort LTV (30 / 90 / 365d) & Incrementality Holdout")
      ).toBeVisible();
      await expect(page.getByText("Stop Losing Money · Kill-Switch Alerts")).toBeVisible();

      // 5. Workspace 7: Staggered Wave Cascade (ASK gate + prep/advance), Golden Hour Kit & Channel Sentinel
      // Verify livePublish enforces ASK gate -> HTTP 202 awaiting_approval
      const liveCascadeRes = await page.request.post(`${srv.baseUrl}/api/distribution/cascades`, {
        data: { clipId: "demo_clip_01", livePublish: true },
      });
      expect(liveCascadeRes.status()).toBe(202);
      const liveCascadeJson = (await liveCascadeRes.json()) as {
        data: { status: string; approvalGate?: { id: string } };
      };
      expect(liveCascadeJson.data.status).toBe("awaiting_approval");
      expect(liveCascadeJson.data.approvalGate?.id).toBeTruthy();

      await page
        .getByRole("button", { name: "Open Publish & Fleet workspace", exact: true })
        .click();
      await page.getByRole("button", { name: /Golden Hour/i }).first().click();
      await expect(page.getByRole("dialog", { name: /Golden Hour Launch Protocol Kit/i })).toBeVisible();
      await expect(page.getByText("1. PINNED CTA COMMENT")).toBeVisible();
      await page.getByRole("button", { name: /Close Golden Hour drawer/i }).click();

      await page.getByRole("tab", { name: /Flip-Direction Syndication/i }).click();
      await expect(
        page.getByText(/Staggered 4-Wave Cascade Orchestrator/i)
      ).toBeVisible();
      await page.getByRole("button", { name: /Prepare Wave Cascade/i }).click();
      await expect(page.getByText(/Wave 2 · TikTok Native Cascade/i).first()).toBeVisible();
      await page.getByRole("button", { name: /Evaluate & Stage Next Wave/i }).first().click();

      await page.getByRole("tab", { name: /12-Locale Channel Fleet/i }).click();
      await expect(page.getByText("Account Health & Shadowban Sentinel")).toBeVisible();
      await page.getByRole("button", { name: /Run Sentinel Check/i }).click();
      await expect(page.getByText(/cadence/i).first()).toBeVisible();

      // 6. Workspace 9: ROI Compute Throttler, Conversational Pocket CEO (ASK gate), & Academy Money Simulator
      await page
        .getByRole("button", { name: "Open System, Backups & Academy workspace", exact: true })
        .click();
      await expect(page.getByText("ROI-Aware Compute Cost Throttler")).toBeVisible();
      await page.getByRole("button", { name: /Save ROI Policy/i }).click();
      await page.getByRole("button", { name: /Preview Route Decision/i }).click();
      await expect(page.getByRole("main").getByText(/cloud-flagship →/i).first()).toBeVisible();

      await page.getByRole("tab", { name: /Discord \/ Telegram \/ WhatsApp/i }).click();
      await expect(
        page.getByText("Conversational 'Pocket CEO' Remote Ops & Daily Sentinel Digest")
      ).toBeVisible();
      await page.getByRole("button", { name: "run channel sentinel and morning briefing" }).click();
      await expect(page.getByRole("main").getByText(/Status: executed/i).first()).toBeVisible();

      // Verify Pocket CEO live publish creates ASK gate + 1-tap approve token
      const ceoAskRes = await page.request.post(`${srv.baseUrl}/api/system/remote/pocket-ceo`, {
        data: { instruction: "publish live clip via wave cascade", platform: "discord" },
      });
      expect(ceoAskRes.status()).toBe(202);
      const ceoAskJson = (await ceoAskRes.json()) as {
        data: { status: string; actions: Array<{ approveToken?: string }> };
      };
      expect(ceoAskJson.data.status).toBe("awaiting_approval");
      const token = ceoAskJson.data.actions.find((a) => Boolean(a.approveToken))?.approveToken;
      expect(token).toBeTruthy();

      // Verify 1-tap approve token executes the pending ASK gate cleanly
      const approveRes = await page.request.post(`${srv.baseUrl}/api/system/remote/pocket-ceo`, {
        data: { instruction: `approve ${token}`, approveToken: token, platform: "discord" },
      });
      expect(approveRes.ok()).toBe(true);

      await page.getByRole("tab", { name: /20-Ch Academy/i }).click();
      await page.getByRole("button", { name: /Money Playbook & Checklist/i }).click();
      await expect(page.getByText("Interactive Money Playbook What-If Simulator")).toBeVisible();
      await expect(page.getByText("15-Minute First-Dollar Setup Checklist")).toBeVisible();

      // Responsive & broken-string checks at 1440x900 & 1280x800
      for (const vp of [
        { width: 1440, height: 900 },
        { width: 1280, height: 800 },
      ]) {
        await page.setViewportSize(vp);
        await assertNoHorizontalOverflow(page, `Phase10B ${vp.width}x${vp.height}`);
        await assertNoBrokenStrings(page, `Phase10B ${vp.width}x${vp.height}`);
      }

      guards.assertZeroErrors("Spec 9 Apex Quant Fleet Ops");
    } finally {
      guards.detach();
    }
  });
});
