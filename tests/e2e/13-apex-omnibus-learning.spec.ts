import { expect, test } from "@playwright/test";
import {
  assertNoBrokenStrings,
  assertNoHorizontalOverflow,
  attachFailFastGuards,
  loadStarterDemoData,
  registerOwnerViaUi,
} from "./helpers/pageGuards";
import { startIsolatedTestServer, type IsolatedTestServer } from "./helpers/testServer";

test.describe("Spec 13 · Phase 10E: Omni-Channel Bridge, 5-Modality Atomizer, Omnibus Bus & Living Learning", () => {
  let srv: IsolatedTestServer;

  test.beforeAll(async () => {
    srv = await startIsolatedTestServer("spec13-apex-omnibus-learning");
  });

  test.afterAll(async () => {
    await srv?.stop();
  });

  test("enforces 401/SSRF/ASK gates and verifies Provider Bridge, 5-Modality Atomizer, Podcast/Clips XML RSS, OPML + Convergence + Source ROI, Policy Radar, Briefings, Skill-Gap Coach & Academy/Pitch Sync", async ({
    page,
  }) => {
    test.setTimeout(200_000);
    const guards = attachFailFastGuards(page, {
      ignoreConsolePatterns: [/Blocked script execution in 'about:srcdoc'/],
    });

    try {
      // 1. All new Phase 10E endpoints MUST return HTTP 401 unauthenticated
      const unauthChecks: Array<{
        method: "GET" | "POST";
        path: string;
        body?: Record<string, unknown>;
      }> = [
        { method: "GET", path: "/api/distribution/providers" },
        { method: "POST", path: "/api/distribution/atomize/demo_clip_01", body: {} },
        { method: "GET", path: "/api/omnibus/sources" },
        { method: "GET", path: "/api/omnibus/clusters" },
        { method: "GET", path: "/api/omnibus/launch-radar" },
        { method: "GET", path: "/api/omnibus/source-roi" },
        { method: "GET", path: "/api/learning/policy-radar" },
        { method: "GET", path: "/api/learning/briefings" },
        { method: "GET", path: "/api/learning/skill-gaps" },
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

      // 3. Strict SSRF guard (127.0.0.1, 169.254.169.254, file://) MUST return 400
      for (const badUrl of [
        "http://127.0.0.1:8080/hook",
        "https://169.254.169.254/latest/meta-data",
        "file:///etc/passwd",
      ]) {
        const ssrfProvider = await page.request.post(`${srv.baseUrl}/api/distribution/providers`, {
          data: { providerType: "webhook", label: "Bad SSRF", baseUrl: badUrl },
        });
        expect(ssrfProvider.status(), `SSRF provider ${badUrl}`).toBe(400);

        const ssrfSource = await page.request.post(`${srv.baseUrl}/api/omnibus/sources`, {
          data: { name: "Bad RSS", connectorType: "custom_rss", urlOrQuery: badUrl },
        });
        expect(ssrfSource.status(), `SSRF source ${badUrl}`).toBe(400);

        const ssrfOpml = await page.request.post(`${srv.baseUrl}/api/omnibus/sources/import-opml`, {
          data: { opmlXml: `<opml><body><outline text="Bad" xmlUrl="${badUrl}"/></body></opml>` },
        });
        expect(ssrfOpml.status(), `SSRF OPML ${badUrl}`).toBe(400);

        const ssrfPolicy = await page.request.post(`${srv.baseUrl}/api/learning/policy-radar/scan`, {
          data: { dryRun: true, sourceUrl: badUrl },
        });
        expect(ssrfPolicy.status(), `SSRF policy ${badUrl}`).toBe(400);
      }

      // 4. Provider Bridge CRUD + Encrypted Vault + Dry-Run (200) vs ASK-Gated Live Dispatch (202)
      const secretToken = "sk_live_postiz_super_secret_token_9988";
      const createProvRes = await page.request.post(`${srv.baseUrl}/api/distribution/providers`, {
        data: {
          providerType: "postiz",
          label: "Postiz Agency Bridge",
          baseUrl: "https://api.postiz.example.com/public/v1",
          apiToken: secretToken,
        },
      });
      expect(createProvRes.status()).toBe(201);
      const createProvJson = (await createProvRes.json()) as {
        data: { provider: { id: string; hasVaultToken: boolean; maskedTokenPreview: string } };
      };
      const providerId = createProvJson.data.provider.id;
      expect(createProvJson.data.provider.hasVaultToken).toBe(true);
      expect(JSON.stringify(createProvJson)).not.toContain(secretToken);

      const testProvRes = await page.request.post(
        `${srv.baseUrl}/api/distribution/providers/${providerId}/test`,
        { data: { dryRun: true } }
      );
      expect(testProvRes.status()).toBe(200);

      const dryDispatchRes = await page.request.post(
        `${srv.baseUrl}/api/distribution/providers/${providerId}/dispatch`,
        { data: { clipId: "demo_clip_01", dryRun: true } }
      );
      expect(dryDispatchRes.status()).toBe(200);

      const liveDispatchRes = await page.request.post(
        `${srv.baseUrl}/api/distribution/providers/${providerId}/dispatch`,
        { data: { clipId: "demo_clip_01", dryRun: false } }
      );
      expect(liveDispatchRes.status()).toBe(202);
      const liveDispatchJson = (await liveDispatchRes.json()) as {
        data: { status: string; approveToken?: string; approvalGate?: { id: string } };
      };
      expect(liveDispatchJson.data.status).toBe("awaiting_approval");
      expect(liveDispatchJson.data.approveToken).toMatch(/^APR-/);

      // 5. 5-Modality Atomizer + Public XML-Escaped RSS 2.0 Feeds
      const xmlSpecialClipRes = await page.request.post(`${srv.baseUrl}/api/clips`, {
        data: {
          title: 'Clip <Script> & "Quotes" Breakdown',
          sourcePlatform: "YouTube Shorts",
          niche: "tech-ai",
          durationSec: 42,
        },
      });
      expect(xmlSpecialClipRes.status()).toBe(201);

      const atomizeRes = await page.request.post(
        `${srv.baseUrl}/api/distribution/atomize/demo_clip_01`,
        { data: { jurisdiction: "UK" } }
      );
      expect(atomizeRes.status()).toBe(200);
      const atomizeJson = (await atomizeRes.json()) as {
        data: {
          pack: {
            modalities: {
              shortFormVideo: Array<{ platform: string }>;
              carouselsAndDecks: Array<{ format: string }>;
              communityBroadcasts: Array<{ channel: string }>;
              searchAndSeo: { seoBlogArticle: { markdownBody: string } };
              audioMicroPodcast: { podcastFeedUrl: string };
            };
          };
        };
      };
      expect(atomizeJson.data.pack.modalities.shortFormVideo.length).toBe(12);
      expect(atomizeJson.data.pack.modalities.carouselsAndDecks.length).toBe(6);
      expect(atomizeJson.data.pack.modalities.communityBroadcasts.length).toBe(5);
      expect(atomizeJson.data.pack.modalities.searchAndSeo.seoBlogArticle.markdownBody).toContain("/lp/");
      expect(atomizeJson.data.pack.modalities.audioMicroPodcast.podcastFeedUrl).toBe("/feed/podcast.xml");

      // 6. Workspace 7 UI: 30+ Providers & Atomizer
      await page
        .getByRole("button", { name: "Open Publish & Fleet workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /30\+ Providers & Atomizer/i }).click();
      await expect(page.getByText("Postiz Agency Bridge")).toBeVisible();
      await page.getByRole("button", { name: /Atomize 5 Modalities/i }).click();
      await expect(page.getByText(/1\. Short Video \(12\)/i)).toBeVisible();

      // 7. Workspace 2 UI + API: OPML Bulk Import, Convergence, Launch Radar & Source ROI
      const opmlRes = await page.request.post(`${srv.baseUrl}/api/omnibus/sources/import-opml`, {
        data: {
          opmlXml:
            '<opml><body><outline text="Creator AI Feed" xmlUrl="https://feeds.example.com/creator-ai.xml" category="ai"/></body></opml>',
        },
      });
      expect(opmlRes.status()).toBe(201);

      await page
        .getByRole("button", { name: "Open Research & Intel workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /Data Bus & Convergence/i }).click();
      await page.getByRole("button", { name: /Run Ingest Cycle/i }).click();
      await expect(page.getByText("breakout_convergence").first()).toBeVisible();
      await expect(page.getByText("New SaaS & High-Commission Launch Radar")).toBeVisible();
      await page.getByRole("button", { name: /Add to Affiliate Vault & Spin Up Clip/i }).first().click();

      const roiRes = await page.request.get(`${srv.baseUrl}/api/omnibus/source-roi`);
      expect(roiRes.ok()).toBe(true);
      const roiJson = (await roiRes.json()) as {
        data: { totalSources: number; lowRoiCount: number; rows: Array<{ sourceId: string }> };
      };
      expect(roiJson.data.totalSources).toBeGreaterThanOrEqual(10);
      expect(roiJson.data.lowRoiCount).toBeGreaterThanOrEqual(1);

      await page.getByRole("button", { name: /Pause Low-ROI Sources/i }).click();

      // 8. Workspace 8 UI + API: Policy Radar (ASK Patch), Intelligence Briefings & Skill-Gap Coach
      await page
        .getByRole("button", { name: "Open AI Brain & Training workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /Policy Radar, Briefings & Coach/i }).click();
      await page.getByRole("button", { name: /Scan Policy Radar/i }).click();
      await expect(page.getByText(/YouTube Shorts >60s Content ID/i)).toBeVisible();

      // Verify ASK gate on compliance patch -> approve via Pocket CEO token -> applied_to_guard
      const patchGateRes = await page.request.post(
        `${srv.baseUrl}/api/learning/policy-radar/pol_yt_shorts_content_id_60s/apply-patch`,
        { data: {} }
      );
      expect(patchGateRes.status()).toBe(202);
      const patchGateJson = (await patchGateRes.json()) as {
        data: { status: string; approveToken: string };
      };
      expect(patchGateJson.data.status).toBe("awaiting_approval");

      const approvePatchRes = await page.request.post(
        `${srv.baseUrl}/api/system/remote/pocket-ceo/resolve-token`,
        { data: { tokenCode: patchGateJson.data.approveToken, decision: "approve" } }
      );
      expect(approvePatchRes.status()).toBe(200);

      const alertsAfterRes = await page.request.get(`${srv.baseUrl}/api/learning/policy-radar`);
      const alertsAfterJson = (await alertsAfterRes.json()) as {
        data: { alerts: Array<{ id: string; status: string }> };
      };
      expect(
        alertsAfterJson.data.alerts.find((a) => a.id === "pol_yt_shorts_content_id_60s")?.status
      ).toBe("applied_to_guard");

      // Generate Daily Intelligence Briefing (Markdown + $0 Audio WAV) & apply Skill-Gap Hypothesis
      await page.getByRole("button", { name: /Generate Briefing/i }).click();
      await expect(page.getByText(/Daily ClipStudio Intelligence Briefing/i).first()).toBeVisible();
      await page.getByRole("button", { name: /Add SelfMem Hypothesis/i }).click();

      // Public XML RSS Feeds must strictly XML-escape special chars & include briefing audio
      for (const feedPath of ["/feed/podcast.xml", "/feed/clips.xml"]) {
        const rssRes = await page.request.get(`${srv.baseUrl}${feedPath}`);
        expect(rssRes.status()).toBe(200);
        const xml = await rssRes.text();
        expect(xml).toContain("<rss version=\"2.0\"");
        expect(xml).toContain("&lt;Script&gt; &amp; &quot;Quotes&quot;");
        expect(xml).not.toContain("<Script>");
      }

      // 9. Workspace 9: Training Center & Living Pitch Deck Auto-Sync for Phase 10E + Policy/Briefings
      await page
        .getByRole("button", { name: "Open System, Backups & Academy workspace", exact: true })
        .click();
      await page.getByRole("tab", { name: /20-Ch Academy/i }).click();
      await page.getByRole("button", { name: "Interactive Training Center" }).click();
      await expect(page.getByText(/LIVE POLICY RADAR ALERTS/i)).toBeVisible();
      await expect(page.getByText(/LATEST INTELLIGENCE BRIEFING/i)).toBeVisible();

      await page.getByLabel("Filter by phase").selectOption("Phase-10E");
      await expect(page.getByText("30+ Platform Multi-Provider Distribution Bridge")).toBeVisible();
      await expect(
        page.getByText("5-Modality Content Atomizer & Public Podcast/Clip RSS Feeds")
      ).toBeVisible();

      const pitchRes = await page.request.get(`${srv.baseUrl}/pitch`);
      expect(pitchRes.status()).toBe(200);
      const pitchHtml = await pitchRes.text();
      expect(pitchHtml).toContain("Phase 10E · Omni-Channel 30+ Bridge");
      expect(pitchHtml).toContain("POLICY RADAR");
      expect(pitchHtml).toContain("LATEST BRIEFING");

      // 10. Responsive overflow & broken-string checks at 1440x900 & 1280x800
      for (const vp of [
        { width: 1440, height: 900 },
        { width: 1280, height: 800 },
      ]) {
        await page.setViewportSize(vp);
        await assertNoHorizontalOverflow(page, `Phase10E ${vp.width}x${vp.height}`);
        await assertNoBrokenStrings(page, `Phase10E ${vp.width}x${vp.height}`);
      }

      guards.assertZeroErrors("Spec 13 Phase 10E Omnibus & Living Learning");
    } finally {
      guards.detach();
    }
  });
});
