import crypto from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  assertNoBrokenStrings,
  assertNoHorizontalOverflow,
  attachFailFastGuards,
  loadStarterDemoData,
  registerOwnerViaUi,
} from "./helpers/pageGuards";
import { startIsolatedTestServer, type IsolatedTestServer } from "./helpers/testServer";

test.describe("Spec 11 · Phase 10C: Conversion Machines, DM/LM Bandits, Watchdog Auto-Heal & Upsell Ladders", () => {
  let srv: IsolatedTestServer;

  test.beforeAll(async () => {
    srv = await startIsolatedTestServer("spec11-apex-conversion-bandits");
  });

  test.afterAll(async () => {
    await srv?.stop();
  });

  test("enforces 401/SSRF/ASK gates and verifies DM variants, /lm split-test attribution, Watchdog probe + Auto-Heal, Upsell Ladders, Conversion Diagnostics & Training/Pitch sync", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const guards = attachFailFastGuards(page, {
      ignoreConsolePatterns: [/Blocked script execution in 'about:srcdoc'/],
    });

    try {
      // 1. All new Phase 10C protected endpoints MUST return HTTP 401 unauthenticated
      const unauthChecks: Array<{
        method: "GET" | "POST" | "PATCH";
        path: string;
        body?: Record<string, unknown>;
      }> = [
        { method: "GET", path: "/api/revenue/dm-triggers/t1/variants" },
        {
          method: "POST",
          path: "/api/revenue/dm-triggers/t1/variants",
          body: { label: "Var A", dmMessageBody: "Hey {handle}!" },
        },
        { method: "GET", path: "/api/revenue/lead-magnets/analytics" },
        {
          method: "PATCH",
          path: "/api/revenue/lead-magnets/lm1/split-test",
          body: { headlineVariantB: "Test B" },
        },
        { method: "GET", path: "/api/revenue/watchdog/probes" },
        { method: "POST", path: "/api/revenue/watchdog/probe", body: { dryRun: true } },
        { method: "POST", path: "/api/revenue/watchdog/auto-heal/link1", body: {} },
        { method: "GET", path: "/api/funnels/offer-ladders/events" },
        { method: "POST", path: "/api/funnels/offer-ladders/lad1/trigger-upsell", body: {} },
        { method: "GET", path: "/api/funnels/conversion-diagnostics" },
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

      // 2. Register owner + seed starter demo data + switch to Pro Studio (9)
      await registerOwnerViaUi(page, srv.baseUrl);
      await loadStarterDemoData(page);
      await page.getByRole("button", { name: /Pro Studio \(9\)/i }).click();

      // Store DM_WEBHOOK_SECRET in Encrypted Secrets Vault for webhook verification
      const vaultRes = await page.request.put(`${srv.baseUrl}/api/auth/vault`, {
        data: { keyName: "DM_WEBHOOK_SECRET", value: "dm-secret-10c-test" },
      });
      expect(vaultRes.ok()).toBe(true);

      // 3. Comment-to-DM Multi-Variant Contextual Bandit + /lm Split-Test
      await page
        .getByRole("button", { name: "Open Affiliates & Funnels workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /Autopilot & EV/i }).click();
      await page.getByRole("button", { name: /3\. DM Triggers & \/lm/i }).click();

      // Create a DM trigger via UI
      await page.getByPlaceholder("Keyword (KIT)").fill("APEX10C");
      await page.getByRole("button", { name: /Add Trigger/i }).click();
      await expect(page.getByText("APEX10C").first()).toBeVisible();

      // Add 2 DM variants via UI
      await page.getByPlaceholder("Variant Label").fill("Proof Script A");
      await page.getByRole("button", { name: /Add DM Variant/i }).click();
      await expect(page.getByText("Proof Script A").first()).toBeVisible();

      await page.getByPlaceholder("Variant Label").fill("Fast-Track Script B");
      await page.getByPlaceholder("Variant DM Reply Script ({handle})").fill("Yo {handle}, instant blueprint");
      await page.getByRole("button", { name: /Add DM Variant/i }).click();
      await expect(page.getByText("Fast-Track Script B").first()).toBeVisible();

      // Simulate via UI
      await page.getByPlaceholder(/Simulate comment/i).fill("Send me APEX10C please!");
      await page.getByRole("button", { name: "Simulate", exact: true }).click();
      await expect(page.getByText(/DM SENT:/i)).toBeVisible();

      // Signed DM Webhook with TikTok + GB + mobile context
      const webhookPayload = JSON.stringify({
        commentText: "Drop APEX10C",
        authorHandle: "@uk_buyer",
        platform: "TikTok",
        geoCountry: "GB",
        deviceType: "mobile",
      });
      const sig = crypto
        .createHmac("sha256", "dm-secret-10c-test")
        .update(webhookPayload)
        .digest("hex");
      const dmWebhookRes = await page.request.post(`${srv.baseUrl}/api/webhooks/dm-comment`, {
        data: JSON.parse(webhookPayload),
        headers: { "X-ClipStudio-Signature": `sha256=${sig}` },
      });
      expect(dmWebhookRes.status()).toBe(201);
      const dmWebhookJson = (await dmWebhookRes.json()) as {
        data: {
          matched: boolean;
          contextKey: string;
          selectedVariant: { id: string; label: string; exposures: number } | null;
        };
      };
      expect(dmWebhookJson.data.matched).toBe(true);
      expect(dmWebhookJson.data.contextKey).toBe("tiktok:GB:mobile");
      expect(dmWebhookJson.data.selectedVariant?.exposures).toBeGreaterThanOrEqual(1);

      // Attribute a conversion directly to the selected DM variant
      await page.getByRole("button", { name: "+Conv ($29)" }).first().click();
      await expect(page.getByText(/1 conv/i).first()).toBeVisible();

      // Generate a Lead Magnet + enable /lm Headline/CTA Split-Test + hit /lm/:slug & /lm/:slug/cta
      await page.getByPlaceholder("Title (optional auto-name)").fill("Apex 10C Conversion Kit");
      await page.getByRole("button", { name: /Generate \/lm/i }).click();
      await expect(page.getByText("Apex 10C Conversion Kit").first()).toBeVisible();

      await page.getByPlaceholder(/Variant B Headline/i).fill("2026 Verified Conversion Kit (Var B)");
      await page.getByRole("button", { name: /Save \/lm Split-Test/i }).click();
      await expect(page.getByText(/VARIANT B/i)).toBeVisible();

      const lmListRes = await page.request.get(`${srv.baseUrl}/api/revenue/lead-magnets`);
      const lmListJson = (await lmListRes.json()) as {
        data: { leadMagnets: Array<{ slug: string }> };
      };
      const lmSlug = lmListJson.data.leadMagnets[0].slug;

      const lmViewRes = await page.request.get(
        `${srv.baseUrl}/lm/${lmSlug}?platform=tiktok&variant=B`
      );
      expect(lmViewRes.status()).toBe(200);
      expect(await lmViewRes.text()).toContain("2026 Verified Conversion Kit (Var B)");

      const lmCtaRes = await page.request.get(
        `${srv.baseUrl}/lm/${lmSlug}/cta?variant=B&platform=tiktok`,
        { maxRedirects: 0 }
      );
      expect(lmCtaRes.status()).toBe(302);

      const lmAnalyticsRes = await page.request.get(`${srv.baseUrl}/api/revenue/lead-magnets/analytics`);
      expect(lmAnalyticsRes.ok()).toBe(true);
      const lmAnalyticsJson = (await lmAnalyticsRes.json()) as {
        data: { summary: { totalViews: number; totalCtaClicks: number } };
      };
      expect(lmAnalyticsJson.data.summary.totalViews).toBeGreaterThanOrEqual(1);
      expect(lmAnalyticsJson.data.summary.totalCtaClicks).toBeGreaterThanOrEqual(1);

      // 4. Watchdog SSRF Guard + Probe + ASK Gate + 1-Click Auto-Heal
      for (const unsafeUrl of [
        "http://127.0.0.1/admin",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.1/internal",
      ]) {
        const ssrfRes = await page.request.post(`${srv.baseUrl}/api/revenue/watchdog/probe`, {
          data: { customTargetUrl: unsafeUrl, dryRun: true },
        });
        expect(ssrfRes.status(), `SSRF URL ${unsafeUrl} must return 400`).toBe(400);
      }

      // Create a broken link (pointing to a paused offer) so Watchdog detects a real leak
      const brokenOfferRes = await page.request.post(`${srv.baseUrl}/api/affiliates/offers`, {
        data: {
          partnerName: "Paused Leak Partner",
          offerHook: "Paused offer for watchdog test",
          destinationUrl: "https://example.com/paused-offer",
          status: "paused",
          estEpcUsd: 0.5,
        },
      });
      const brokenOfferJson = (await brokenOfferRes.json()) as { data: { offer: { id: string } } };
      const brokenLinkRes = await page.request.post(`${srv.baseUrl}/api/affiliates/links`, {
        data: {
          slug: "leak-probe-test",
          label: "Leak Probe Link",
          defaultOfferId: brokenOfferJson.data.offer.id,
        },
      });
      const brokenLinkJson = (await brokenLinkRes.json()) as { data: { link: { id: string } } };

      // Verify autonomous auto-heal enforces ASK gate (HTTP 202 awaiting_approval)
      const askHealRes = await page.request.post(
        `${srv.baseUrl}/api/revenue/watchdog/auto-heal/${brokenLinkJson.data.link.id}`,
        { data: { entityType: "cloaked_link", autonomous: true } }
      );
      expect(askHealRes.status()).toBe(202);
      const askHealJson = (await askHealRes.json()) as {
        data: { status: string; approvalGate?: { id: string } };
      };
      expect(askHealJson.data.status).toBe("awaiting_approval");

      // Open Watchdog tab, run Dry-Run Probe, and click 1-Click Auto-Heal
      await page.getByRole("button", { name: /4\. Watchdog & Geo \/go/i }).click();
      await page.getByRole("button", { name: /Probe Destinations \(Dry-Run\)/i }).click();
      await expect(page.getByText(/broken_failover_ready/i).first()).toBeVisible();
      await page.getByRole("button", { name: /1-Click Auto-Heal/i }).first().click();
      await expect(page.getByText(/AUTO-HEALED/i).first()).toBeVisible();

      // 5. Offer Ladder Post-Purchase Upsell via Coupon Conversion -> Sandbox Inbox
      await page.getByRole("tab", { name: /Email & Sandbox/i }).click();
      await page.getByPlaceholder("Offer Ladder Name").fill("Phase 10C Full Upsell Ladder");
      await page.getByRole("button", { name: /Add Offer Ladder/i }).click();
      await expect(page.getByText("Phase 10C Full Upsell Ladder").first()).toBeVisible();

      const offersRes = await page.request.get(`${srv.baseUrl}/api/affiliates/offers`);
      const offersJson = (await offersRes.json()) as {
        data: { offers: Array<{ id: string }> };
      };
      const primaryOfferId = offersJson.data.offers[0].id;
      const couponRes = await page.request.post(`${srv.baseUrl}/api/affiliates/attributions/coupon`, {
        data: {
          offerId: primaryOfferId,
          couponCode: "APEX10C",
          amountUsd: 49,
          subscriberEmail: "upsell-buyer@clipstudio.test",
        },
      });
      expect(couponRes.status()).toBe(201);

      const eventsRes = await page.request.get(`${srv.baseUrl}/api/funnels/offer-ladders/events`);
      const eventsJson = (await eventsRes.json()) as {
        data: { events: Array<{ triggerEventType: string }> };
      };
      expect(eventsJson.data.events.some((e) => e.triggerEventType === "conversion_initial")).toBe(true);

      const inboxRes = await page.request.get(`${srv.baseUrl}/api/funnels/sandbox-inbox`);
      const inboxJson = (await inboxRes.json()) as {
        data: { deliveries: Array<{ subject: string | null }> };
      };
      expect(
        inboxJson.data.deliveries.some((d) => (d.subject || "").includes("[Post-Purchase Upsell]"))
      ).toBe(true);

      // 6. Workspace 6: Conversion Diagnostics Strip & Lead Magnet Lift Panel
      await page
        .getByRole("button", { name: "Open Split-Test & ROI Lab workspace", exact: true })
        .click();
      await expect(
        page.getByText(/End-to-End Conversion Funnel Diagnostics/i)
      ).toBeVisible();
      await expect(
        page.getByText(/Lead Magnet \(\/lm\) → \/go Split-Test & Conversion Lift/i)
      ).toBeVisible();

      // 7. Workspace 9: Training Center & Living Pitch Deck auto-sync for Phase-10C
      await page
        .getByRole("button", { name: "Open System, Backups & Academy workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /20-Ch Academy/i }).click();
      await page.getByRole("button", { name: "Interactive Training Center" }).click();
      await page.getByLabel("Filter by phase").selectOption("Phase-10C");
      await expect(
        page.getByText("Comment-to-DM & /lm Lead-Magnet Contextual Bandits")
      ).toBeVisible();
      await expect(
        page.getByText("Automated Watchdog Probe & 1-Click Auto-Heal Revenue Leak")
      ).toBeVisible();

      const pitchRes = await page.request.get(`${srv.baseUrl}/pitch`);
      expect(pitchRes.status()).toBe(200);
      const pitchHtml = await pitchRes.text();
      expect(pitchHtml).toContain("Completed Phases (1–10C)");
      expect(pitchHtml).toContain("Comment-to-DM &amp; /lm Lead-Magnet Contextual Bandits");

      // 8. Responsive overflow & broken-string check at 1440x900 & 1280x800
      for (const vp of [
        { width: 1440, height: 900 },
        { width: 1280, height: 800 },
      ]) {
        await page.setViewportSize(vp);
        await assertNoHorizontalOverflow(page, `Phase10C ${vp.width}x${vp.height}`);
        await assertNoBrokenStrings(page, `Phase10C ${vp.width}x${vp.height}`);
      }

      guards.assertZeroErrors("Spec 11 Apex Conversion & Bandits Deepening");
    } finally {
      guards.detach();
    }
  });
});
