import { test, expect } from "@playwright/test";

test("login con usuario demo", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("email").fill("sofia@flowstate.app");
  await page.getByPlaceholder("password").fill("123456");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/today/, { timeout: 15000 });
});
