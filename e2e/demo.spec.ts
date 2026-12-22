import { test, expect, API_URL } from "./fixtures/auth";

test("a visitor opens the demo, sees the disclaimer and cannot change anything", async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByRole("button", { name: /open the demo/i }).click();
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByText(/not an official MRT Jakarta product/i).first()).toBeVisible();

  const token = await page.evaluate(() => localStorage.getItem("token"));
  const res = await page.request.post(`${API_URL}/feedback`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { rating: 5, category: "bug", message: "Text" },
  });
  expect(res.status()).toBe(403);
  await context.close();
});
