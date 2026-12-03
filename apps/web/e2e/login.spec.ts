import { test, expect } from "@playwright/test";

test("login con usuario demo", async ({ page }) => {
  await page.goto("/");
  await page.getByPlaceholder("email").fill("sofia@flowstate.app");
  await page.getByPlaceholder("password").fill("123456");
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/today/);
});
