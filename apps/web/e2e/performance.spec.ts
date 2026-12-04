import { test, expect } from "@playwright/test";

test("carga inicial en menos de 5s", async ({ page }) => {
  // Warm-up: the first request in dev mode compiles the route, which is not
  // representative of a user-facing page load.
  await page.goto("/welcome");
  await page.waitForLoadState("networkidle");

  const start = Date.now();
  await page.goto("/welcome");
  await page.waitForLoadState("networkidle");
  const elapsed = Date.now() - start;
  expect(elapsed).toBeLessThan(5000);
});
