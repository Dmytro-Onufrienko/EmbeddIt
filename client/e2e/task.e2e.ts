import { expect, test } from "@playwright/test";
import { signInAsGuest, typeCode } from "./helpers";

const TASK = "/en/tasks/c/01-basics/03-data/01-arrays/01-array-sum";
const SOLUTION = "long long sum(const int *a, int n) {\n    long long s = 0;\n    for (int i = 0; i < n; i++) s += a[i];\n    return s;\n}\n";

test("the home page links to the task", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("link", { name: "Sum of an array" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sum of an array");
});

test("the starter fails Run on a visible test", async ({ page }) => {
  await page.goto(TASK);
  await expect(page.locator(".monaco-editor .view-lines")).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Run" }).click();

  await expect(page.getByTestId("verdict")).toHaveText("Wrong answer", { timeout: 120_000 });
  await expect(page.getByTestId("test").first()).toContainText("Test 1: Wrong answer");
  // A clean exit adds nothing after the output (a stray "0" was rendered here once).
  await expect(page.getByTestId("test").first().locator("dl")).toHaveText(/Your output\s*0\s*$/);
});

test("Submit asks to sign in; Run does not", async ({ page }) => {
  await page.goto(TASK);
  await expect(page.locator(".monaco-editor .view-lines")).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Submit" }).click();
  await expect(page.getByText("Sign in to submit")).toBeVisible();
});

test("an int total overflows on a hidden test", async ({ page }) => {
  await page.goto(TASK);
  await signInAsGuest(page);
  await expect(page.locator(".monaco-editor .view-lines")).toBeVisible({ timeout: 60_000 });
  await typeCode(page, SOLUTION.replace("long long s =", "int s ="));
  await page.getByRole("button", { name: "Submit" }).click();

  await expect(page.getByTestId("verdict")).toHaveText("Runtime error", { timeout: 120_000 });
  await expect(page.getByTestId("test").last()).toContainText("Test 3 (hidden): Runtime error");
});

test("a correct solution is accepted with its complexity, stored, and the task marked solved", async ({ page }) => {
  await page.goto(TASK);
  await signInAsGuest(page);
  await expect(page.locator(".monaco-editor .view-lines")).toBeVisible({ timeout: 60_000 });
  await typeCode(page, SOLUTION);
  await page.getByRole("button", { name: "Submit" }).click();

  await expect(page.getByTestId("verdict")).toHaveText("Accepted", { timeout: 120_000 });
  await expect(page.getByTestId("complexity")).toContainText("Time: O(n), as expected");
  await expect(page.getByRole("region", { name: "Solution note" })).toBeVisible();
  await expect(page.getByTestId("attempts")).toContainText("Accepted");

  await page.reload(); // the history comes from the database, not the page's state
  await expect(page.getByTestId("attempts").locator("li")).toHaveCount(1);
  await page.goto("/en");
  await expect(page.getByRole("listitem").filter({ hasText: /^Sum of an array/ })).toContainText("✓ solved");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Continue as guest" })).toBeVisible();
  await expect(page.getByText("✓ solved")).toHaveCount(0);
});

test("the page data holds no hidden tests: Submit is judged on the server", async ({ request }) => {
  const html = await (await request.get(TASK)).text();
  expect(html).toContain("1 2 3"); // a visible test is there, for Run
  expect(html).not.toContain("2000000000 2000000000"); // the hidden test's input
  expect(html).not.toContain("4000000000"); // and its expected output
});
