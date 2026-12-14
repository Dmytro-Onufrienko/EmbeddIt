// End-to-end: real programs compiled and run by the wasm runtime, classified from deterministic metrics.
import { commands } from "@yowasp/clang";
import { describe, expect, test } from "vitest";
import { compileWasm, type Toolchain } from "../runtime/wasm/compile";
import { runWasm } from "../runtime/wasm/run";
import { classify, type ComplexityClass } from "./complexity";

const TIMEOUT = 600_000;
const LIMITS = { work: 5e9, memoryBytes: 256 << 20, outputBytes: 1 << 20, wallMs: 60_000 };

async function build(files: Record<string, string>) {
  const result = await compileWasm(commands as unknown as Toolchain, {
    files: Object.entries(files).map(([path, content]) => ({ path, content })),
    language: "c",
    std: "c17",
    optimization: "O1",
  });
  if (!result.ok) throw new Error(result.log);
  return result.artifact.data;
}

/** Deterministic pseudo-random input: n, then n numbers in [0, 10⁶). Math.imul keeps the LCG exact in 32 bits. */
const input = (n: number, seed = 12345) => {
  let s = seed >>> 0;
  const values: number[] = [];
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    values.push((s >>> 8) % 1_000_000);
  }
  return `${n}\n${values.join(" ")}\n`;
};

async function measure(wasm: Uint8Array, sizes: number[], stdin: (n: number) => string, functionTask = false): Promise<{ time: ComplexityClass | null; memory: ComplexityClass | null }> {
  const runs = [];
  for (const n of sizes) {
    const r = await runWasm(wasm, { stdin: stdin(n), limits: LIMITS, measureRegion: functionTask });
    if (r.fault || r.exitCode !== 0) throw new Error(`n=${n}: ${JSON.stringify(r.fault)} exit ${r.exitCode}`);
    runs.push({ n, work: r.metrics!.work, memory: r.metrics!.heapPeakBytes + r.metrics!.stackPeakBytes });
  }
  return {
    time: classify(runs.map((r) => ({ n: r.n, value: r.work }))).class,
    memory: classify(runs.map((r) => ({ n: r.n, value: r.memory }))).class,
  };
}

const READ = `int n; if (scanf("%d", &n) != 1) return 1;`;
const READ_ARRAY = `${READ} int *a = malloc(n * sizeof *a); for (int i = 0; i < n; i++) if (scanf("%d", &a[i]) != 1) return 1;`;
const HEAD = "#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n";
const doubling = [1000, 2000, 4000, 8000, 16000, 32000];

describe("stdin programs (the spike table from Gate 0)", () => {
  const cases: [string, string, ComplexityClass, ComplexityClass, number[]?][] = [
    ["sum of input", `${HEAD}int main(void) { ${READ} long long s = 0; for (int i = 0; i < n; i++) { int x; if (scanf("%d", &x) != 1) return 1; s += x; } printf("%lld\\n", s); return 0; }`, "O(n)", "O(1)"],
    ["store then sum", `${HEAD}int main(void) { ${READ_ARRAY} long long s = 0; for (int i = 0; i < n; i++) s += a[i]; printf("%lld\\n", s); free(a); return 0; }`, "O(n)", "O(n)"],
    ["qsort", `${HEAD}static int cmp(const void *x, const void *y) { int p = *(const int *)x, q = *(const int *)y; return (p > q) - (p < q); }\nint main(void) { ${READ_ARRAY} qsort(a, n, sizeof *a, cmp); printf("%d\\n", a[n / 2]); free(a); return 0; }`, "O(n log n)", "O(n)"],
    ["merge sort", `${HEAD}static void sort(int *a, int *t, int lo, int hi) { if (hi - lo < 2) return; int mid = (lo + hi) / 2; sort(a, t, lo, mid); sort(a, t, mid, hi); int i = lo, j = mid, k = lo; while (i < mid || j < hi) t[k++] = (j >= hi || (i < mid && a[i] <= a[j])) ? a[i++] : a[j++]; memcpy(a + lo, t + lo, (hi - lo) * sizeof *a); }\nint main(void) { ${READ_ARRAY} int *t = malloc(n * sizeof *t); sort(a, t, 0, n); printf("%d\\n", a[n / 2]); free(t); free(a); return 0; }`, "O(n log n)", "O(n)"],
    ["bubble sort", `${HEAD}int main(void) { ${READ_ARRAY} for (int i = 0; i < n; i++) for (int j = 0; j + 1 < n - i; j++) if (a[j] > a[j + 1]) { int t = a[j]; a[j] = a[j + 1]; a[j + 1] = t; } printf("%d\\n", a[n / 2]); free(a); return 0; }`, "O(n²)", "O(n)", [250, 500, 1000, 2000, 4000]],
    ["triple loop", `${HEAD}int main(void) { ${READ} long long s = 0; for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) for (int k = 0; k < n; k++) s += (i ^ j ^ k) & 1; printf("%lld\\n", s); return 0; }`, "O(n³)", "O(1)", [20, 40, 80, 160, 320]],
    // No locals array: the frames live in wasm locals only, measured through the call-depth units.
    ["recursion n deep", `${HEAD}static int depth(int n) { return n == 0 ? 0 : 1 + depth(n - 1); }\nint main(void) { ${READ} printf("%d\\n", depth(n)); return 0; }`, "O(n)", "O(n)", [100, 200, 400, 800, 1600]],
    ["naive Fibonacci", `${HEAD}static long fib(int n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }\nint main(void) { ${READ} printf("%ld\\n", fib(n)); return 0; }`, "O(cⁿ)", "O(n)", [14, 16, 18, 20, 22, 24]],
    ["quicksort on sorted input (worst case)", `${HEAD}static void qs(int *a, int lo, int hi) { if (lo >= hi) return; int p = a[hi], i = lo; for (int j = lo; j < hi; j++) if (a[j] < p) { int t = a[i]; a[i] = a[j]; a[j] = t; i++; } int t = a[i]; a[i] = a[hi]; a[hi] = t; qs(a, lo, i - 1); qs(a, i + 1, hi); }\nint main(void) { ${READ} int *a = malloc(n * sizeof *a); for (int i = 0; i < n; i++) a[i] = i; qs(a, 0, n - 1); printf("%d\\n", a[n / 2]); free(a); return 0; }`, "O(n²)", "O(n)", [100, 150, 200, 300, 400, 500]],
    ["memcpy n×64", `${HEAD}int main(void) { ${READ} char *a = calloc(n, 64), *b = malloc((size_t)n * 64); memcpy(b, a, (size_t)n * 64); printf("%d\\n", b[0]); free(a); free(b); return 0; }`, "O(n)", "O(n)"],
  ];
  test.each(cases)(
    "%s: time %s, memory %s",
    async (_name, source, time, memory, sizes) => {
      const wasm = await build({ "main.c": source });
      // Every program gets n and n numbers; those that only need n ignore the rest.
      expect(await measure(wasm, sizes ?? doubling, input)).toEqual({ time, memory });
    },
    TIMEOUT,
  );
});

describe("function tasks (only the call is measured)", () => {
  const harness = `${HEAD}#include <embeddit.h>\nlong solve(const int *a, int n, int x);\nint main(void) { ${READ} int x; if (scanf("%d", &x) != 1) return 1; int *a = malloc(n * sizeof *a); for (int i = 0; i < n; i++) a[i] = 2 * i;\n  embeddit_measure_begin(); long r = solve(a, n, x); embeddit_measure_end(); printf("%ld\\n", r); free(a); return 0; }\n`;
  const cases: [string, string, ComplexityClass, number[], (n: number) => string][] = [
    ["binary search", `long solve(const int *a, int n, int x) { int lo = 0, hi = n; while (lo < hi) { int mid = lo + (hi - lo) / 2; if (a[mid] < x) lo = mid + 1; else hi = mid; } return lo; }`, "O(log n)", [1 << 10, 1 << 13, 1 << 16, 1 << 19, 1 << 22], (n) => `${n} ${n - 1}\n`],
    ["trial division primality of x", `long solve(const int *a, int n, int x) { (void)a; (void)n; if (x < 2) return 0; for (long d = 2; d * d <= x; d++) if (x % d == 0) return 0; return 1; }`, "O(√n)", [10007, 100003, 1000003, 10000019, 100000007], (n) => `1 ${n}\n`],
    ["linear scan", `long solve(const int *a, int n, int x) { long c = 0; for (int i = 0; i < n; i++) c += a[i] == x; return c; }`, "O(n)", doubling, (n) => `${n} 5\n`],
  ];
  test.each(cases)(
    "%s: time %s",
    async (_name, solution, time, sizes, stdin) => {
      const wasm = await build({ "main.c": harness, "solution.c": solution });
      const { time: measured, memory } = await measure(wasm, sizes, stdin, true);
      expect(measured).toBe(time);
      expect(memory).toBe("O(1)");
    },
    TIMEOUT,
  );
});

describe("harder programs", () => {
  test(
    "own quicksort as a whole stdin program (reading the input included)",
    async () => {
      const wasm = await build({
        "main.c": `${HEAD}static void qs(int *a, int lo, int hi) { while (lo < hi) { int p = a[(lo + hi) / 2], i = lo, j = hi; while (i <= j) { while (a[i] < p) i++; while (a[j] > p) j--; if (i <= j) { int t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; } } if (j - lo < hi - i) { qs(a, lo, j); lo = i; } else { qs(a, i, hi); hi = j; } } }\nint main(void) { ${READ_ARRAY} qs(a, 0, n - 1); printf("%d\\n", a[n / 2]); free(a); return 0; }`,
      });
      for (const seed of [1, 12345, 99991]) expect((await measure(wasm, doubling, (n) => input(n, seed))).time).toBe("O(n log n)");
    },
    TIMEOUT,
  );

  test(
    "own quicksort on random input, measured as a function task",
    async () => {
      const wasm = await build({
        "main.c": `${HEAD}#include <embeddit.h>\nvoid qs(int *a, int lo, int hi);\nint main(void) { ${READ_ARRAY} embeddit_measure_begin(); qs(a, 0, n - 1); embeddit_measure_end(); printf("%d\\n", a[n / 2]); free(a); return 0; }`,
        "solution.c": `void qs(int *a, int lo, int hi) { while (lo < hi) { int p = a[(lo + hi) / 2], i = lo, j = hi; while (i <= j) { while (a[i] < p) i++; while (a[j] > p) j--; if (i <= j) { int t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; } } if (j - lo < hi - i) { qs(a, lo, j); lo = i; } else { qs(a, i, hi); hi = j; } } }`,
      });
      const { time } = await measure(wasm, doubling, input, true);
      expect(time).toBe("O(n log n)");
    },
    TIMEOUT,
  );

  test(
    "hash set with table doubling",
    async () => {
      const wasm = await build({
        "main.c": `${HEAD}static unsigned *t; static size_t cap = 16, used;\nstatic void put(unsigned k);\nstatic void grow(void) { unsigned *old = t; size_t oc = cap; cap *= 2; t = calloc(cap, sizeof *t); used = 0; for (size_t i = 0; i < oc; i++) if (old[i]) put(old[i]); free(old); }\nstatic void put(unsigned k) { if (2 * (used + 1) > cap) grow(); size_t h = (k * 2654435761u) & (cap - 1); while (t[h] && t[h] != k) h = (h + 1) & (cap - 1); if (!t[h]) { t[h] = k; used++; } }\nint main(void) { ${READ} t = calloc(cap, sizeof *t); for (int i = 0; i < n; i++) { int x; if (scanf("%d", &x) != 1) return 1; put((unsigned)x + 1); } printf("%zu\\n", used); free(t); return 0; }`,
      });
      expect(await measure(wasm, doubling, input)).toEqual({ time: "O(n)", memory: "O(n)" });
    },
    TIMEOUT,
  );
});

test(
  "the class does not depend on the generator seed or on the exact sizes",
  async () => {
    const wasm = await build({
      "main.c": `${HEAD}static int cmp(const void *x, const void *y) { int p = *(const int *)x, q = *(const int *)y; return (p > q) - (p < q); }\nint main(void) { ${READ_ARRAY} qsort(a, n, sizeof *a, cmp); printf("%d\\n", a[0]); free(a); return 0; }`,
    });
    const results = new Set<string>();
    for (const seed of [1, 7, 12345, 99991]) {
      for (const start of [1000, 1300, 1700]) {
        const sizes = Array.from({ length: 5 }, (_, i) => start * 2 ** i);
        results.add(JSON.stringify(await measure(wasm, sizes, (n) => input(n, seed))));
      }
    }
    expect([...results]).toEqual([JSON.stringify({ time: "O(n log n)", memory: "O(n)" })]);
  },
  TIMEOUT,
);
