import { test, expect } from "@playwright/test";

test("la app es usable en el viewport actual", async ({ page }) => {
  await page.goto("/welcome");
  await expect(page.getByPlaceholder("email")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(overflow).toBe(false);
});
