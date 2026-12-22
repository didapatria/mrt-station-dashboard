import { test, expect, navigateTo, ADMIN_PASSWORD } from "./fixtures/auth";

/** An 11 MB bitmap with some grain, as a photo has. */
function largePhoto(width: number, height: number): Buffer {
  const file = Buffer.alloc(54 + width * height * 3);
  file.write("BM");
  file.writeUInt32LE(file.length, 2);
  file.writeUInt32LE(54, 10);
  file.writeUInt32LE(40, 14);
  file.writeInt32LE(width, 18);
  file.writeInt32LE(height, 22);
  file.writeUInt16LE(1, 26);
  file.writeUInt16LE(24, 28);
  for (let i = 54; i < file.length; i++) file[i] = ((i / 9000) % 200) + ((i * 7919) % 40);
  return file;
}

test.describe("Profile Page", () => {
  test("should display profile info and sections", async ({
    adminPage: page,
  }) => {
    await navigateTo(page, "/profile");

    // User info
    await expect(page.locator("text=/admin/i").first()).toBeVisible();

    // Change password form
    await expect(page.locator("#currentPassword")).toBeVisible();
    await expect(page.locator("#newPassword")).toBeVisible();
    await expect(page.locator("#confirmPassword")).toBeVisible();

    // Tech stack section
    await expect(page.locator("text=/tech stack/i").first()).toBeVisible();
    await expect(page.getByRole("tab", { name: /frontend/i })).toBeVisible();

    // Preferences section
    await expect(page.locator("text=/preference/i").first()).toBeVisible();
  });

  test("should validate password change form", async ({ adminPage: page }) => {
    await navigateTo(page, "/profile");

    await page.locator("#currentPassword").fill(ADMIN_PASSWORD);
    await page.locator("#newPassword").fill("newpass123");
    await page.locator("#confirmPassword").fill("differentpass");

    await page.getByRole("button", { name: /change password/i }).click();
    await page.waitForTimeout(1000);

    const hasError =
      (await page
        .locator("text=/match|mismatch|not match/i")
        .first()
        .isVisible()
        .catch(() => false)) ||
      (await page
        .locator(
          "p.text-destructive, [role='alert'], .text-red-500, p[class*='destructive']",
        )
        .first()
        .isVisible()
        .catch(() => false));
    expect(hasError).toBeTruthy();
  });

  test("should display permissions card with badges (admin)", async ({
    adminPage: page,
  }) => {
    await navigateTo(page, "/profile");

    await expect(page.locator("text=/permissions/i").first()).toBeVisible({
      timeout: 8000,
    });
    // Admin has many permissions — at least one badge should be visible
    await expect(
      page.locator("text=/stations.view|dashboard.view|users.view/").first(),
    ).toBeVisible({ timeout: 8000 });
    // Should show count (subtitle shows "X permissions via role")
    await expect(
      page.locator("text=/permissions via role/i").first(),
    ).toBeVisible();
  });

  test("should show fewer permissions for operator", async ({
    operatorPage: page,
  }) => {
    await navigateTo(page, "/profile");

    await expect(page.locator("text=/permissions/i").first()).toBeVisible({
      timeout: 8000,
    });
    // Operator should NOT have admin permissions
    const hasUsersDelete = await page
      .locator("text=users.delete")
      .isVisible()
      .catch(() => false);
    expect(hasUsersDelete).toBeFalsy();
  });

  test("should switch tech stack tabs", async ({ adminPage: page }) => {
    await navigateTo(page, "/profile");

    await expect(page.getByRole("tab", { name: /frontend/i })).toBeVisible();
    await page.getByRole("tab", { name: /backend/i }).click();
    await expect(page.locator("text=/Express|Prisma/").first()).toBeVisible();

    await page.getByRole("tab", { name: /infra/i }).click();
    await expect(
      page.locator("text=/GHCR|Docker/").first(),
    ).toBeVisible();

    await page.getByRole("tab", { name: /testing/i }).click();
    await expect(page.locator("text=/Playwright/").first()).toBeVisible();
  });

  test("should change the full name, also in the header", async ({
    operatorPage: page,
  }) => {
    await navigateTo(page, "/profile");
    const name = page.getByLabel("Full Name");
    const save = page.getByRole("button", { name: "Save", exact: true });
    const before = await name.inputValue();
    await expect(save).toBeDisabled();

    await name.fill(" ");
    await save.click();
    await expect(page.getByText("Use 2 to 100 characters")).toBeVisible();

    await name.fill("Renamed Operator");
    await save.click();
    await expect(page.locator("[data-tour='user-menu']")).toContainText("Renamed Operator");
    await page.reload();
    await expect(name).toHaveValue("Renamed Operator");

    await name.fill(before);
    await save.click();
    await expect(page.locator("[data-tour='user-menu']")).toContainText(before);
  });

  test("should shrink a large photo before the upload", async ({
    operatorPage: page,
  }) => {
    await navigateTo(page, "/profile");
    const input = page.locator("input[type='file']");

    await input.setInputFiles({ name: "broken.png", mimeType: "image/png", buffer: Buffer.from("no picture") });
    await expect(page.getByText(/cannot be read as a photo/)).toBeVisible();

    const request = page.waitForRequest((r) => r.url().endsWith("/auth/avatar"));
    await input.setInputFiles({ name: "photo.bmp", mimeType: "image/bmp", buffer: largePhoto(2400, 1600) });
    expect((await request).postData()!.length).toBeLessThan(75_000);
    await expect(page.getByText("Photo updated")).toBeVisible();

    const avatar = page.locator("[data-tour='user-menu'] img");
    await expect(avatar).toHaveAttribute("src", /^data:image\/webp/);
    expect(await avatar.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([512, 341]);
  });
});
