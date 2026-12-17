/**
 * Turns a loaded task into the judge's input, and checks a task the way the site will judge it:
 * the reference passes every test with the declared complexity, and every wrong/<variant> is rejected.
 */
import { judge, type JudgeTask } from "@embeddit/judge";
import type { Runtime } from "@embeddit/runtime";
import type { Task } from "./task.ts";

/**
 * Expected output at each generator size comes from running the reference, so a submission cannot special-case
 * large inputs. The reference is compiled once per JudgeTask.
 */
export const judgeTask = (task: Task, runtime: Runtime, std = task.std.default): JudgeTask => {
  const base: JudgeTask = {
    kind: task.kind,
    files: [...task.hidden, ...task.provided],
    language: task.language,
    std,
    optimization: task.optimization,
    limits: task.limits,
    comparator: task.comparatorImpl,
    tests: task.tests,
  };
  const { complexity, generate } = task;
  if (!complexity || !generate) return base;

  let reference: ReturnType<Runtime["compile"]> | null = null;
  return {
    ...base,
    complexity: {
      ...complexity,
      async generate(n) {
        const input = generate(n);
        reference ??= runtime.compile({ ...base, files: [...task.reference, ...base.files] });
        const compiled = await reference;
        if (!compiled.ok) throw new Error(`the reference does not compile: ${compiled.log}`);
        const run = await runtime.run(compiled.artifact, { stdin: input, limits: task.limits, measureRegion: task.kind === "function" });
        if (run.fault || run.exitCode !== 0) throw new Error(`the reference fails at n = ${n}`);
        return { input, expected: run.stdout };
      },
    },
  };
};

/** Problems with the task's solutions; empty when the task is sound. */
export const verifyTask = async (task: Task, runtime: Runtime): Promise<string[]> => {
  const problems: string[] = [];
  const jt = judgeTask(task, runtime);
  const reference = await judge(runtime, jt, task.reference, "submit");
  if (reference.verdict !== "AC") {
    const failing = "tests" in reference ? reference.tests.find((t) => t.verdict !== "AC") : undefined;
    const test = failing && task.tests[failing.index]!;
    const where = test ? ` on test ${test.name} (${test.hidden ? "hidden" : "visible"})` : "";
    const size = "failedSize" in reference && reference.failedSize ? ` at n = ${reference.failedSize.n}` : "";
    problems.push(`the reference gets ${reference.verdict}${where}${size}`);
  } else if (task.complexity) {
    const measured = "complexity" in reference ? reference.complexity : undefined;
    if (!measured) problems.push("the reference finished fewer than 5 generator sizes");
    else {
      for (const axis of ["time", "memory"] as const) {
        const got = measured[axis].class;
        if (got !== task.complexity[axis]) problems.push(`declared ${axis} ${task.complexity[axis]}, the reference measures ${got ?? `between ${measured[axis].nearest.join(" and ")}`}`);
      }
    }
  }
  for (const wrong of task.wrong) {
    const files = task.reference.map((f) => wrong.files.find((w) => w.path === f.path) ?? f);
    // Judged with the generator sizes too, as on the site: a solution that special-cases large inputs fails there.
    const result = await judge(runtime, jt, files, "submit");
    if (result.verdict === "AC") problems.push(`wrong/${wrong.variant} is accepted; add a test that rejects it`);
  }
  return problems;
};
