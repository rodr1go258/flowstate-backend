import { test, expect } from "@playwright/test";

test("carga inicial en menos de 5s", async ({ page }) => {
  const start = Date.now();
  await page.goto("/welcome");
  await page.waitForLoadState("networkidle");
  const elapsed = Date.now() - start;
  expect(elapsed).toBeLessThan(5000);
});
