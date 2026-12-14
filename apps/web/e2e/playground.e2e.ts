import { expect, test } from "@playwright/test";
import { typeCode } from "./helpers";

test("the editor loads and a C program compiles and runs", async ({ page }) => {
  const missing: string[] = [];
  page.on("response", (r) => r.status() >= 400 && missing.push(`${r.status()} ${r.url()}`));
  await page.goto("/en/playground");

  await expect(page.locator(".monaco-editor .view-lines")).toBeVisible({ timeout: 60_000 });
  await typeCode(page, '#include <stdio.h>\nint main(void) { int n; scanf("%d", &n); printf("%d\\n", n * 2); return 0; }\n');
  await page.getByLabel("Input (stdin)").fill("21");
  await page.getByRole("button", { name: "Run" }).click();

  await expect(page.getByTestId("stdout")).toHaveText("42\n", { timeout: 120_000 });
  await expect(page.getByTestId("outcome")).toHaveText("Exit code 0");
  expect(missing).toEqual([]);
});

test("compile errors show up as editor markers", async ({ page }) => {
  await page.goto("/en/playground");
  await expect(page.locator(".monaco-editor .view-lines")).toBeVisible({ timeout: 60_000 });
  await typeCode(page, "int main(void) { return x; }\n");
  await page.getByRole("button", { name: "Run" }).click();

  await expect(page.getByText("Compilation failed.")).toBeVisible({ timeout: 120_000 });
  await expect(page.locator(".monaco-editor .squiggly-error").first()).toBeVisible();
});
