import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { signInAsGuest, typeCode } from "./helpers";

const TASK = "/en/tasks/c/01-basics/03-data/05-structs/01-stack";
const REFERENCE = readFileSync(new URL("../../content/courses/c/01-basics/03-data/05-structs/tasks/01-stack/reference/stack.c", import.meta.url), "utf8");

test("a provided header opens read-only in its own tab, and the solution file is judged with it", async ({ page }) => {
  await page.goto(TASK);
  await signInAsGuest(page);
  await expect(page.locator(".monaco-editor .view-lines")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("tab")).toHaveText(["stack.c", "stack.h · read-only"]);

  await page.getByRole("tab", { name: /stack\.h/ }).click();
  await expect(page.locator(".monaco-editor .view-lines")).toContainText("#define STACK_CAPACITY 1024");
  await page.locator(".monaco-editor .view-lines").click();
  await page.keyboard.type("garbage");
  await expect(page.locator(".monaco-editor .view-lines")).not.toContainText("garbage");

  await page.getByRole("tab", { name: "stack.c" }).click();
  await typeCode(page, REFERENCE);
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByTestId("verdict")).toHaveText("Accepted", { timeout: 120_000 });
});
