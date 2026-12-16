import { expect, test } from "@playwright/test";

test.describe("with a Ukrainian browser", () => {
  test.use({ locale: "uk-UA" });

  test("a path without a locale redirects to the preferred one", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/uk$/);
    await expect(page.getByRole("heading", { name: "Основи C" })).toBeVisible();
    await page.goto("/playground");
    await expect(page).toHaveURL(/\/uk\/playground$/);
  });
});

test("an unsupported browser language gets English", async ({ browser }) => {
  const page = await browser.newPage({ locale: "fr-FR" });
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
  await page.close();
});

test("the task page and its verdicts are in Ukrainian, and the switcher keeps the page", async ({ page }) => {
  await page.goto("/uk/tasks/c/01-basics/03-data/01-arrays/01-array-sum");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Сума масиву");
  await expect(page.locator("html")).toHaveAttribute("lang", "uk");
  await expect(page.locator(".monaco-editor .view-lines")).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Запустити" }).click();
  await expect(page.getByTestId("verdict")).toHaveText("Неправильна відповідь", { timeout: 120_000 });
  await expect(page.getByTestId("test").first()).toContainText("Тест 1: Неправильна відповідь");

  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/tasks\/c\/01-basics\/03-data\/01-arrays\/01-array-sum$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sum of an array");
});

test("an unknown locale is 404", async ({ page }) => {
  expect((await page.goto("/de/playground"))?.status()).toBe(404);
});
