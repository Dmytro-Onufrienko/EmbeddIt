import { HttpException } from "@nestjs/common";
import { describe, expect, test } from "vitest";
import { TasksService } from "../tasks/tasks.service.ts";
import { inProcessRuntime } from "@embeddit/runtime/node";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadLesson, modules, verifyLesson } from "./course.ts";
import { CoursesService } from "./courses.service.ts";

const courses = new CoursesService(new TasksService());
const ARRAYS = "c/01-basics/03-data/01-arrays";
const status = (f: () => unknown) => Promise.resolve().then(f).then(() => 200, (e: unknown) => (e as HttpException).getStatus());

test("every module's lesson and quiz match the format", () => {
  for (const m of modules()) expect(() => loadLesson(m.dir), m.dir).not.toThrow();
});

test(
  "every lesson example compiles, runs and prints the output the lesson shows, in every locale",
  async () => {
    for (const m of modules().filter((m) => loadLesson(m.dir))) expect(await verifyLesson(m.dir, inProcessRuntime), m.dir).toEqual([]);
  },
  600_000,
);

test("verifyLesson names a wrong output and an example that does not compile", async () => {
  const dir = mkdtempSync(join(tmpdir(), "lesson-"));
  const lesson = (body: string) => `---\ntitle: T\nsummary: S\n---\n${body}`;
  const good = '```c run\n#include <stdio.h>\nint main(void) { puts("hi"); return 0; }\n```\n\n```output\nhi\n```\n';
  writeFileSync(join(dir, "lesson.en.md"), lesson(good.replace("hi\n```\n", "bye\n```\n")));
  writeFileSync(join(dir, "lesson.uk.md"), lesson(good.replace("puts", "putz(")));
  const problems = await verifyLesson(dir, inProcessRuntime);
  expect(problems).toEqual([expect.stringContaining('lesson.en.md, example 1: prints "hi\\n", the lesson shows "bye\\n"'), expect.stringContaining("lesson.uk.md, example 1: does not compile")]);
}, 120_000);

describe("CoursesService", () => {
  test("the outline has the C course, its arrays module with the lesson and both tasks", async () => {
    const [c] = await courses.outlines("uk");
    const arrays = c!.levels[0]!.sections.flatMap((s) => s.modules).find((m) => m.slug === ARRAYS)!;
    expect(arrays).toMatchObject({ title: "Масиви", lesson: { title: "Масиви" } });
    expect(arrays.tasks.map((t) => t.slug)).toEqual([`${ARRAYS}/01-array-sum`, `${ARRAYS}/02-max-subarray`]);
  });

  test("the lesson page has the text and the quiz without its answers", async () => {
    const page = await courses.page(ARRAYS, "en");
    expect(page.content).toContain("```c run");
    expect(page.quiz.length).toBe(5);
    expect(JSON.stringify(page)).not.toMatch(/correct|explain/);
  });

  test("the quiz is checked on the server: right answers pass, a wrong one gets the explanation", () => {
    const right = [[0], [0], [0], [0], [0, 1]];
    expect(courses.check(ARRAYS, right, "en").passed).toBe(true);
    const wrong = courses.check(ARRAYS, [[1], [0], [0], [0], [0]], "en");
    expect(wrong.passed).toBe(false);
    expect(wrong.results[0]).toMatchObject({ correct: false, explain: expect.stringContaining("Indices start at 0") });
    expect(wrong.results[4]!.correct).toBe(false); // a multiple-answer question needs every right option
  });

  test("bad requests", async () => {
    await expect(status(() => courses.check(ARRAYS, [[0]], "en"))).resolves.toBe(400);
    await expect(status(() => courses.page("c/01-basics/03-data/99-none", "en"))).resolves.toBe(404);
    await expect(status(() => courses.page("../../etc", "en"))).resolves.toBe(404);
  });
});
