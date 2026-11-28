import { expect, test } from "@playwright/test";
import {
  attachFailFastGuards,
  loadStarterDemoData,
  registerOwnerViaUi,
} from "./helpers/pageGuards";
import { startIsolatedTestServer, type IsolatedTestServer } from "./helpers/testServer";

test.describe("Spec 6 · Media Lab, Publish & Fleet, Diagnostics, Backups, Exports & Academy Atlas", () => {
  let srv: IsolatedTestServer;

  test.beforeAll(async () => {
    srv = await startIsolatedTestServer("spec6-media-publish-system");
  });

  test.afterAll(async () => {
    await srv?.stop();
  });

  test("verifies Asset Vault, $0/ASK AI Lab, 12-Platform Expansion, Publish Queue Readiness, TopBar Diagnostics, VACUUM INTO, Markdown & CSV Exports, and 61-Feature Atlas", async ({
    page,
  }) => {
    const guards = attachFailFastGuards(page);

    try {
      await registerOwnerViaUi(page, srv.baseUrl);
      await loadStarterDemoData(page);
      await page.getByRole("button", { name: /Pro Studio \(9\)/i }).click();

      // 1. Media & AI Lab: Discover/save asset, $0 poster + WAV, paid cloud ASK gate
      await page.getByRole("button", { name: "Open Media & AI Lab workspace", exact: true }).click();
      await page.getByRole("button", { name: /^Discover$/i }).click();
      const saveAssetBtn = page.getByRole("button", { name: /^Save$/i }).first();
      await expect(saveAssetBtn).toBeVisible();
      await saveAssetBtn.click();
      await expect(page.getByText(/Saved to Asset Vault/i).first()).toBeVisible();

      await page.getByRole("tab", { name: /Image & Video Gen/i }).click();
      await page.getByRole("button", { name: /Generate \$0 Poster/i }).click();
      await expect(page.locator('img[alt="Generated poster preview"]')).toBeVisible();

      await page.getByLabel("Use Paid Cloud Image (ASK Gate)").check();
      await page.getByRole("button", { name: /Request Paid Image/i }).click();
      await expect(page.getByText(/ASK Gate .* pending/i).first()).toBeVisible();

      await page.getByRole("tab", { name: /Transcribe & Lyria Music/i }).click();
      await page.getByRole("button", { name: /Synthesize \$0 WAV/i }).click();
      await expect(page.getByText(/Music Bed Synthesized/i).first()).toBeVisible();

      // 2. Publish & Fleet: 12-Platform Expansion + Publish Queue compliance & Readiness Drawer
      await page.getByRole("button", { name: "Open Publish & Fleet workspace", exact: true }).click();
      await page.getByRole("tab", { name: /12-Platform Expansion/i }).click();
      await page.getByRole("button", { name: /Expand 12 Platforms/i }).click();
      await expect(page.getByRole("button", { name: /Copy Pack/i })).toHaveCount(12);

      await page.getByRole("tab", { name: /Publish Queue & Calendar/i }).click();
      await expect(page.getByText(/\/100/).first()).toBeVisible();
      await page.getByRole("button", { name: /^Readiness$/i }).first().click();
      await expect(
        page.getByRole("dialog", { name: /Pre-Publish Funnel and Compliance Readiness/i })
      ).toBeVisible();
      await page.keyboard.press("Escape");

      // 3. System & Backups: TopBar Live Diagnostics Strip + VACUUM INTO + Markdown Export
      await page
        .getByRole("button", { name: "Open System, Backups & Academy workspace", exact: true })
        .click();
      await expect(page.getByText(/WAL \d+/i).first()).toBeVisible();
      await expect(page.getByRole("button", { name: /Pending ASK approvals/i })).toBeVisible();

      await page.getByRole("tab", { name: /Backups & Markdown Export/i }).click();
      await page.getByRole("button", { name: /Create Atomic Snapshot/i }).click();
      await expect(page.getByText(/Verified Snapshot Created/i).first()).toBeVisible();
      await expect(page.getByText("local_sqlite").first()).toBeVisible();

      await page.getByRole("button", { name: /Export Markdown ZIP/i }).click();
      await expect(page.getByText(/Exported \d+ Markdown Knowledge Files/i).first()).toBeVisible();
      await expect(page.getByText("markdown_export").first()).toBeVisible();

      // 4. Security Vault & Audit Logs -> trigger CSV Data Portability download
      await page.getByRole("tab", { name: /Security Vault & Audit Logs/i }).click();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("group", { name: "Export Audit Logs" }).getByRole("button", { name: "CSV" }).click(),
      ]);
      expect(download.suggestedFilename()).toMatch(/audit_logs.*\.csv$/i);

      // 5. 20-Chapter V2 Academy & 61-Feature Atlas
      await page.getByRole("tab", { name: /20-Ch Academy & 61-Feature Atlas/i }).click();
      await expect(page.getByText(/ClipStudio V2 Training Academy/i)).toBeVisible();
      await page.getByRole("button", { name: /All \d+ Features/i }).click();
      await expect(page.getByText("f01")).toBeVisible();
      await page.getByPlaceholder("Search chapter or f01-f61...").fill("f61");
      await expect(page.getByText("Interactive Remote Slash-Command Console")).toBeVisible();
      await page.getByPlaceholder("Search chapter or f01-f61...").fill("v2-08");
      await expect(page.getByText(/Anti-Frustration FFmpeg/i)).toBeVisible();

      guards.assertZeroErrors("Spec 6 Media, Publish, System & Academy");
    } finally {
      guards.detach();
    }
  });
});
