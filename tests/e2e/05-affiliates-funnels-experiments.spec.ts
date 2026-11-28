import { expect, test } from "@playwright/test";
import {
  attachFailFastGuards,
  loadStarterDemoData,
  registerOwnerViaUi,
} from "./helpers/pageGuards";
import { startIsolatedTestServer, type IsolatedTestServer } from "./helpers/testServer";

test.describe("Spec 5 · Affiliates, /lp Opt-In, Sandbox Drip, /go Tracking, Bandits & /mediakit", () => {
  let srv: IsolatedTestServer;

  test.beforeAll(async () => {
    srv = await startIsolatedTestServer("spec5-affiliates-funnels");
  });

  test.afterAll(async () => {
    await srv?.stop();
  });

  test("clones funnel stack, submits /lp opt-in + Post-Opt-In slot, checks Sandbox Day-0 drip + unsubscribe, tracks /go click, rebalances/promotes bandit & renders /mediakit", async ({
    page,
  }) => {
    const guards = attachFailFastGuards(page, {
      ignoreConsolePatterns: [/Blocked script execution in 'about:srcdoc'/],
    });

    try {
      await registerOwnerViaUi(page, srv.baseUrl);
      await loadStarterDemoData(page);
      await page.getByRole("button", { name: /Pro Studio \(9\)/i }).click();

      // 1. Affiliates & Funnels: Dual-Track Vault & EPC Leaderboard
      await page
        .getByRole("button", { name: "Open Affiliates & Funnels workspace", exact: true })
        .click();
      await expect(page.getByText("Descript Creator Pro")).toBeVisible();
      await page.getByRole("tab", { name: /EPC & LTV Leaderboard/i }).click();
      await expect(page.getByText("Descript Creator Pro")).toBeVisible();

      // 2. Bridge Pages (/lp) -> 1-Click Clone Funnel Stack
      await page.getByRole("tab", { name: /Bridge Pages \(\/lp\)/i }).click();
      await page.getByRole("button", { name: /Clone Stack/i }).first().click();
      await expect(page.getByText(/\/lp\/ai-clip-playbook-v2/i).first()).toBeVisible();

      await page.getByRole("tab", { name: /\/go & Attribution/i }).click();
      await expect(page.getByText(/\/go\/studio-kit-v2/i).first()).toBeVisible();

      // 3. Open live /lp/ai-clip-playbook in browser -> assert FTC/ASA disclosure + submit email -> assert Post-Opt-In slot
      await page.goto(`${srv.baseUrl}/lp/ai-clip-playbook`, { waitUntil: "domcontentloaded" });
      await expect(page.getByText(/FTC \/ UK ASA Disclosure:/i)).toBeVisible();
      await page.locator('input[name="firstName"]').fill("Alex");
      await page.locator('input[name="email"]').fill("e2e-lead@example.com");
      await page.locator("#submit-btn").click();

      await expect(page.locator("#post-optin")).toBeVisible();
      await expect(page.locator("#monetization-slot")).toBeVisible();
      await expect(page.locator("#monetization-slot")).toContainText(/BEEHIIV/i);

      // 4. Return to Affiliates -> Email & Sandbox -> assert Day-0 drip email + 1-click unsubscribe link
      await page.goto(srv.baseUrl, { waitUntil: "domcontentloaded" });
      await page
        .getByRole("button", { name: "Open Affiliates & Funnels workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /Email & Sandbox/i }).click();
      await expect(page.getByText(/SANDBOX MODE/i)).toBeVisible();
      await expect(page.getByText(/e2e-lead@example\.com/i).first()).toBeVisible();

      const iframeSrcDoc = await page
        .locator('iframe[title="Sandbox Email HTML Preview"]')
        .getAttribute("srcdoc");
      expect(iframeSrcDoc).toBeTruthy();
      expect(iframeSrcDoc!).toContain("/api/public/unsubscribe/");

      // 5. Hit live /go/studio-kit route (no external redirect follow) -> verify 302 + click attribution
      const goRes = await page.request.get(`${srv.baseUrl}/go/studio-kit`, {
        maxRedirects: 0,
      });
      expect(goRes.status()).toBe(302);

      // 6. Verify real click & opt-in appear live on Dashboard Lens 3 (Live Data) & Attribution Sankey
      await page.getByRole("button", { name: "Open Command Dashboard workspace", exact: true }).click();
      await page.getByRole("button", { name: "Live Data" }).click();
      await page.getByRole("tablist").first().getByRole("tab", { name: /^Money & Affiliates/ }).click();
      await expect(page.getByText("/go Link Clicks").first()).toBeVisible();
      await expect(page.getByText("1 (100%)")).toBeVisible();

      await page
        .getByRole("button", { name: "Open Split-Test & ROI Lab workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /Attribution Sankey/i }).click();
      await expect(page.getByText(/CLICKS & OPT-INS/i)).toBeVisible();
      await expect(page.getByText("1 / 1")).toBeVisible();

      // 7. In Experiments -> Active Tests & Bandits: Rebalance + Promote Winner to SelfMem
      await page.getByRole("tab", { name: /Active Tests & Bandits/i }).click();
      await page.getByRole("button", { name: /^Rebalance$/i }).first().click();
      await page.getByRole("button", { name: /Review & Promote Winner to SelfMem/i }).click();
      await expect(page.getByText(/Promoted \(pbr_/i).first()).toBeVisible();

      // 8. Open live /mediakit -> assert Rate Card renders cleanly & slider recalculates without NaN
      await page.goto(`${srv.baseUrl}/mediakit`, { waitUntil: "domcontentloaded" });
      await expect(page.getByText(/INTERACTIVE SPONSORSHIP RATE CARD/i)).toBeVisible();
      await expect(page.locator("#rc-single")).toContainText("$");
      await page.locator("#sl-usage").fill("50");
      await page.locator("#sl-usage").dispatchEvent("input");
      const usageText = await page.locator("#rc-usage").innerText();
      expect(usageText).toContain("$");
      expect(usageText).not.toContain("NaN");

      guards.assertZeroErrors("Spec 5 Affiliates, Funnels & MediaKit");
    } finally {
      guards.detach();
    }
  });
});
