/**
 * Judge: compiles a submission, runs it on a task's tests, maps each run to a verdict (the `Fault` table in
 * @embeddit/runtime types.ts), and on submit measures complexity on the generator sizes.
 * Depends only on the `Runtime` contract, so the UI and a content verifier can share it.
 *
 * Hidden tests: their results carry the index, the verdict and the fault, never the input,
 * expected or actual output, or a mismatch excerpt (which contains expected data). Undefined behavior inside
 * a task file (the hidden harness) is reported without its location.
 */
import type { CompileRequest, CompileResult, Fault, Limits, Metrics, Runtime, RunRequest, RunResult, SourceFile } from "@embeddit/runtime";
import { compareOutput, type Comparator, type Mismatch } from "./compare.ts";
import { classify, compareClasses, MIN_SIZES, type Classification, type ComplexityClass } from "./complexity.ts";

export type Verdict = "AC" | "WA" | "CE" | "RE" | "MLE" | "TLE";

export type TestCase = { input: string; expected: string; hidden: boolean; name?: string };

export type JudgeTask = {
  /** Function tasks: the harness marks the call, and only the call is measured. */
  kind: "stdin" | "function";
  /** Task files compiled with the user's (e.g. the hidden harness.c); a user file at the same path is ignored. */
  files: SourceFile[];
  language: CompileRequest["language"];
  std: string;
  optimization: CompileRequest["optimization"];
  limits: Limits;
  comparator: Comparator;
  tests: TestCase[];
  /** wasm tasks only: generator sizes and the declared ideal classes. */
  complexity?: {
    sizes: readonly number[];
    /**
     * Deterministic (fixed seed): the same n always gives the same case. `expected` is the reference
     * solution's output (the task page runs the reference), so a program cannot special-case large inputs.
     */
    generate: (n: number) => { input: string; expected: string } | Promise<{ input: string; expected: string }>;
    time: ComplexityClass;
    memory: ComplexityClass;
  };
};

export type TestResult =
  | { index: number; hidden: false; verdict: Verdict; input: string; expected: string; run: RunResult; mismatch: Mismatch | null }
  | { index: number; hidden: true; verdict: Verdict; exitCode: number | null; fault: Fault | null };

export type SizeSample = { n: number; work: number; memoryBytes: number; wallMs: number };

export type ComplexityResult = {
  samples: SizeSample[];
  time: Classification;
  memory: Classification;
  /** Measured class vs the declared ideal: -1 better, 0 equal, 1 worse; null when "between classes". */
  vsIdeal: { time: -1 | 0 | 1 | null; memory: -1 | 0 | 1 | null };
};

export type JudgeResult =
  | { verdict: "CE"; compile: CompileResult & { ok: false } }
  | {
      verdict: Verdict;
      compile: CompileResult & { ok: true };
      /**
       * Run: every visible test. Submit: tests in order up to and including the first failure.
       * `index` is the position in the task's full test list, so "test N" names the same test in both modes.
       */
      tests: TestResult[];
      /**
       * The first generator size that did not finish cleanly. Wrong output or a runtime error there sets the
       * verdict (WA, RE); a limit (TLE, MLE) does not: limits only guard against hangs, so a correct
       * but slow program keeps AC and is measured on the sizes it finished.
       */
      failedSize?: { n: number; verdict: Verdict; exitCode: number | null; fault: Fault | null };
      /** Submit with all tests accepted on a wasm task that declares complexity, if enough sizes finished. */
      complexity?: ComplexityResult;
    };

/** Verdict of one run (types.ts table); `null` when the program ended normally and its output must be checked. */
export const faultVerdict = (run: RunResult): Exclude<Verdict, "AC" | "WA" | "CE"> | null => {
  switch (run.fault?.type) {
    case undefined:
      return run.exitCode === 0 ? null : "RE";
    case "memory-limit":
      return "MLE";
    case "work-limit":
    case "wall-limit":
      return "TLE";
    default:
      return "RE";
  }
};

/** The program as compiled: user files plus task files, which win over a user file at the same path. */
export const compileRequest = (task: JudgeTask, user: SourceFile[]): CompileRequest => {
  const taken = new Set(task.files.map((f) => f.path.toLowerCase()));
  const files = [...user.filter((f) => !taken.has(f.path.toLowerCase())), ...task.files];
  return { files, language: task.language, std: task.std, optimization: task.optimization };
};

/** Run request for one input of this task (also "Run with custom stdin"). */
export const runRequest = (task: JudgeTask, stdin: string): RunRequest => {
  return { stdin, limits: task.limits, measureRegion: task.kind === "function" };
};

/** Drops the location of undefined behavior inside a task file: the user cannot see those files. */
export const hideTaskFiles = <R extends RunResult>(task: JudgeTask, run: R): R => {
  const fault = run.fault;
  if (fault?.type !== "undefined-behavior" || !task.files.some((f) => f.path === fault.ub.file)) return run;
  return { ...run, fault: { type: "undefined-behavior", ub: { kind: fault.ub.kind } } };
};

export const judge = async <M extends Metrics>(runtime: Runtime<M>, task: JudgeTask, user: SourceFile[], mode: "run" | "submit"): Promise<JudgeResult> => {
  const compile = await runtime.compile(compileRequest(task, user));
  if (!compile.ok) return { verdict: "CE", compile };
  const run = async (stdin: string) => hideTaskFiles(task, await runtime.run(compile.artifact, runRequest(task, stdin)));
  const check = (result: RunResult, input: string, expected: string) => {
    const fault = faultVerdict(result);
    const comparison = fault ? null : compareOutput(task.comparator, input, expected, result.stdout);
    const mismatch = comparison && !comparison.ok ? comparison.mismatch : null;
    return { verdict: (fault ?? (mismatch ? "WA" : "AC")) as Verdict, mismatch };
  };

  const tests: TestResult[] = [];
  let verdict: Verdict = "AC";
  for (const [index, test] of task.tests.entries()) {
    if (mode === "run" && test.hidden) continue;
    const result = await run(test.input);
    const { verdict: own, mismatch } = check(result, test.input, test.expected);
    tests.push(
      test.hidden
        ? { index, hidden: true, verdict: own, exitCode: result.exitCode, fault: result.fault }
        : { index, hidden: false, verdict: own, input: test.input, expected: test.expected, run: result, mismatch },
    );
    if (own !== "AC" && verdict === "AC") verdict = own;
    if (own !== "AC" && mode === "submit") break;
  }
  if (verdict !== "AC" || mode === "run" || !task.complexity || runtime.kind !== "wasm") return { verdict, compile, tests };

  const samples: SizeSample[] = [];
  let failedSize: Extract<JudgeResult, { tests: unknown }>["failedSize"];
  for (const n of task.complexity.sizes) {
    const { input, expected } = await task.complexity.generate(n);
    const result = await run(input);
    const own = check(result, input, expected).verdict;
    if (own !== "AC") {
      failedSize = { n, verdict: own, exitCode: result.exitCode, fault: result.fault };
      if (own === "TLE" || own === "MLE") break;
      return { verdict: own, compile, tests, failedSize };
    }
    const metrics = result.metrics!;
    if (metrics.kind !== "wasm") throw new Error("complexity needs wasm metrics");
    samples.push({ n, work: metrics.work, memoryBytes: metrics.heapPeakBytes + metrics.stackPeakBytes, wallMs: metrics.wallMs });
  }
  if (samples.length < MIN_SIZES) return { verdict, compile, tests, failedSize };
  const time = classify(samples.map((s) => ({ n: s.n, value: s.work })));
  const memory = classify(samples.map((s) => ({ n: s.n, value: s.memoryBytes })));
  const versus = (c: Classification, ideal: ComplexityClass) => (c.class ? compareClasses(c.class, ideal) : null);
  const vsIdeal = { time: versus(time, task.complexity.time), memory: versus(memory, task.complexity.memory) };
  return { verdict, compile, tests, failedSize, complexity: { samples, time, memory, vsIdeal } };
};
