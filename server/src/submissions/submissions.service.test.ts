import { COURSES } from "../tasks/catalog.ts";
import { createNodeWasmRuntime } from "@embeddit/runtime/node";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { RuntimePool } from "./runtime-pool.ts";
import { HttpException } from "@nestjs/common";
import { TasksService } from "../tasks/tasks.service.ts";
import { SubmissionsService } from "./submissions.service.ts";

const TIMEOUT = 300_000;
const SUM = "c/01-basics/01-arrays/01-array-sum";
const STACK = "c/01-basics/05-structs/01-stack";
const source = (slug: string, file: string) => {
  const [course, level, module, task] = slug.split("/");
  return readFileSync(join(COURSES, course!, level!, module!, "tasks", task!, file), "utf8");
};

const pool = new RuntimePool([createNodeWasmRuntime()]);
const service = new SubmissionsService(pool, new TasksService());
afterAll(() => pool.dispose());

const status = (promise: Promise<unknown>) => promise.then(() => "ok", (e: unknown) => (e instanceof HttpException ? e.getStatus() : e));

describe("verdicts on hidden tests, judged on the server", () => {
  test(
    "AC with the complexity measured on generated inputs; nothing hidden in the answer",
    async () => {
      const result = await service.judge({ task: SUM, files: { "solution.c": source(SUM, "reference/solution.c") } });
      expect(result).toMatchObject({ verdict: "AC", complexity: { time: { class: "O(n)" }, memory: { class: "O(1)" } } });
      const text = JSON.stringify(result);
      expect(text).not.toContain("4000000000"); // the hidden test's expected output
      expect(text).not.toContain("artifact");
    },
    TIMEOUT,
  );

  test(
    "RE on a hidden test reports only its index, verdict and fault",
    async () => {
      const result = await service.judge({ task: SUM, files: { "solution.c": source(SUM, "wrong/int-sum/solution.c") } });
      expect(result.verdict).toBe("RE");
      const hidden = "tests" in result ? result.tests.at(-1) : undefined;
      expect(hidden).toEqual({ index: 2, hidden: true, verdict: "RE", exitCode: null, fault: expect.objectContaining({ type: "undefined-behavior" }) });
    },
    TIMEOUT,
  );

  test("WA", async () => expect((await service.judge({ task: STACK, files: { "stack.c": source(STACK, "wrong/fifo/stack.c") } })).verdict).toBe("WA"), TIMEOUT);

  test("TLE", async () => expect((await service.judge({ task: SUM, files: { "solution.c": "long long sum(const int *a, int n) { for (;;) {} }" } })).verdict).toBe("TLE"), TIMEOUT);

  test("CE", async () => expect((await service.judge({ task: SUM, files: { "solution.c": "not C" } })).verdict).toBe("CE"), TIMEOUT);
});

describe("refused submissions", () => {
  const files = { "solution.c": "" };
  test("a malformed slug is 400", () => expect(status(service.judge({ task: "../../etc/passwd/x", files }))).resolves.toBe(400));
  test("an unknown task is 404", () => expect(status(service.judge({ task: "c/01-basics/01-arrays/99-none", files }))).resolves.toBe(404));
  test("a std the task does not allow is 400", () => expect(status(service.judge({ task: SUM, files, std: "c89" }))).resolves.toBe(400));
  test("a file the learner cannot edit is 400", () => expect(status(service.judge({ task: SUM, files: { "harness.c": "" } }))).resolves.toBe(400));
  test("all judges busy is 503", () => expect(status(new SubmissionsService(new RuntimePool([]), new TasksService()).judge({ task: SUM, files }))).resolves.toBe(503));
});
