import { expect, test } from "@playwright/test";
import { attachFailFastGuards } from "./helpers/pageGuards";
import { startIsolatedTestServer, type IsolatedTestServer } from "./helpers/testServer";

test.describe("Spec 1 · Auth, Persistent Sessions & AES-256-GCM Secrets Vault", () => {
  let srv: IsolatedTestServer;

  test.beforeAll(async () => {
    srv = await startIsolatedTestServer("spec1-auth-vault");
  });

  test.afterAll(async () => {
    await srv?.stop();
  });

  test("enforces 401 unauth, registration, wrong-password rejection, reload persistence, masked vault & logout", async ({
    page,
  }) => {
    const guards = attachFailFastGuards(page, {
      ignoreConsolePatterns: [/status of 401 \(Unauthorized\)/],
    });

    try {
      // 1. Unauthenticated protected API must return 401
      const unauthClips = await page.request.get(`${srv.baseUrl}/api/clips`);
      expect(unauthClips.status()).toBe(401);
      const unauthDash = await page.request.get(`${srv.baseUrl}/api/dashboard/summary?mode=live`);
      expect(unauthDash.status()).toBe(401);

      // 2. Unauthenticated browser load shows AuthModal + Studio Lock cleanly
      await page.goto(srv.baseUrl, { waitUntil: "domcontentloaded" });
      const authDialog = page.getByRole("dialog", { name: /Authentication/i });
      await expect(authDialog).toBeVisible();
      await expect(page.getByText("ClipStudio V2 Studio Lock")).toBeVisible();

      // 3. Register owner account -> redirects/unlocks into Command Dashboard
      const email = "owner@clipstudio.test";
      const password = "ClipStudio!2026";
      await authDialog.getByPlaceholder("Kieran").fill("Test Director");
      await authDialog.getByPlaceholder("owner@clipstudio.local").fill(email);
      await authDialog.locator('input[type="password"]').fill(password);
      await authDialog.getByRole("button", { name: /Create Owner Session/i }).click();

      await expect(authDialog).toBeHidden();
      await expect(page.getByText("5-Lens Studio Command")).toBeVisible();
      await expect(page.getByRole("button", { name: "Account and session tokens" })).toContainText(
        "Test Director"
      );

      // 4. Reload persists valid SQLite-backed session
      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByText("5-Lens Studio Command")).toBeVisible();
      await expect(page.getByRole("button", { name: "Account and session tokens" })).toContainText(
        "Test Director"
      );

      // 5. Open Secrets Vault -> save a test API key -> reload -> verify ONLY masked preview renders
      const secretPlaintext = "sk-e2e-never-expose-plaintext-987654";
      await page.getByRole("button", { name: "Open Encrypted Secrets Vault" }).click();
      const vaultDialog = page.getByRole("dialog", { name: /Encrypted Secrets Vault/i });
      await expect(vaultDialog).toBeVisible();
      await vaultDialog.getByPlaceholder("Paste API key or token...").fill(secretPlaintext);
      await vaultDialog.getByRole("button", { name: /Encrypt & Store/i }).click();
      await expect(vaultDialog.getByText("GEMINI_API_KEY")).toBeVisible();

      await page.reload({ waitUntil: "domcontentloaded" });
      await expect(page.getByText("5-Lens Studio Command")).toBeVisible();
      await page.getByRole("button", { name: "Open Encrypted Secrets Vault" }).click();
      const vaultAfterReload = page.getByRole("dialog", { name: /Encrypted Secrets Vault/i });
      await expect(vaultAfterReload).toBeVisible();
      await expect(vaultAfterReload.getByText("GEMINI_API_KEY")).toBeVisible();

      const fullDomHtml = await page.evaluate(() => document.documentElement.innerHTML);
      expect(fullDomHtml).not.toContain(secretPlaintext);
      await vaultAfterReload.getByRole("button", { name: "Close Secrets Vault modal" }).click();

      // 6. Logout -> locks protected UI again & test wrong password on Sign In
      await page.getByRole("button", { name: "Account and session tokens" }).click();
      const sessionDialog = page.getByRole("dialog", { name: /Session and Scoped API Tokens/i });
      await expect(sessionDialog).toBeVisible();
      await sessionDialog.getByRole("button", { name: /Sign Out/i }).click();

      await expect(page.getByText("ClipStudio V2 Studio Lock")).toBeVisible();
      const loginDialog = page.getByRole("dialog", { name: /Authentication/i });
      await expect(loginDialog).toBeVisible();
      await expect(loginDialog.getByRole("button", { name: /^Sign In$/i }).last()).toBeVisible();

      const postLogoutClips = await page.request.get(`${srv.baseUrl}/api/clips`);
      expect(postLogoutClips.status()).toBe(401);

      // Test wrong password rejection cleanly
      await loginDialog.getByPlaceholder("owner@clipstudio.local").fill(email);
      await loginDialog.locator('input[type="password"]').fill("WrongPassword999!");
      await loginDialog.locator('button[type="submit"]').click();
      await expect(loginDialog.getByText(/Invalid email or password/i)).toBeVisible();

      // Re-sign in with valid credentials -> confirm recovery & session persistence
      await loginDialog.locator('input[type="password"]').fill(password);
      await loginDialog.locator('button[type="submit"]').click();
      await expect(loginDialog).toBeHidden();
      await expect(page.getByText("5-Lens Studio Command")).toBeVisible();

      guards.assertZeroErrors("Spec 1 Auth & Vault");
    } finally {
      guards.detach();
    }
  });
});
