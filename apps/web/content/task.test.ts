import { commands } from "@yowasp/clang";
import { cpSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import type { Runtime, WasmMetrics } from "../runtime/types";
import { compileWasm, type Toolchain } from "../runtime/wasm/compile";
import { runWasm } from "../runtime/wasm/run";
import { loadTask, TaskError } from "./task";
import { verifyTask } from "./verify";

const TIMEOUT = 600_000;
const COURSES = join(import.meta.dirname, "..", "..", "..", "content", "courses");
const SAMPLE = join(COURSES, "c", "01-basics", "01-arrays", "tasks", "01-array-sum");

const wasm: Runtime<WasmMetrics> = {
  kind: "wasm",
  load: async () => {},
  compile: (request) => compileWasm(commands as unknown as Toolchain, request),
  run: (artifact, request) => runWasm(artifact.data, request),
  dispose: () => {},
};

/** Every task folder: courses/<course>/<level>/<module>/tasks/<task>. */
function taskDirs(): string[] {
  const sub = (dir: string) => readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => join(dir, e.name));
  return sub(COURSES).flatMap(sub).flatMap(sub).flatMap((m) => sub(m).filter((d) => d.endsWith("/tasks")).flatMap(sub));
}

describe("content", () => {
  test("has tasks", () => expect(taskDirs()).toContain(SAMPLE));

  test.each(taskDirs().map((dir) => [dir.slice(COURSES.length + 1), dir]))(
    "%s: the reference is accepted with its declared complexity, every wrong solution is rejected",
    async (_name, dir) => {
      expect(await verifyTask(await loadTask(dir), wasm)).toEqual([]);
    },
    TIMEOUT,
  );
});

describe("loadTask", () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });
  /** A copy of the sample task with some files replaced ("" deletes). */
  function sample(changes: Record<string, string>): string {
    const dir = mkdtempSync(join(tmpdir(), "embeddit-task-"));
    dirs.push(dir);
    cpSync(SAMPLE, dir, { recursive: true });
    for (const [path, content] of Object.entries(changes)) {
      if (content === "") rmSync(join(dir, path), { recursive: true });
      else writeFileSync(join(dir, path), content);
    }
    return dir;
  }
  const problems = async (dir: string) => {
    try {
      await loadTask(dir);
      return [];
    } catch (error) {
      if (error instanceof TaskError) return error.problems;
      throw error;
    }
  };
  const yaml = (extra: string) => `kind: function\nstd: { default: c17, allowed: [c11, c17] }\ndifficulty: 1\nfiles: [solution.c]\ncomplexity: { sizes: [1, 2, 4, 8, 16], time: O(n), memory: O(1) }\n${extra}`;

  test("reads the sample with defaults filled in", async () => {
    const task = await loadTask(SAMPLE);
    expect(task).toMatchObject({ language: "c", target: "wasm", optimization: "O1", comparator: { kind: "lines" }, statement: { en: { title: "Sum of an array" }, uk: { title: "Сума масиву" } } });
    expect(task.hints.en).toHaveLength(3);
    expect(task.tests.map((t) => [t.name, t.hidden])).toEqual([["01", false], ["02", false], ["01", true]]);
    expect(task.wrong.map((w) => w.variant).sort()).toEqual(["int-sum", "skip-large"]);
    expect(task.generate!(2)).toBe("2\n0 919\n");
  });

  test.each([
    ["unknown language", yaml("language: cobol\n"), "task.yaml: language: unknown language: cobol"],
    ["standard of another language", yaml("").replace("[c11, c17]", "[c11, c17, c++17]"), "task.yaml: std.allowed.2: C has no standard c++17"],
    ["default not allowed", yaml("").replace("default: c17", "default: c99"), "task.yaml: std.default: std.default must be one of std.allowed"],
    ["unknown target", yaml("target: linux\n"), "task.yaml: target: C does not run on linux"],
    ["unknown field", yaml("forever: true\n"), "task.yaml: (root): Unrecognized key: \"forever\""],
  ])("task.yaml: %s", async (_name, content, problem) => {
    expect(await problems(sample({ "task.yaml": content }))).toEqual([problem]);
  });

  test("reports every folder problem at once", async () => {
    const dir = sample({ "hints.uk.md": "## One\n\ntext\n", "statement.en.md": "No front matter.\n", "starter/solution.c": "", "wrong": "", "tests/hidden/01.out": "", "gen.ts": "", "notes.txt": "x" });
    expect((await problems(dir)).sort()).toEqual([
      'hints.uk.md: expected exactly 3 "## " sections with text, found 1',
      "missing gen.ts: complexity is measured on generated inputs",
      "missing tests/hidden/*.in + *.out: at least one hidden test",
      "missing wrong/<variant>/: at least one deliberately wrong solution",
      "notes.txt: unexpected in a task folder",
      "starter/ must hold exactly the editable files (solution.c), found: nothing",
      "statement.en.md: missing title in front matter",
      "tests/hidden/01.in has no pair",
    ]);
  });

  test("a function task needs a harness", async () => {
    expect(await problems(sample({ hidden: "" }))).toEqual(["missing hidden/<harness>: function tasks call the learner's code from a hidden harness"]);
  });

  test(
    "verifyTask catches a wrong solution that passes and a reference that fails",
    async () => {
      const reference = "long long sum(const int *a, int n) { long long s = 0; for (int i = 0; i < n; i++) s += a[i]; return s; }\n";
      const dir = sample({ "wrong/int-sum/solution.c": reference, "tests/visible/01.out": "7\n" });
      expect(await verifyTask(await loadTask(dir), wasm)).toEqual(["the reference gets WA on test 01 (visible)"]);
      const fixed = sample({ "wrong/int-sum/solution.c": reference });
      expect(await verifyTask(await loadTask(fixed), wasm)).toEqual(["wrong/int-sum is accepted; add a test that rejects it"]);
    },
    TIMEOUT,
  );
});
