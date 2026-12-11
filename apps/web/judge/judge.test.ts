import { commands } from "@yowasp/clang";
import { describe, expect, test } from "vitest";
import type { Artifact, CompileRequest, Fault, Runtime, RunRequest, RunResult, WasmMetrics } from "../runtime/types";
import { compileWasm, type Toolchain } from "../runtime/wasm/compile";
import { runWasm } from "../runtime/wasm/run";
import { judge, type JudgeTask } from "./judge";

const LIMITS = { work: 1e8, memoryBytes: 64 << 20, outputBytes: 1 << 20, wallMs: 60_000 };
const TIMEOUT = 600_000;

/** Node adapter over the wasm runtime functions. */
const wasm: Runtime<WasmMetrics> = {
  kind: "wasm",
  load: async () => {},
  compile: (request) => compileWasm(commands as unknown as Toolchain, request),
  run: (artifact, request) => runWasm(artifact.data, request),
  dispose: () => {},
};

/** Fake runtime: the "program" is a function of stdin; records what it was asked to do. */
function fake(program: (stdin: string) => Partial<RunResult<WasmMetrics>>) {
  const calls = { compile: [] as CompileRequest[], run: [] as RunRequest[] };
  const runtime: Runtime<WasmMetrics> = {
    kind: "wasm",
    load: async () => {},
    compile: async (request) => {
      calls.compile.push(request);
      return { ok: true, artifact: { kind: "wasm", data: new Uint8Array() } as Artifact, diagnostics: [], log: "" };
    },
    run: async (_artifact, request) => {
      calls.run.push(request);
      const n = Number(request.stdin.split(/\s/)[0]);
      return { stdout: "", stderr: "", exitCode: 0, fault: null, metrics: { kind: "wasm", work: 10 * n, heapPeakBytes: 0, stackPeakBytes: 64, wallMs: 1 }, ...program(request.stdin) };
    },
    dispose: () => {},
  };
  return { runtime, calls };
}

const task = (overrides: Partial<JudgeTask> = {}): JudgeTask => ({
  kind: "stdin",
  files: [],
  language: "c",
  std: "c17",
  optimization: "O1",
  limits: LIMITS,
  comparator: { kind: "lines" },
  tests: [
    { input: "1", expected: "1", hidden: false },
    { input: "2", expected: "2", hidden: false },
    { input: "3", expected: "3", hidden: true },
  ],
  ...overrides,
});
const echo = (stdin: string) => ({ stdout: `${stdin}\n` });
const user = [{ path: "main.c", content: "" }];

describe("verdicts", () => {
  test("AC when every test passes; run mode skips hidden tests", async () => {
    const { runtime, calls } = fake(echo);
    expect((await judge(runtime, task(), user, "submit")).verdict).toBe("AC");
    expect(calls.run).toHaveLength(3);
    const run = await judge(runtime, task(), user, "run");
    expect(run.verdict === "AC" && run.tests.map((t) => t.index)).toEqual([0, 1]);
  });

  test("WA on a visible test shows input, expected, actual and the mismatch; submit stops there", async () => {
    const { runtime, calls } = fake((s) => ({ stdout: s === "2" ? "5\n" : `${s}\n` }));
    const result = await judge(runtime, task(), user, "submit");
    expect(result.verdict).toBe("WA");
    expect(calls.run).toHaveLength(2);
    expect(result.verdict !== "CE" && result.tests[1]).toMatchObject({ hidden: false, input: "2", expected: "2", run: { stdout: "5\n" }, mismatch: { at: "line", line: 1 } });
  });

  test("a failing hidden test reveals only its index, verdict and fault", async () => {
    const { runtime } = fake((s) => ({ stdout: s === "3" ? "wrong\n" : `${s}\n` }));
    const result = await judge(runtime, task(), user, "submit");
    expect(result.verdict).toBe("WA");
    expect(result.verdict !== "CE" && result.tests[2]).toEqual({ index: 2, hidden: true, verdict: "WA", exitCode: 0, fault: null });
  });

  test.each<[Fault | null, number | null, string]>([
    [{ type: "memory-limit" }, null, "MLE"],
    [{ type: "work-limit" }, null, "TLE"],
    [{ type: "wall-limit" }, null, "TLE"],
    [{ type: "stack-overflow" }, null, "RE"],
    [{ type: "output-limit" }, null, "RE"],
    [{ type: "crash", message: "abort" }, null, "RE"],
    [null, 3, "RE"],
  ])("fault %j, exit %s → %s (output not compared)", async (fault, exitCode, verdict) => {
    const { runtime } = fake(() => ({ stdout: "1\n", fault, exitCode, ...(fault?.type === "wall-limit" && { metrics: null }) }));
    expect((await judge(runtime, task(), user, "submit")).verdict).toBe(verdict);
  });

  test("run mode runs every visible test; the first failure sets the verdict; indices are positions in the task", async () => {
    const { runtime } = fake((s) => (s === "2" ? { fault: { type: "memory-limit" }, exitCode: null } : { stdout: "x\n" }));
    const tests = [
      { input: "1", expected: "1", hidden: false },
      { input: "9", expected: "9", hidden: true },
      { input: "2", expected: "2", hidden: false },
    ];
    const result = await judge(runtime, task({ tests }), user, "run");
    expect(result.verdict).toBe("WA");
    expect(result.verdict !== "CE" && result.tests.map((t) => [t.index, t.verdict])).toEqual([
      [0, "WA"],
      [2, "MLE"],
    ]);
  });

  test("a custom checker's message never reaches a hidden test's result", async () => {
    const { runtime } = fake(() => ({ stdout: "x\n" }));
    const comparator = { kind: "custom", check: () => ({ ok: false, message: "expected 3" }) } as const;
    const result = await judge(runtime, task({ comparator, tests: [{ input: "3", expected: "3", hidden: true }] }), user, "submit");
    expect(JSON.stringify(result)).not.toContain("expected 3");
  });

  test("undefined behavior inside a task file is reported without its location", async () => {
    const ub = (file: string) => ({ fault: { type: "undefined-behavior", ub: { kind: "null-pointer-access", file, line: 4, column: 2 } } as Fault, exitCode: null });
    const files = [{ path: "harness.c", content: "" }];
    const inHarness = await judge(fake(() => ub("harness.c")).runtime, task({ files }), user, "run");
    expect(inHarness.verdict !== "CE" && inHarness.tests[0]).toMatchObject({ run: { fault: { ub: { kind: "null-pointer-access" } } } });
    expect(inHarness.verdict !== "CE" && inHarness.tests[0]!.hidden === false && inHarness.tests[0]!.run.fault).toEqual({ type: "undefined-behavior", ub: { kind: "null-pointer-access" } });
    const inUser = await judge(fake(() => ub("main.c")).runtime, task({ files }), user, "run");
    expect(inUser.verdict !== "CE" && inUser.tests[0]!.hidden === false && inUser.tests[0]!.run.fault).toMatchObject({ ub: { file: "main.c", line: 4 } });
  });

  test("stdin tasks never measure a region", async () => {
    const { runtime, calls } = fake(echo);
    await judge(runtime, task(), user, "submit");
    expect(calls.run.every((r) => r.measureRegion === false)).toBe(true);
  });

  test("task files win over a user file at the same path; function tasks measure the region", async () => {
    const { runtime, calls } = fake(echo);
    const harness = { path: "harness.c", content: "task" };
    await judge(runtime, task({ kind: "function", files: [harness] }), [...user, { path: "Harness.c", content: "user" }], "run");
    expect(calls.compile[0]!.files).toEqual([...user, harness]);
    expect(calls.run.every((r) => r.measureRegion)).toBe(true);
  });
});

describe("complexity on submit", () => {
  const complexity = { sizes: [1000, 2000, 4000, 8000, 16000], generate: (n: number) => ({ input: `${n}`, expected: `${n}` }), time: "O(n)", memory: "O(1)" } as const;

  test("measured on generator sizes and compared to the ideal", async () => {
    const { runtime } = fake(echo);
    const result = await judge(runtime, task({ complexity }), user, "submit");
    expect(result.verdict === "AC" && result.complexity).toMatchObject({
      time: { class: "O(n)" },
      memory: { class: "O(1)" },
      vsIdeal: { time: 0, memory: 0 },
    });
    const stricter = await judge(runtime, task({ complexity: { ...complexity, time: "O(log n)" } }), user, "submit");
    expect(stricter).toMatchObject({ verdict: "AC", complexity: { vsIdeal: { time: 1 } } });
  });

  test("not measured after a failed test, in run mode, or without declared complexity", async () => {
    const { runtime, calls } = fake((s) => ({ stdout: s === "1" ? "x\n" : `${s}\n` }));
    await judge(runtime, task({ complexity }), user, "submit");
    await judge(runtime, task({ complexity, tests: [] }), user, "run");
    expect(calls.run.map((r) => r.stdin)).toEqual(["1"]);
  });

  test("not measured on a runtime without wasm metrics", async () => {
    const { runtime, calls } = fake(echo);
    const result = await judge({ ...runtime, kind: "linux" } as unknown as Runtime<WasmMetrics>, task({ complexity }), user, "submit");
    expect(result).toMatchObject({ verdict: "AC" });
    expect(result.verdict !== "CE" && result.complexity).toBeUndefined();
    expect(calls.run).toHaveLength(3);
  });

  test("wrong output at a generator size is WA", async () => {
    const { runtime } = fake((s) => ({ stdout: Number(s) > 2000 ? "0\n" : `${s}\n` }));
    expect(await judge(runtime, task({ complexity }), user, "submit")).toMatchObject({ verdict: "WA", failedSize: { n: 4000, verdict: "WA" } });
  });

  test("a limit at a large size keeps AC: measured on the sizes that finished", async () => {
    const sizes = [1000, 2000, 4000, 8000, 16000, 32000, 64000];
    const { runtime } = fake((s) => (Number(s) >= 32000 ? { fault: { type: "work-limit" }, exitCode: null } : echo(s)));
    const result = await judge(runtime, task({ complexity: { ...complexity, sizes } }), user, "submit");
    expect(result).toMatchObject({ verdict: "AC", failedSize: { n: 32000, verdict: "TLE" }, complexity: { time: { class: "O(n)" } } });
    expect(result.verdict !== "CE" && result.complexity!.samples).toHaveLength(5);
    const tooFew = await judge(runtime, task({ complexity: { ...complexity, sizes: sizes.slice(2) } }), user, "submit");
    expect(tooFew).toMatchObject({ verdict: "AC", failedSize: { n: 32000 } });
    expect(tooFew.verdict !== "CE" && tooFew.complexity).toBeUndefined();
  });

  test("a runtime error at a generator size sets the verdict", async () => {
    const { runtime } = fake((s) => (s === "8000" ? { fault: { type: "stack-overflow" }, exitCode: null } : echo(s)));
    const result = await judge(runtime, task({ complexity }), user, "submit");
    expect(result).toMatchObject({ verdict: "RE", failedSize: { n: 8000, verdict: "RE", fault: { type: "stack-overflow" } } });
    expect(result.verdict !== "CE" && result.complexity).toBeUndefined();
  });
});

describe("end to end with a sample function task on the wasm runtime", () => {
  const harness = `#include <stdio.h>
#include <stdlib.h>
#include <embeddit.h>
long long sum(const int *a, int n);
int main(void) {
  int n; if (scanf("%d", &n) != 1) return 1;
  int *a = malloc(n * sizeof *a); for (int i = 0; i < n; i++) if (scanf("%d", &a[i]) != 1) return 1;
  embeddit_measure_begin(); long long s = sum(a, n); embeddit_measure_end();
  printf("%lld\\n", s); free(a); return 0; }
`;
  const generate = (n: number) => {
    const values = Array.from({ length: n }, (_, i) => (i * 7919) % 1000);
    return { input: `${n}\n${values.join(" ")}\n`, expected: `${values.reduce((a, b) => a + b, 0)}\n` };
  };
  const sample = task({
    kind: "function",
    files: [{ path: "harness.c", content: harness }],
    tests: [
      { input: "3\n1 2 3\n", expected: "6", hidden: false },
      { input: "0\n", expected: "0", hidden: false },
      { input: "4\n-5 5 2000000000 2000000000\n", expected: "4000000000", hidden: true },
    ],
    complexity: { sizes: [256, 512, 1024, 2048, 4096, 8192], generate, time: "O(n)", memory: "O(1)" },
  });
  const solution = (body: string) => [{ path: "solution.c", content: `long long sum(const int *a, int n) { ${body} }` }];

  test(
    "reference: AC, O(n) time, O(1) memory",
    async () => {
      const result = await judge(wasm, sample, solution("long long s = 0; for (int i = 0; i < n; i++) s += a[i]; return s;"), "submit");
      expect(result).toMatchObject({ verdict: "AC", complexity: { time: { class: "O(n)" }, memory: { class: "O(1)" }, vsIdeal: { time: 0, memory: 0 } } });
    },
    TIMEOUT,
  );

  test(
    "quadratic but correct: AC, worse than the ideal",
    async () => {
      const result = await judge(wasm, sample, solution("long long s = 0; for (int i = 0; i < n; i++) for (int j = 0; j <= i; j++) if (j == i) s += a[i]; return s;"), "submit");
      expect(result).toMatchObject({ verdict: "AC", complexity: { time: { class: "O(n²)" }, vsIdeal: { time: 1 } } });
    },
    TIMEOUT,
  );

  test(
    "special-cases large inputs: WA at a generator size",
    async () => {
      const result = await judge(wasm, sample, solution("if (n > 100) return 0; long long s = 0; for (int i = 0; i < n; i++) s += a[i]; return s;"), "submit");
      expect(result).toMatchObject({ verdict: "WA", failedSize: { n: 256, verdict: "WA" } });
    },
    TIMEOUT,
  );

  test(
    "int overflow on the hidden test: RE with the UB kind, nothing else revealed",
    async () => {
      const result = await judge(wasm, sample, solution("int s = 0; for (int i = 0; i < n; i++) s += a[i]; return s;"), "submit");
      expect(result.verdict).toBe("RE");
      expect(result.verdict !== "CE" && result.tests[2]).toEqual({
        index: 2,
        hidden: true,
        verdict: "RE",
        exitCode: null,
        fault: { type: "undefined-behavior", ub: { kind: "signed-integer-overflow", file: "solution.c", line: 1, column: expect.any(Number) } },
      });
    },
    TIMEOUT,
  );

  test(
    "compile error: CE with diagnostics",
    async () => {
      const result = await judge(wasm, sample, solution("return s;"), "submit");
      expect(result.verdict).toBe("CE");
      expect(result.verdict === "CE" && result.compile.diagnostics[0]).toMatchObject({ file: "solution.c", line: 1, severity: "error" });
    },
    TIMEOUT,
  );

  test(
    "infinite loop: TLE",
    async () => {
      const result = await judge(wasm, sample, solution("long long s = 0; for (int i = 0; i < n; i += 0) s += a[i]; return s;"), "submit");
      expect(result.verdict).toBe("TLE");
    },
    TIMEOUT,
  );
});
