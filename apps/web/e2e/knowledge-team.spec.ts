import { test, expect, type Page } from "@playwright/test";

async function loginDemo(page: Page) {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("email").fill("sofia@flowstate.app");
  await page.getByPlaceholder("password").fill("123456");
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/today/, { timeout: 15000 });
}

test("crear una nota y conservarla tras recargar", async ({ page }) => {
  await loginDemo(page);
  await page.goto("/knowledge");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "+ nueva" })).toBeVisible({ timeout: 15000 });

  const title = `Nota E2E ${Date.now()}`;
  await page.getByRole("button", { name: "+ nueva" }).click();
  await page.getByLabel("título de la nota").fill(title);
  await page.getByPlaceholder(/escribe markdown/).fill("Contenido de prueba con un enlace a [[otras notas]].");
  await page.getByRole("button", { name: "⌘S" }).click();

  await page.reload();
  await expect(page.getByRole("button", { name: "+ nueva" })).toBeVisible({ timeout: 15000 });
  const stored = await page.evaluate(() => {
    const raw = localStorage.getItem("flowstate_mock_db_v1");
    return raw ? (JSON.parse(raw).db.notes as Array<{ title: string }>).map((n) => n.title) : [];
  });
  expect(stored).toContain(title);
});

test("crear un equipo e invitar un miembro, conservado tras recargar", async ({ page }) => {
  await loginDemo(page);
  await page.goto("/team");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("button", { name: "+ Crear" })).toBeVisible({ timeout: 15000 });

  const team = `Equipo E2E ${Date.now()}`;
  const email = `miembro.${Date.now()}@flowstate.app`;

  await page.getByRole("button", { name: "+ Crear" }).click();
  await page.getByPlaceholder("nombre del equipo").fill(team);
  await page.getByPlaceholder("descripción (opcional)").fill("Equipo de prueba automatizada");
  await page.getByRole("button", { name: "crear equipo" }).click();
  await expect(page.getByText(team, { exact: true }).first()).toBeVisible();

  const invites = page.getByRole("button", { name: "+ invitar miembro" });
  await invites.last().click();
  await page.getByPlaceholder("email@miembro.com").fill(email);
  await page.getByRole("button", { name: "mentor", exact: true }).click();
  await page.getByRole("button", { name: "invitar", exact: true }).click();
  await expect(page.getByText(email, { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByText(team, { exact: true }).first()).toBeVisible({ timeout: 15000 });
  await expect(page.getByText(email, { exact: true })).toBeVisible();
});
