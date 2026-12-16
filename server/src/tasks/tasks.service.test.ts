import { HttpException } from "@nestjs/common";
import { describe, expect, test } from "vitest";
import { locale, TasksService } from "./tasks.service.ts";

const tasks = new TasksService();
const SUM = "c/01-basics/03-data/01-arrays/01-array-sum";

describe("TasksService", () => {
  test("lists every task with its title in the locale", async () => {
    expect(await tasks.summaries("uk")).toContainEqual({ slug: SUM, title: "Сума масиву", difficulty: 1 });
  });

  test("a task page carries visible tests only: hidden data stays on the server", async () => {
    const page = await tasks.page(SUM, "en");
    expect(page.run.tests.length).toBeGreaterThan(0);
    expect(page.run.tests.every((t) => !t.hidden)).toBe(true);
    expect(JSON.stringify(page)).not.toContain("2000000000 2000000000");
    expect(page.files).toEqual([expect.objectContaining({ path: "solution.c", readOnly: false })]);
  });

  test("bad input is 400, an unknown task 404", async () => {
    const status = (f: () => unknown) => Promise.resolve().then(f).then(() => 200, (e: unknown) => (e as HttpException).getStatus());
    await expect(status(() => locale("fr"))).resolves.toBe(400);
    await expect(status(() => tasks.page("../../etc/x", "en"))).resolves.toBe(400);
    await expect(status(() => tasks.page("c/01-basics/03-data/01-arrays/99-none", "en"))).resolves.toBe(404);
  });
});
