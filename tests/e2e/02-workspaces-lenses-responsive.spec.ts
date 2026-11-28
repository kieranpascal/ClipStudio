import { expect, test } from "@playwright/test";
import {
  assertNoBrokenStrings,
  assertNoHorizontalOverflow,
  attachFailFastGuards,
  loadStarterDemoData,
  registerOwnerViaUi,
} from "./helpers/pageGuards";
import { startIsolatedTestServer, type IsolatedTestServer } from "./helpers/testServer";

const WORKSPACE_SWEEP: Array<{ label: string; tabs: string[] }> = [
  {
    label: "Command Dashboard",
    tabs: ["Command", "Pipeline", "Money & Affiliates", "Split-Test Lab", "AI Brain"],
  },
  {
    label: "Research & Intel",
    tabs: [
      "Commander Deck",
      "Gap & Rival Radar + Format DNA",
      "Audience & Comments",
      "Trends & News",
      "Crawler Feeds",
    ],
  },
  {
    label: "Content Studio",
    tabs: [
      "Media Bin & QA",
      "9:16 Cut Studio",
      "4:5 Carousel Builder",
      "VOD Slicer",
      "Faceless & 10m+ Long-Form",
      "Templates & Asset Alignment",
    ],
  },
  {
    label: "Media & AI Lab",
    tabs: [
      "Asset Vault & Discovery",
      "Chat + Live Voice Producer",
      "Image & Video Gen",
      "Transcribe & Lyria Music",
    ],
  },
  {
    label: "Affiliates & Funnels",
    tabs: [
      "Dual-Track Vault",
      "EPC & LTV Leaderboard",
      "Clipping Bounties",
      "/go & Attribution",
      "Bridge Pages (/lp)",
      "Email & Sandbox",
      "Sponsors & Media Kit",
    ],
  },
  {
    label: "Split-Test & ROI Lab",
    tabs: [
      "Active Tests & Bandits",
      "Attribution Sankey",
      "Velocity & 90d Forecast",
      "24x7 Heatmap",
      "Sponsor Health & Clip ROI",
    ],
  },
  {
    label: "Publish & Fleet",
    tabs: [
      "Publish Queue & Calendar",
      "Flip-Direction Syndication",
      "12-Platform Expansion",
      "12-Locale Channel Fleet",
    ],
  },
  {
    label: "AI Brain & Training",
    tabs: [
      "12-Stage Missions",
      "SelfMem Playbook",
      "Training Studio & Swipe File",
      "Scheduled Learning & Brand Voice",
    ],
  },
  {
    label: "System, Backups & Academy",
    tabs: [
      "Compute & LM Studio",
      "Discord / Telegram / WhatsApp",
      "Backups & Markdown Export",
      "Security Vault & Audit Logs",
      "GitOps, MCP & VPS Pack",
      "20-Ch Academy & 61-Feature Atlas",
    ],
  },
];

test.describe("Spec 2 · 5 Dashboard Lenses, Live/Forecast, 9 Workspaces & Responsive Sweep", () => {
  let srv: IsolatedTestServer;

  test.beforeAll(async () => {
    srv = await startIsolatedTestServer("spec2-workspaces");
  });

  test.afterAll(async () => {
    await srv?.stop();
  });

  test("persists default lens & density, validates Live vs Forecast, sweeps all 9 workspaces & tabs at 1440x900 and 1280x800, and toggles theme", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const guards = attachFailFastGuards(page);

    try {
      await registerOwnerViaUi(page, srv.baseUrl);
      await loadStarterDemoData(page);

      // Switch through all 5 Dashboard Lenses
      const tabBar = page.getByRole("tablist").first();
      for (const lensName of [
        "Command",
        "Pipeline",
        "Money & Affiliates",
        "Split-Test Lab",
        "AI Brain",
      ]) {
        await tabBar.getByRole("tab", { name: new RegExp(`^${lensName}`) }).click();
        await assertNoBrokenStrings(page, `Lens:${lensName}`);
      }

      // Set Money & Affiliates as Default Lens + switch density to Compact -> reload -> verify persistence
      await tabBar.getByRole("tab", { name: /^Money & Affiliates/ }).click();
      await page.getByRole("button", { name: /Set as Default/i }).click();
      await expect(page.getByRole("button", { name: /Default Lens/i })).toBeVisible();

      const densityBtn = page.getByRole("button", { name: /Comfortable|Compact/i });
      await densityBtn.click();
      await expect(page.getByRole("button", { name: /Compact/i })).toBeVisible();

      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByText("DEFAULT LENS: MONEY")).toBeVisible();
      await expect(page.getByRole("button", { name: /Compact/i })).toBeVisible();

      // Reset default lens back to Command for clean sweep
      await page.getByRole("tablist").first().getByRole("tab", { name: /^Command/ }).click();
      await page.getByRole("button", { name: /Set as Default/i }).click();

      // Toggle Live Data vs Forecast Simulation
      await page.getByRole("button", { name: "Forecast Simulation" }).click();
      await expect(page.getByText(/Forecast Simulation/i).first()).toBeVisible();
      await expect(page.getByText(/MODE: FORECAST SIM/i)).toBeVisible();

      await page.getByRole("button", { name: "Live Data" }).click();
      await expect(page.getByText(/MODE: LIVE DATA/i)).toBeVisible();
      await expect(page.getByText(/simulated forecast/i)).toHaveCount(0);

      // Switch to Pro Studio (9 workspaces)
      await page.getByRole("button", { name: /Pro Studio \(9\)/i }).click();
      await expect(page.getByText("Workspaces (9/9)")).toBeVisible();

      // Sweep ALL 9 workspaces and EVERY sub-view tab at 1440x900 and 1280x800
      for (const vp of [
        { width: 1440, height: 900 },
        { width: 1280, height: 800 },
      ]) {
        await page.setViewportSize(vp);
        for (const ws of WORKSPACE_SWEEP) {
          await page
            .getByRole("button", { name: `Open ${ws.label} workspace`, exact: true })
            .click();

          const subTabList = page.getByRole("tablist").first();
          await expect(subTabList).toBeVisible();

          for (const tabLabel of ws.tabs) {
            await subTabList.getByRole("tab", { name: tabLabel }).click();
            await page.waitForTimeout(80);
            const ctx = `${vp.width}x${vp.height} ${ws.label} -> ${tabLabel}`;
            await assertNoHorizontalOverflow(page, ctx);
            await assertNoBrokenStrings(page, ctx);
          }
        }
      }

      // Toggle Dark / Light Broadcast Studio theme cleanly
      await page.setViewportSize({ width: 1440, height: 900 });
      const wasDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
      expect(wasDark).toBe(true);
      await page.getByRole("button", { name: "Toggle color theme" }).click();
      const isDarkAfterToggle = await page.evaluate(() =>
        document.documentElement.classList.contains("dark")
      );
      expect(isDarkAfterToggle).toBe(false);
      await assertNoHorizontalOverflow(page, "Light Theme 1440x900");

      await page.getByRole("button", { name: "Toggle color theme" }).click();
      const restoredDark = await page.evaluate(() =>
        document.documentElement.classList.contains("dark")
      );
      expect(restoredDark).toBe(true);

      guards.assertZeroErrors("Spec 2 Workspaces & Responsive");
    } finally {
      guards.detach();
    }
  });
});
