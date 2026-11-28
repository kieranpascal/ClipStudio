import { expect, type Page } from "@playwright/test";

export interface PageErrorGuard {
  pageErrors: string[];
  consoleErrors: string[];
  serverErrors: string[];
  assertZeroErrors: (label?: string) => void;
  reset: () => void;
  detach: () => void;
}

export function attachFailFastGuards(
  page: Page,
  options?: { ignoreConsolePatterns?: RegExp[] }
): PageErrorGuard {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const serverErrors: string[] = [];
  const ignorePatterns = options?.ignoreConsolePatterns || [];

  const onPageError = (err: Error) => {
    pageErrors.push(err.stack || err.message || String(err));
  };

  const onConsole = (msg: { type: () => string; text: () => string }) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (ignorePatterns.some((rx) => rx.test(text))) return;
    consoleErrors.push(text);
  };

  const onResponse = (res: { status: () => number; url: () => string }) => {
    const status = res.status();
    if (status >= 500) {
      serverErrors.push(`HTTP ${status} ${res.url()}`);
    }
  };

  page.on("pageerror", onPageError);
  page.on("console", onConsole);
  page.on("response", onResponse);

  return {
    pageErrors,
    consoleErrors,
    serverErrors,
    assertZeroErrors: (label = "page") => {
      expect(pageErrors, `Uncaught pageerror(s) on ${label}`).toEqual([]);
      expect(consoleErrors, `console.error(s) on ${label}`).toEqual([]);
      expect(serverErrors, `HTTP 5xx response(s) on ${label}`).toEqual([]);
    },
    reset: () => {
      pageErrors.length = 0;
      consoleErrors.length = 0;
      serverErrors.length = 0;
    },
    detach: () => {
      page.off("pageerror", onPageError);
      page.off("console", onConsole);
      page.off("response", onResponse);
    },
  };
}

export async function assertNoHorizontalOverflow(page: Page, contextLabel: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow at ${contextLabel}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
  ).toBeLessThanOrEqual(metrics.innerWidth + 2);
}

export async function assertNoBrokenStrings(page: Page, contextLabel: string): Promise<void> {
  const found = await page.evaluate(() => {
    const text = document.body.innerText || "";
    const hits: string[] = [];
    if (/\bundefined\b/.test(text)) hits.push("undefined");
    if (/\bNaN\b/.test(text)) hits.push("NaN");
    if (text.includes("[object Object]")) hits.push("[object Object]");
    return hits;
  });
  expect(found, `Broken UI text (${found.join(", ")}) detected at ${contextLabel}`).toEqual([]);
}

export async function registerOwnerViaUi(
  page: Page,
  baseUrl: string,
  creds: { displayName?: string; email?: string; password?: string } = {}
): Promise<void> {
  const displayName = creds.displayName || "E2E Owner";
  const email = creds.email || "owner@clipstudio.test";
  const password = creds.password || "ClipStudio!2026";

  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  const dialog = page.getByRole("dialog", { name: /Authentication/i });
  await expect(dialog).toBeVisible();
  await dialog.getByPlaceholder("Kieran").fill(displayName);
  await dialog.getByPlaceholder("owner@clipstudio.local").fill(email);
  await dialog.locator('input[type="password"]').fill(password);
  await dialog.getByRole("button", { name: /Create Owner Session/i }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("5-Lens Studio Command")).toBeVisible();
}

export async function loadStarterDemoData(page: Page): Promise<void> {
  const btn = page.getByRole("button", { name: /Load Starter Demo Data/i });
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(btn).toBeHidden();
  await expect(page.getByText("4", { exact: true }).first()).toBeVisible();
}
