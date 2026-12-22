import { chromium, FullConfig, expect } from "@playwright/test";
import fs from "fs";
import path from "path";
import { ADMIN_EMAIL, ADMIN_PASSWORD, OPERATOR_EMAIL, OPERATOR_PASSWORD } from "./fixtures/auth";


async function loginAndSave(
  email: string,
  password: string,
  storagePath: string,
  baseURL: string,
) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    reducedMotion: "reduce",
  });
  const page = await context.newPage();

  page.on("console", (msg) => {
    if (msg.type() === "error") console.error(`[browser] ${msg.text()}`);
  });
  page.on("pageerror", (err) => console.error(`[pageerror] ${err.message}`));

  try {
    await page.goto(`${baseURL}/login`, { waitUntil: "domcontentloaded" });

    // Wait for React to mount and Suspense (lazy LoginPage) to resolve
    await page.waitForSelector("form", { state: "visible", timeout: 30000 });
    await page.waitForSelector("#email", { state: "visible", timeout: 30000 });

    const emailInput = page.locator("#email");
    const passwordInput = page.locator("#password");

    await expect(emailInput).toBeEditable({ timeout: 10000 });
    await emailInput.click();
    await emailInput.fill(email);

    await expect(passwordInput).toBeEditable({ timeout: 10000 });
    await passwordInput.click();
    await passwordInput.fill(password);

    await page.getByRole("button", { name: /access system/i }).click();
    await page.waitForURL(/dashboard/, { timeout: 30000 });

    // Wait for permissions to be persisted to localStorage (non-empty array)
    // so storageState won't trigger a fresh fetch on every test load
    await page
      .waitForFunction(
        () => {
          const p = localStorage.getItem("permissions");
          if (!p) return false;
          try {
            return JSON.parse(p).length > 0;
          } catch {
            return false;
          }
        },
        { timeout: 8000 },
      )
      .catch(async () => {
        await page.waitForTimeout(2000);
      });

    // The first-visit tour would cover the pages under test.
    await page.evaluate(() => localStorage.setItem("mrt-onboarding-done", "true"));
    await context.storageState({ path: storagePath });
  } catch (err) {
    const screenshotDir = path.join(
      process.cwd(),
      "playwright-report",
      "screenshots",
    );
    fs.mkdirSync(screenshotDir, { recursive: true });
    await page
      .screenshot({
        path: path.join(screenshotDir, `global-setup-failure-${Date.now()}.png`),
        fullPage: true,
      })
      .catch(() => {});
    throw err;
  } finally {
    await browser.close();
  }
}

async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0].use.baseURL || "http://localhost:5173";

  await loginAndSave(
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    "e2e/.auth/admin.json",
    baseURL,
  );

  await loginAndSave(
    OPERATOR_EMAIL,
    OPERATOR_PASSWORD,
    "e2e/.auth/operator.json",
    baseURL,
  );
}

export default globalSetup;
