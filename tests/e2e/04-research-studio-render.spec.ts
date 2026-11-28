import { expect, test } from "@playwright/test";
import {
  attachFailFastGuards,
  loadStarterDemoData,
  registerOwnerViaUi,
} from "./helpers/pageGuards";
import { startIsolatedTestServer, type IsolatedTestServer } from "./helpers/testServer";

test.describe("Spec 4 · Research Hub, Cut Studio, Compliance, Forking, Carousels & Local FFmpeg Render", () => {
  let srv: IsolatedTestServer;

  test.beforeAll(async () => {
    srv = await startIsolatedTestServer("spec4-research-studio");
  });

  test.afterAll(async () => {
    await srv?.stop();
  });

  test("executes Deep Scan, Counter-Clip, Format DNA -> Mission, Studio Batch, Hook Grader, Undo/Redo, Fork Diff, Carousel & FFmpeg Stream", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const guards = attachFailFastGuards(page);

    try {
      await registerOwnerViaUi(page, srv.baseUrl);
      await loadStarterDemoData(page);
      await page.getByRole("button", { name: /Pro Studio \(9\)/i }).click();

      // 1. Research Hub: Deep Scan
      await page.getByRole("button", { name: "Open Research & Intel workspace", exact: true }).click();
      await page.getByRole("button", { name: /Run Deep Scan/i }).click();
      await expect(page.getByText(/Deep Scan persisted/i).first()).toBeVisible();

      // 2. Gap & Rival Radar -> Counter-Clip (verify non-undefined hookMechanic & jump to Studio)
      await page.getByRole("tab", { name: /Gap & Rival Radar/i }).click();
      await page
        .getByPlaceholder("Rival video title or viral hook...")
        .fill("Why 90% of Shorts Die at Second 2");
      await page
        .getByPlaceholder("Rival opening 10s transcript or pacing notes...")
        .fill("Slow 4s intro before showing the actual editor timeline.");
      await page.getByRole("button", { name: /Build Counter-Clip/i }).click();

      await expect(page.getByText(/Hook Mechanic:/i).first()).toBeVisible();
      const hookToastText = await page.getByText(/Hook Mechanic:/i).first().innerText();
      expect(hookToastText).not.toContain("undefined");
      await expect(page.getByText("Modular Broadcast Production Studio")).toBeVisible();
      await expect(page.getByRole("button", { name: /Fork & Diff Variants/i })).toBeVisible();

      // 3. Return to Research -> Format DNA Cloner -> Save DNA to SelfMem -> Launch 12-Stage Mission From Here
      await page.getByRole("button", { name: "Open Research & Intel workspace", exact: true }).click();
      await page.getByRole("tab", { name: /Gap & Rival Radar/i }).click();
      await page.getByRole("button", { name: "Load Sample URL" }).click();
      await page.getByRole("button", { name: "Extract Format DNA" }).click();
      await expect(page.getByRole("button", { name: /Save DNA to SelfMem Playbook/i })).toBeVisible();
      await page.getByRole("button", { name: /Save DNA to SelfMem Playbook/i }).click();
      await expect(page.getByText(/Saved DNA to SelfMem Playbook/i).first()).toBeVisible();

      await page.getByRole("button", { name: /Launch Mission/i }).first().click();
      await expect(page.getByText(/PRE-FILLED FROM:/i)).toBeVisible();

      // 4. Content Studio: Media Bin Batch Operations
      await page.getByRole("button", { name: "Open Content Studio workspace", exact: true }).click();
      await page.getByRole("tab", { name: /Media Bin & QA/i }).click();
      await page.getByLabel("Select all filtered clips").check();
      await page.getByLabel("Bulk tags to assign").fill("e2e-batch, high-hold");
      await page.getByRole("button", { name: /^Tag$/i }).click();
      await expect(page.getByText(/BATCH ASSIGN_TAGS/i)).toBeVisible();
      await page.getByLabel("Select all filtered clips").uncheck();

      // 5. Cut Studio: Hook Grader (non-zero score), Undo/Redo, #ad Disclosure, Fork & Diff Variants
      await page.getByRole("tab", { name: /9:16 Cut Studio/i }).click();
      await page.getByRole("button", { name: /Grade Hook/i }).click();
      await expect(page.getByText(/Hook Graded:/i).first()).toBeVisible();
      const scoreText = await page.getByText(/Score: \d+\/100/).first().innerText();
      expect(scoreText).not.toContain("0/100");
      expect(scoreText).not.toContain("undefined");

      // Push an undoable draft change via Trial Reel Hook -> Apply Banner -> Undo -> Redo
      await page.getByRole("button", { name: /Generate 3 Hooks/i }).click();
      const applyBannerBtn = page.getByRole("button", { name: /Apply Banner to Program Stage/i }).first();
      await expect(applyBannerBtn).toBeVisible();
      await applyBannerBtn.click();

      const undoBtn = page.locator('button[title^="Undo ("]');
      const redoBtn = page.locator('button[title^="Redo ("]');
      await expect(undoBtn).toBeEnabled();
      await undoBtn.click();
      await expect(redoBtn).toBeEnabled();
      await redoBtn.click();

      // Toggle Compliance Pre-Flight #ad disclosure
      await page.getByRole("button", { name: /\+1-Click #ad Disclosure/i }).click();
      await expect(page.getByText(/UK #ad Disclosure Applied/i).first()).toBeVisible();

      // Fork Clip Variant & side-by-side diff
      await page.getByRole("button", { name: /Fork & Diff Variants/i }).click();
      const diffDialog = page.getByRole("dialog", { name: /Clip Fork and Variant Diff Comparison/i });
      await expect(diffDialog).toBeVisible();
      await diffDialog
        .getByPlaceholder("New 0–3s hook banner text...")
        .fill("STOP WASTING 4 HOURS EDITING");
      await diffDialog.getByRole("button", { name: /Fork Clip/i }).click();
      await expect(diffDialog.getByText("STOP WASTING 4 HOURS EDITING")).toBeVisible();
      await diffDialog.getByRole("button", { name: "Close variant diff drawer" }).click();

      // 6. Carousel Studio: generate & export 4:5 slides
      await page.getByRole("tab", { name: /4:5 Carousel Builder/i }).click();
      await page
        .getByPlaceholder(/Carousel topic/i)
        .fill("5-Step Local FFmpeg Hook Workflow");
      await page.getByRole("button", { name: /Generate/i }).click();
      await expect(page.getByText(/Generated \d+-Slide 4:5 Carousel/i).first()).toBeVisible();
      await page.getByRole("button", { name: /Export/i }).first().click();
      await expect(page.getByText(/Exported|ZIP|carousel/i).first()).toBeVisible();

      // 7. Queue a real local FFmpeg render job (Fast Draft Proxy) & verify completion + playback stream
      await page.getByRole("tab", { name: /9:16 Cut Studio/i }).click();
      await page.getByLabel("Render profile").selectOption("fast_draft_proxy");
      await page.getByRole("button", { name: /Render Full MP4 \(Local FFmpeg\)/i }).click();

      await expect(page.getByText(/ffprobe Verified:/i)).toBeVisible({ timeout: 45_000 });
      await expect(page.getByText(/Audio Muxed/i)).toBeVisible();

      const streamToggle = page.getByRole("button", { name: /Stream Rendered MP4/i });
      await expect(streamToggle).toBeVisible();
      await streamToggle.click();

      const videoEl = page.locator("video");
      await expect(videoEl).toBeVisible();
      const videoSrc = await videoEl.getAttribute("src");
      expect(videoSrc).toMatch(/^\/api\/studio\/media\/.+\/stream$/);

      const rangeResp = await page.request.get(`${srv.baseUrl}${videoSrc}`, {
        headers: { Range: "bytes=0-1023" },
      });
      expect(rangeResp.status()).toBe(206);

      guards.assertZeroErrors("Spec 4 Research, Studio & FFmpeg");
    } finally {
      guards.detach();
    }
  });
});
