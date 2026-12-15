import { HttpException } from "@nestjs/common";
import { describe, expect, test } from "vitest";
import { TasksService } from "../tasks/tasks.service.ts";
import { inProcessRuntime } from "@embeddit/runtime/node";
import { LANGUAGES, DEFAULT_LIMITS } from "@embeddit/runtime";
import { LOCALES } from "../tasks/task.ts";
import { examples, loadLesson, modules } from "./course.ts";
import { CoursesService } from "./courses.service.ts";

const courses = new CoursesService(new TasksService());
const ARRAYS = "c/01-basics/01-arrays";
const status = (f: () => unknown) => Promise.resolve().then(f).then(() => 200, (e: unknown) => (e as HttpException).getStatus());

test("every module's lesson and quiz match the format", () => {
  for (const m of modules()) expect(() => loadLesson(m.dir), m.dir).not.toThrow();
});

test(
  "every lesson example compiles, runs and prints the output the lesson shows, in every locale",
  async () => {
    for (const m of modules()) {
      const lesson = loadLesson(m.dir);
      for (const locale of LOCALES) {
        const found = examples(lesson?.content[locale] ?? "");
        expect(found.length, `${m.dir} lesson.${locale}.md: every run block is found`).toBe((lesson?.content[locale] ?? "").match(/```\w+ run\n/g)?.length ?? 0);
        for (const [i, example] of found.entries()) {
          const where = `${m.dir} lesson.${locale}.md example ${i + 1}`;
          const language = LANGUAGES.find((l) => l.id === example.language)!;
          const compiled = await inProcessRuntime.compile({ files: [{ path: `main${language.fileExtensions[0]}`, content: example.code }], language: language.id, std: language.defaultStandard, optimization: "O1" });
          expect(compiled.ok, `${where}: ${compiled.log}`).toBe(true);
          if (!compiled.ok) continue;
          const run = await inProcessRuntime.run(compiled.artifact, { stdin: "", limits: DEFAULT_LIMITS });
          expect(run.fault, where).toBeNull();
          if (example.expected !== undefined) expect(run.stdout, where).toBe(example.expected);
        }
      }
    }
  },
  600_000,
);

describe("CoursesService", () => {
  test("the outline has the C course, its arrays module with the lesson and both tasks", async () => {
    const [c] = await courses.outlines("uk");
    const arrays = c!.levels[0]!.modules.find((m) => m.slug === ARRAYS)!;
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
    await expect(status(() => courses.page("c/01-basics/99-none", "en"))).resolves.toBe(404);
    await expect(status(() => courses.page("../../etc", "en"))).resolves.toBe(404);
  });
});
