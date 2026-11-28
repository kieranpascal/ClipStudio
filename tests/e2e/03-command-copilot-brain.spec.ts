import { expect, test } from "@playwright/test";
import {
  attachFailFastGuards,
  loadStarterDemoData,
  registerOwnerViaUi,
} from "./helpers/pageGuards";
import { startIsolatedTestServer, type IsolatedTestServer } from "./helpers/testServer";

test.describe("Spec 3 · Command Palette, Copilot Drawer, ASK Gates, SelfMem & 12-Stage Missions", () => {
  let srv: IsolatedTestServer;

  test.beforeAll(async () => {
    srv = await startIsolatedTestServer("spec3-copilot-brain");
  });

  test.afterAll(async () => {
    await srv?.stop();
  });

  test("drives Ctrl+K palette, Ctrl+J dynamic Copilot + ASK approval, SelfMem lineage & 12-stage mission", async ({
    page,
  }) => {
    const guards = attachFailFastGuards(page);

    try {
      await registerOwnerViaUi(page, srv.baseUrl);
      await loadStarterDemoData(page);
      await page.getByRole("button", { name: /Pro Studio \(9\)/i }).click();

      // 1. Ctrl+K Global Command Palette: search seeded entity + ArrowDown + Enter + Escape
      await page.keyboard.press("Control+k");
      const cmdDialog = page.getByRole("dialog", { name: /Global Command Palette/i });
      await expect(cmdDialog).toBeVisible();
      const searchInput = cmdDialog.getByLabel("Global entity and command search");
      await searchInput.fill("Descript Creator Pro");
      await expect(cmdDialog.getByText("OFFER", { exact: true })).toBeVisible();
      await expect(cmdDialog.getByText("Descript Creator Pro")).toBeVisible();
      await searchInput.press("Enter");
      await expect(cmdDialog).toBeHidden();
      await expect(page.getByText("Dual-Track Monetization, Bounties, /go & /lp Funnels")).toBeVisible();

      // Reopen Ctrl+K -> navigate workspace list with ArrowDown + Enter
      await page.keyboard.press("Control+k");
      await expect(cmdDialog).toBeVisible();
      await searchInput.fill("Workspace");
      await searchInput.press("ArrowDown");
      await searchInput.press("Enter");
      await expect(cmdDialog).toBeHidden();

      // Reopen and close with Escape
      await page.keyboard.press("Control+k");
      await expect(cmdDialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(cmdDialog).toBeHidden();

      // 2. Ctrl+J Copilot Drawer: Screen-Aware Context Pill + Adaptive Workspace Quick-Action Chips
      await page.keyboard.press("Control+j");
      const contextPill = page.getByTestId("copilot-context-pill");
      await expect(contextPill).toBeVisible();
      await expect(contextPill).toContainText("Affiliates");
      await expect(page.getByRole("button", { name: "Draft Bridge Page (AUTO)" })).toBeVisible();

      await page.getByRole("button", { name: "Open Content Studio workspace", exact: true }).click();
      await expect(contextPill).toContainText("Studio");
      await expect(page.getByRole("button", { name: "Grade Hook (AUTO)" })).toBeVisible();

      await page
        .getByRole("button", { name: "Open Split-Test & ROI Lab workspace", exact: true })
        .click();
      await expect(contextPill).toContainText("Split-Test");
      await expect(page.getByRole("button", { name: "Check Ready Winners (AUTO)" })).toBeVisible();

      // 3. Trigger ASK-gated tool in "Just Do It" mode -> inline Approve/Edit/Reject -> approve -> verify audit log
      await page.getByRole("button", { name: /Just Do It \(Autonomous\)/i }).click();
      await page.getByRole("button", { name: "Open Content Studio workspace", exact: true }).click();
      await page.getByRole("button", { name: "Open Affiliates & Funnels workspace", exact: true }).click();
      await page.getByRole("button", { name: "Publish Live /lp (ASK)" }).click();

      const approveBtn = page.getByRole("button", { name: /^Approve$/i }).first();
      await expect(approveBtn).toBeVisible();
      await expect(page.getByRole("button", { name: /^Edit$/i }).first()).toBeVisible();
      await expect(page.getByRole("button", { name: /^Reject$/i }).first()).toBeVisible();
      await approveBtn.click();
      await expect(page.getByText(/Resolved \(approved\)/i).first()).toBeVisible();

      const auditRes = await page.request.get(`${srv.baseUrl}/api/system/audit`);
      expect(auditRes.status()).toBe(200);
      const auditJson = (await auditRes.json()) as {
        data: { logs: Array<{ action: string; status: string }> };
      };
      expect(
        auditJson.data.logs.some((l) => l.status === "approved" || l.action.includes("approval"))
      ).toBe(true);

      // Close Copilot drawer to keep workspace clean for AI Brain tests
      await page.getByRole("button", { name: "Close Copilot drawer" }).click();

      // 4. AI Brain -> SelfMem Playbook: create rule -> promote -> replace -> Supersession Lineage Viewer
      await page
        .getByRole("button", { name: "Open AI Brain & Training workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /SelfMem Playbook/i }).click();

      const ruleText = "Lead every tech short with local vs cloud cost delta in first 2s";
      await page
        .getByPlaceholder("Add SelfMem rule (e.g. Open with proof frame in <2.5s)...")
        .fill(ruleText);
      await page.getByRole("button", { name: /Add Rule/i }).click();
      await expect(page.getByText(ruleText)).toBeVisible();

      const ruleSearch = page.getByPlaceholder("Search rules...");
      await ruleSearch.fill("local vs cloud cost delta");
      await expect(page.getByRole("button", { name: "Lineage" })).toHaveCount(1);
      await page.getByRole("button", { name: "Promote" }).click();
      await page.getByRole("button", { name: "Replace" }).click();

      const replacedText = "Lead every tech short with $0 vs cloud cost receipt in first 1.8s";
      const confirmReplaceBtn = page.getByRole("button", { name: "Confirm Replace" });
      await confirmReplaceBtn.locator("..").locator('input[type="text"]').fill(replacedText);
      await confirmReplaceBtn.click();
      await ruleSearch.fill("cost receipt");
      await expect(page.getByText(replacedText)).toBeVisible();
      await expect(page.getByRole("button", { name: "Lineage" })).toHaveCount(1);
      await page.getByRole("button", { name: "Lineage" }).click();
      const lineageDialog = page.getByRole("dialog", { name: /SelfMem Playbook Rule Lineage/i });
      await expect(lineageDialog).toBeVisible();
      await expect(lineageDialog.getByText(replacedText)).toBeVisible();
      await lineageDialog.getByRole("button", { name: /Close playbook lineage drawer/i }).click();

      // 5. Launch 12-Stage Mission -> verify pause at ASK gate -> resolve inline -> verify progression
      await page.getByRole("tab", { name: /12-Stage Missions/i }).click();
      await page.getByRole("button", { name: /Launch Mission/i }).click();
      await expect(page.getByText(/ASK GATE PAUSED/i)).toBeVisible();
      await page.getByRole("button", { name: /Approve & Execute Stage/i }).click();
      await expect(page.getByText(/Stage 2\/12/i)).toBeVisible();
      await expect(page.getByText(/clip=clip_/i)).toBeVisible();
      await page.getByRole("button", { name: /Run Until Gate/i }).click();
      await expect(page.getByRole("heading", { name: /Stage 9\/12/i })).toBeVisible();

      guards.assertZeroErrors("Spec 3 Command, Copilot & AI Brain");
    } finally {
      guards.detach();
    }
  });
});
