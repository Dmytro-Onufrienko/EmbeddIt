import { expect, test } from "@playwright/test";
import { signInAsGuest } from "./helpers";

const LESSON = "/en/lessons/c/01-basics/03-data/01-arrays";

test("from the home page to the lesson: an example runs, the quiz is checked, the lesson is marked done", async ({ page }) => {
  await page.goto("/en");
  await signInAsGuest(page);
  await page.getByRole("link", { name: "Arrays" }).click();
  await expect(page).toHaveURL(LESSON);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Arrays");

  // The first example: its expected output is shown, then the real one after Run.
  const example = page.getByTestId("example").first();
  await expect(example).toContainText("Expected output");
  await expect(example.locator(".monaco-editor .view-lines")).toBeVisible({ timeout: 60_000 });
  await example.getByRole("button", { name: "Run" }).click();
  await expect(example.getByTestId("example-output")).toHaveText("first 21, last 24\nsum 115\nsize 20 bytes, 5 elements\n", { timeout: 120_000 });

  // A wrong answer gets the explanation; the right ones complete the lesson.
  const questions = page.getByTestId("question");
  await expect(questions).toHaveCount(5);
  for (let i = 0; i < 5; i++) await questions.nth(i).getByRole(i === 4 ? "checkbox" : "radio").first().check();
  await questions.nth(0).getByRole("radio").nth(1).check();
  await page.getByRole("button", { name: "Check answers" }).click();
  await expect(questions.nth(0).getByTestId("feedback")).toContainText("Not quite. Indices start at 0");
  await expect(page.getByTestId("quiz-result")).toContainText("Some answers are wrong");

  await questions.nth(0).getByRole("radio").nth(0).check();
  await questions.nth(4).getByRole("checkbox").nth(1).check();
  await page.getByRole("button", { name: "Check answers" }).click();
  await expect(page.getByTestId("quiz-result")).toHaveText("Lesson complete. Progress saved.");

  // Practice: the module's tasks, and back from a task to the lesson.
  await page.getByRole("region", { name: "Practice" }).getByRole("link", { name: "Sum of an array" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sum of an array");
  await page.getByRole("link", { name: "← Arrays" }).click();
  await expect(page).toHaveURL(LESSON);

  await page.goto("/en");
  await expect(page.getByRole("listitem").filter({ hasText: /^Lesson: Arrays/ })).toContainText("✓ done");
});

test("without an account the quiz still checks, and says progress needs sign-in", async ({ page }) => {
  await page.goto(LESSON);
  const questions = page.getByTestId("question");
  for (let i = 0; i < 4; i++) await questions.nth(i).getByRole("radio").first().check();
  await questions.nth(4).getByRole("checkbox").nth(0).check();
  await questions.nth(4).getByRole("checkbox").nth(1).check();
  await page.getByRole("button", { name: "Check answers" }).click();
  await expect(page.getByTestId("quiz-result")).toHaveText("Lesson complete. Sign in to save your progress.");
});
