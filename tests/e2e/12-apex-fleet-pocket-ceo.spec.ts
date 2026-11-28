import { expect, test } from "@playwright/test";
import {
  assertNoBrokenStrings,
  assertNoHorizontalOverflow,
  attachFailFastGuards,
  loadStarterDemoData,
  registerOwnerViaUi,
} from "./helpers/pageGuards";
import { startIsolatedTestServer, type IsolatedTestServer } from "./helpers/testServer";

test.describe("Spec 12 · Phase 10D: Fleet Arbitrage, Wave Cascade Automation, Margin Ledger & Pocket CEO", () => {
  let srv: IsolatedTestServer;

  test.beforeAll(async () => {
    srv = await startIsolatedTestServer("spec12-apex-fleet-pocket-ceo");
  });

  test.afterAll(async () => {
    await srv?.stop();
  });

  test("enforces 401/ASK/replay guards and verifies Wave Cascade Tick, Sentinel Auto-Throttle, Geo-Arbitrage Fleet, Pocket CEO APR Tokens, Net Margin Ledger & Training/Pitch Sync", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const guards = attachFailFastGuards(page, {
      ignoreConsolePatterns: [/Blocked script execution in 'about:srcdoc'/],
    });

    try {
      // 1. All Phase 10D endpoints MUST return HTTP 401 unauthenticated
      const unauthChecks: Array<{
        method: "GET" | "POST";
        path: string;
        body?: Record<string, unknown>;
      }> = [
        { method: "GET", path: "/api/distribution/geo-fleet" },
        {
          method: "POST",
          path: "/api/distribution/geo-fleet/deploy",
          body: { sourceClipId: "c1", targetLocale: "DE" },
        },
        { method: "POST", path: "/api/distribution/cascades/tick", body: {} },
        { method: "POST", path: "/api/distribution/sentinel/scan", body: {} },
        { method: "GET", path: "/api/distribution/automation/status" },
        { method: "GET", path: "/api/system/remote/pocket-ceo/tokens" },
        {
          method: "POST",
          path: "/api/system/remote/pocket-ceo/resolve-token",
          body: { tokenCode: "APR-000000", decision: "approve" },
        },
        {
          method: "POST",
          path: "/api/system/remote/ops-digest/dispatch",
          body: { provider: "discord", dryRun: true },
        },
        { method: "GET", path: "/api/system/compute/net-margin-ledger" },
      ];
      for (const chk of unauthChecks) {
        const res =
          chk.method === "GET"
            ? await page.request.get(`${srv.baseUrl}${chk.path}`)
            : await page.request.post(`${srv.baseUrl}${chk.path}`, { data: chk.body });
        expect(res.status(), `Unauth ${chk.method} ${chk.path} must return 401`).toBe(401);
      }

      // 2. Register owner + seed starter demo data + switch to Pro Studio (9)
      await registerOwnerViaUi(page, srv.baseUrl);
      await loadStarterDemoData(page);
      await page.getByRole("button", { name: /Pro Studio \(9\)/i }).click();

      // 3. Wave Cascade Tick honoring server-side ASK gate
      const draftCascadeRes = await page.request.post(`${srv.baseUrl}/api/distribution/cascades`, {
        data: { clipId: "demo_clip_01", livePublish: false },
      });
      expect(draftCascadeRes.status()).toBe(201);
      const draftCascadeJson = (await draftCascadeRes.json()) as {
        data: { cascade: { id: string } };
      };
      const cascadeId = draftCascadeJson.data.cascade.id;

      const tickRes = await page.request.post(`${srv.baseUrl}/api/distribution/cascades/tick`, {
        data: {
          cascadeId,
          forceEvaluate: true,
          requestLivePublish: true,
          observedVelocityScore: 84,
        },
      });
      expect(tickRes.status()).toBe(202);
      const tickJson = (await tickRes.json()) as {
        data: {
          preparedCount: number;
          awaitingApprovalCount: number;
          results: Array<{ outcome: string; uniquenessProfile?: string; approvalGateId?: string }>;
        };
      };
      expect(tickJson.data.preparedCount).toBeGreaterThanOrEqual(1);
      expect(tickJson.data.awaitingApprovalCount).toBeGreaterThanOrEqual(1);
      expect(tickJson.data.results[0]?.outcome).toBe("prepared_awaiting_approval");
      expect(tickJson.data.results[0]?.approvalGateId).toBeTruthy();

      // 4. Geo-Arbitrage Fleet UI deployment + ASK gate check
      await page
        .getByRole("button", { name: "Open Publish & Fleet workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /Flip-Direction Syndication/i }).click();
      await expect(page.getByText(/AUTO-TICK/i)).toBeVisible();

      await page.getByRole("tab", { name: /12-Locale Channel Fleet/i }).click();
      await expect(page.getByText("Cross-Language Geo-Arbitrage Fleet Deployer")).toBeVisible();
      await page.getByLabel("Geo-fleet target locale").selectOption("DE");
      await page.getByRole("button", { name: /Stage Geo-Fleet Clone/i }).click();
      await expect(page.getByText(/DE · \$11\.40 CPM/i).first()).toBeVisible();

      const geoListRes = await page.request.get(`${srv.baseUrl}/api/distribution/geo-fleet`);
      expect(geoListRes.ok()).toBe(true);
      const geoListJson = (await geoListRes.json()) as {
        data: {
          deployments: Array<{
            targetLocale: string;
            fleetChannelId: string;
            waveCascadeId: string | null;
          }>;
        };
      };
      const deDeployment = geoListJson.data.deployments.find((d) => d.targetLocale === "DE");
      expect(deDeployment).toBeTruthy();
      expect(deDeployment?.waveCascadeId).toBeTruthy();

      // Live geo-fleet deployment MUST pause at ASK gate (HTTP 202)
      const liveGeoRes = await page.request.post(`${srv.baseUrl}/api/distribution/geo-fleet/deploy`, {
        data: { sourceClipId: "demo_clip_01", targetLocale: "FR", livePublish: true },
      });
      expect(liveGeoRes.status()).toBe(202);
      const liveGeoJson = (await liveGeoRes.json()) as {
        data: { status: string; deployment: { status: string }; approvalGate?: { id: string } };
      };
      expect(liveGeoJson.data.status).toBe("awaiting_approval");
      expect(liveGeoJson.data.deployment.status).toBe("awaiting_approval");

      // 5. Sentinel Auto-Throttle protecting degraded channel & pausing its cascade
      const scanRes = await page.request.post(`${srv.baseUrl}/api/distribution/sentinel/scan`, {
        data: {
          channelId: deDeployment!.fleetChannelId,
          simulatedLatestViews: 40,
        },
      });
      expect(scanRes.ok()).toBe(true);
      const scanJson = (await scanRes.json()) as {
        data: {
          throttledChannelIds: string[];
          pausedCascadeIds: string[];
          report: { snapshots: Array<{ channelId: string; status: string; autoThrottleFactor: number }> };
        };
      };
      expect(scanJson.data.throttledChannelIds).toContain(deDeployment!.fleetChannelId);
      const snap = scanJson.data.report.snapshots.find(
        (s) => s.channelId === deDeployment!.fleetChannelId
      );
      expect(snap?.status).toBe("throttled_sentinel");
      expect(snap?.autoThrottleFactor).toBe(0.5);

      const blockedTickRes = await page.request.post(`${srv.baseUrl}/api/distribution/cascades/tick`, {
        data: {
          cascadeId: deDeployment!.waveCascadeId,
          forceEvaluate: true,
          requestLivePublish: true,
        },
      });
      expect(blockedTickRes.status()).toBe(200);
      const blockedTickJson = (await blockedTickRes.json()) as {
        data: { pausedBySentinelCount: number; results: Array<{ outcome: string }> };
      };
      expect(blockedTickJson.data.pausedBySentinelCount).toBeGreaterThanOrEqual(1);
      expect(blockedTickJson.data.results[0]?.outcome).toBe("paused_by_sentinel");

      // 6. Pocket CEO APR-... token issuance, live resolution, replay rejection (409) & Ops Digest
      const ceoAskRes = await page.request.post(`${srv.baseUrl}/api/system/remote/pocket-ceo`, {
        data: { instruction: "publish live clip via wave cascade", platform: "discord" },
      });
      expect(ceoAskRes.status()).toBe(202);
      const ceoAskJson = (await ceoAskRes.json()) as {
        data: { actions: Array<{ approveToken?: string; approvalGateId?: string }> };
      };
      const aprToken = ceoAskJson.data.actions.find((a) => Boolean(a.approveToken))?.approveToken;
      expect(aprToken).toMatch(/^APR-/);

      const tokensRes = await page.request.get(`${srv.baseUrl}/api/system/remote/pocket-ceo/tokens`);
      expect(tokensRes.ok()).toBe(true);
      const tokensJson = (await tokensRes.json()) as {
        data: { tokens: Array<{ tokenCode: string; status: string }> };
      };
      expect(
        tokensJson.data.tokens.some((t) => t.tokenCode === aprToken && t.status === "pending")
      ).toBe(true);

      const resolveRes = await page.request.post(
        `${srv.baseUrl}/api/system/remote/pocket-ceo/resolve-token`,
        { data: { tokenCode: aprToken, decision: "approve" } }
      );
      expect(resolveRes.status()).toBe(200);
      const resolveJson = (await resolveRes.json()) as {
        data: { token: { status: string }; gate: { status: string } };
      };
      expect(resolveJson.data.token.status).toBe("approved");
      expect(resolveJson.data.gate.status).toBe("approved");

      // Replay MUST be rejected with HTTP 409
      const replayRes = await page.request.post(
        `${srv.baseUrl}/api/system/remote/pocket-ceo/resolve-token`,
        { data: { tokenCode: aprToken, decision: "approve" } }
      );
      expect(replayRes.status()).toBe(409);

      // 7. Real SQLite Net Profit Margin Ledger + Workspace 9 UI verification
      const couponRes = await page.request.post(`${srv.baseUrl}/api/affiliates/attributions/coupon`, {
        data: {
          offerId: "demo_offer_rec_01",
          clipId: "demo_clip_01",
          couponCode: "APEX10D",
          amountUsd: 85,
          subscriberEmail: "margin10d@clipstudio.test",
        },
      });
      expect(couponRes.status()).toBe(201);

      await page.request.post(`${srv.baseUrl}/api/system/compute/route-preview`, {
        data: {
          requestedTier: "cloud-flagship",
          estimatedEvUsd: 20,
          taskKind: "exploratory",
          logDecision: true,
        },
      });

      const ledgerRes = await page.request.get(
        `${srv.baseUrl}/api/system/compute/net-margin-ledger?days=30`
      );
      expect(ledgerRes.ok()).toBe(true);
      const ledgerJson = (await ledgerRes.json()) as {
        data: {
          isRealSqliteData: boolean;
          summary: {
            totalRealRevenueUsd: number;
            roiThrottlerSavingsUsd: number;
            throttledLocalDecisionsCount: number;
          };
        };
      };
      expect(ledgerJson.data.isRealSqliteData).toBe(true);
      expect(ledgerJson.data.summary.totalRealRevenueUsd).toBeGreaterThanOrEqual(85);
      expect(ledgerJson.data.summary.throttledLocalDecisionsCount).toBeGreaterThanOrEqual(1);

      await page
        .getByRole("button", { name: "Open System, Backups & Academy workspace", exact: true })
        .click();
      await expect(
        page.getByText("Per-Clip & Per-Mission Net Profit Margin Ledger (Live SQLite Math)")
      ).toBeVisible();
      await expect(page.getByRole("main").getByText(/\$85\.00/).first()).toBeVisible();

      await page.getByRole("tab", { name: /Discord \/ Telegram \/ WhatsApp/i }).click();
      await expect(
        page.getByText("Pocket CEO 1-Tap Token Resolver & Ops Sentinel Digest Dispatch")
      ).toBeVisible();
      await expect(page.getByText(aprToken!).first()).toBeVisible();
      await page.getByRole("button", { name: /Dispatch Ops Digest \(Dry-Run\)/i }).click();
      await expect(page.getByText(/\[ClipStudio V2 Ops Digest/i)).toBeVisible();

      // 8. Training Center & Living Pitch Deck auto-sync for Phase-10D
      await page.getByRole("tab", { name: /20-Ch Academy/i }).click();
      await page.getByRole("button", { name: "Interactive Training Center" }).click();
      await page.getByLabel("Filter by phase").selectOption("Phase-10D");
      await expect(
        page.getByText("Automated Wave Cascade & Shadowban Sentinel Scheduler Jobs")
      ).toBeVisible();
      await expect(
        page.getByText("Cross-Language Geo-Arbitrage Fleet Pipeline")
      ).toBeVisible();
      await expect(
        page.getByText("Live Pocket CEO 1-Tap Token Approval Loop & Ops Digest")
      ).toBeVisible();
      await expect(
        page.getByText("Per-Clip & Per-Mission Net Profit Margin Ledger")
      ).toBeVisible();

      const pitchRes = await page.request.get(`${srv.baseUrl}/pitch`);
      expect(pitchRes.status()).toBe(200);
      const pitchHtml = await pitchRes.text();
      expect(pitchHtml).toContain("Completed Phases (1–10C)");
      expect(pitchHtml).toContain("Cross-Language Geo-Arbitrage Fleet Pipeline");
      expect(pitchHtml).toContain("Per-Clip &amp; Per-Mission Net Profit Margin Ledger");

      // 9. Responsive overflow & broken-string checks at 1440x900 & 1280x800
      for (const vp of [
        { width: 1440, height: 900 },
        { width: 1280, height: 800 },
      ]) {
        await page.setViewportSize(vp);
        await assertNoHorizontalOverflow(page, `Phase10D ${vp.width}x${vp.height}`);
        await assertNoBrokenStrings(page, `Phase10D ${vp.width}x${vp.height}`);
      }

      guards.assertZeroErrors("Spec 12 Phase 10D Fleet Arbitrage & Pocket CEO");
    } finally {
      guards.detach();
    }
  });
});
