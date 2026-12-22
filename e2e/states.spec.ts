import { test, expect } from "@playwright/test";

const PAGES = ["/dashboard", "/stations", "/schedules", "/incidents", "/users", "/activity", "/map", "/access"];

test.describe("Data that cannot be loaded", () => {
  for (const path of PAGES) {
    test(`${path} says so and loads after a retry`, async ({ page }) => {
      let broken = true;
      await page.route(/\/api\/(?!auth|events|public)/, (route) =>
        broken ? route.fulfill({ status: 429, json: { success: false, error: "Too many requests" } }) : route.continue(),
      );
      await page.goto(path);

      const errors = page.locator("main").getByRole("alert");
      await expect(errors.first()).toContainText("Data could not be loaded");
      await expect(page.getByText(/no .* (yet|found)/i)).toHaveCount(0);

      broken = false;
      await expect(async () => {
        const retry = errors.getByRole("button", { name: "Try again" }).first();
        if (await retry.isVisible()) await retry.click();
        await expect(errors).toHaveCount(0, { timeout: 1000 });
      }).toPass();
    });
  }

  test("offline is an error, not an empty list", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText("Color Theme")).toBeVisible();
    await page.route("**/api/incidents**", (route) => route.abort("internetdisconnected"));
    await page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", { value: false });
      window.dispatchEvent(new Event("offline"));
    });
    await page.locator("a[href='/incidents']").first().click();
    await expect(page.locator("main").getByRole("alert")).toContainText("Data could not be loaded");
  });
});

test.describe("Status on the sign-in page", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const [status, label] of [
    ["ACTIVE", "OPERATIONAL"],
    ["DEGRADED", "DEGRADED"],
    ["INCIDENT", "INCIDENT"],
  ]) {
    test(`${status} shows ${label}`, async ({ page }) => {
      await page.route("**/api/public/system-status", (route) => route.fulfill({ json: { success: true, data: { status } } }));
      await page.goto("/login");
      await expect(page.getByRole("status")).toHaveText(label);
    });
  }

  test("a failed request reads as unknown", async ({ page }) => {
    await page.route("**/api/public/system-status", (route) => route.fulfill({ status: 500, json: { success: false } }));
    await page.goto("/login");
    await expect(page.getByRole("status")).toHaveText("STATUS UNKNOWN");
  });
});
