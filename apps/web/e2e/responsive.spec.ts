import { test, expect } from "@playwright/test";

test("la app es usable en el viewport actual", async ({ page }) => {
  await page.goto("/welcome");
  await expect(page.getByPlaceholder("email")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(overflow).toBe(false);
});

test("las páginas principales no tienen desbordamiento horizontal", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("email").fill("sofia@flowstate.app");
  await page.getByPlaceholder("password").fill("123456");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/today/, { timeout: 15000 });

  for (const path of ["/today", "/knowledge", "/team"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow, `desbordamiento horizontal en ${path}`).toBe(false);
  }
});
