import { commands } from "@yowasp/clang";
import { describe, expect, test } from "vitest";
import type { Limits, OptimizationLevel } from "../types.ts";
import { compileWasm, type Toolchain } from "./compile.ts";
import { runWasm } from "./run.ts";

const TIMEOUT = 300_000;
const LIMITS: Limits = { work: 50_000_000, memoryBytes: 64 << 20, outputBytes: 1 << 20, wallMs: 10_000 };

const program = async (source: string, language = "c", extra: Record<string, string> = {}, optimization: OptimizationLevel = "O1") => {
  const main = language === "c" ? "main.c" : "main.cpp";
  const result = await compileWasm(commands as unknown as Toolchain, {
    files: [{ path: main, content: source }, ...Object.entries(extra).map(([path, content]) => ({ path, content }))],
    language,
    std: language === "c" ? "c17" : "c++20",
    optimization,
  });
  if (!result.ok) throw new Error(result.log);
  return result.artifact.data;
};

const exec = async (source: string, stdin = "", limits: Partial<Limits> = {}) =>
  runWasm(await program(source), { stdin, limits: { ...LIMITS, ...limits } });

describe("normal runs", () => {
  test(
    "stdin to stdout and stderr, UTF-8 both ways, exit code 0",
    async () => {
      const result = await exec(
        `#include <stdio.h>\nint main(void) { char s[64]; if (!fgets(s, sizeof s, stdin)) return 1; printf("Привіт, %s", s); fprintf(stderr, "лог\\n"); return 0; }`,
        "світ\n",
      );
      expect(result).toMatchObject({ stdout: "Привіт, світ\n", stderr: "лог\n", exitCode: 0, fault: null });
      expect(result.metrics).toMatchObject({ kind: "wasm" });
      expect(result.metrics!.work).toBeGreaterThan(0);
    },
    TIMEOUT,
  );

  test(
    "a nonzero exit code is not a fault (the judge maps it to RE)",
    async () => {
      const result = await exec(`#include <stdlib.h>\nint main(void) { exit(3); }`);
      expect(result).toMatchObject({ exitCode: 3, fault: null });
    },
    TIMEOUT,
  );

  test(
    "files in the in-memory folder can be written and read back",
    async () => {
      const result = await exec(`#include <stdio.h>
int main(void) { FILE *f = fopen("data.txt", "w"); fprintf(f, "42\\n"); fclose(f);
  int x = 0; f = fopen("data.txt", "r"); if (fscanf(f, "%d", &x) != 1) return 1; fclose(f);
  if (fopen("missing.txt", "r") != NULL) return 2; printf("%d\\n", x); return 0; }`);
      expect(result).toMatchObject({ stdout: "42\n", exitCode: 0 });
    },
    TIMEOUT,
  );


  test(
    "sleep() advances the simulated clock without waiting",
    async () => {
      const started = performance.now();
      const result = await exec(`#include <stdio.h>\n#include <time.h>\n#include <unistd.h>\nint main(void) { time_t a = time(NULL); sleep(5); printf("%ld\\n", (long)(time(NULL) - a)); return 0; }`);
      expect(result).toMatchObject({ stdout: "5\n", exitCode: 0 });
      expect(performance.now() - started).toBeLessThan(3000);
    },
    TIMEOUT,
  );

  test(
    "a WASI call with a bad buffer returns an error to the program instead of failing the run",
    async () => {
      const result = await exec(
        `#include <stdio.h>\n#include <stdint.h>\n#include <unistd.h>\nint main(void) { long n = read(0, (void *)(uintptr_t)0x7ffffff0, 16); printf("%ld\\n", n); return 0; }`,
        "data",
      );
      expect(result).toMatchObject({ stdout: "-1\n", exitCode: 0, fault: null });
    },
    TIMEOUT,
  );

  test(
    "time, clock and rand are deterministic: same output and metrics on every run",
    async () => {
      const wasm = await program(`#include <stdio.h>
#include <stdlib.h>
#include <time.h>
int main(void) { srand((unsigned)time(NULL)); long s = 0; for (int i = 0; i < 1000; i++) s += rand() % 10;
  printf("%ld %ld %d\\n", (long)time(NULL), s, clock() > 0); return 0; }`);
      const runs = await Promise.all([1, 2, 3].map(() => runWasm(wasm, { stdin: "", limits: LIMITS })));
      expect(new Set(runs.map((r) => r.stdout)).size).toBe(1);
      expect(new Set(runs.map((r) => r.metrics!.work)).size).toBe(1);
      expect(runs[0]!.stdout).toMatch(/^17672256\d\d /); // simulated clock starts at 2026-01-01
    },
    TIMEOUT,
  );
});

describe("faults", () => {
  test(
    "undefined behavior, with its location",
    async () => {
      const result = await exec(`#include <limits.h>\nint main(int argc, char **argv) {\n  (void)argv;\n  return argc + INT_MAX;\n}`);
      expect(result).toMatchObject({
        exitCode: null,
        fault: { type: "undefined-behavior", ub: { kind: "signed-integer-overflow", file: "main.c", line: 4 } },
      });
    },
    TIMEOUT,
  );

  test(
    "memory limit",
    async () => {
      const result = await exec(`#include <stdlib.h>\nint main(void) { for (;;) { char *p = malloc(1 << 20); p[0] = 1; } }`, "", { memoryBytes: 8 << 20 });
      expect(result).toMatchObject({ exitCode: null, fault: { type: "memory-limit" } });
      expect(result.metrics!.heapPeakBytes).toBe(8 << 20);
    },
    TIMEOUT,
  );

  test(
    "work limit stops an endless loop deterministically",
    async () => {
      const wasm = await program(`int main(void) { volatile int x = 0; for (;;) x++; }`);
      const results = await Promise.all([1, 2].map(() => runWasm(wasm, { stdin: "", limits: { ...LIMITS, work: 1_000_000 } })));
      expect(results[0]).toMatchObject({ exitCode: null, fault: { type: "work-limit" } });
      expect(results[0]!.metrics!.work).toBe(1_000_001);
      expect(results[1]!.metrics!.work).toBe(1_000_001);
    },
    TIMEOUT,
  );

  test(
    "output limit",
    async () => {
      const result = await exec(`#include <stdio.h>\nint main(void) { for (;;) printf("spam\\n"); }`, "", { outputBytes: 10_000 });
      expect(result).toMatchObject({ exitCode: null, fault: { type: "output-limit" } });
      expect(result.stdout.length).toBeLessThanOrEqual(10_000);
    },
    TIMEOUT,
  );


  test.each([
    ["freopen of stdout to a file", `#include <stdio.h>\nint main(void) { freopen("out.txt", "w", stdout); for (int i = 0; i < 400000; i++) fputs("0123456789", stdout); return 0; }`],
    ["a seek to 1 GB and one byte", `#include <stdio.h>\nint main(void) { FILE *f = fopen("sparse.bin", "wb"); fseek(f, 1000000000L, SEEK_SET); fputc(1, f); fclose(f); return 0; }`],
    ["ftruncate to 1.5 GB", `#define _POSIX_C_SOURCE 200809L\n#include <stdio.h>\n#include <unistd.h>\nint main(void) { FILE *f = fopen("t.bin", "wb"); ftruncate(fileno(f), 1500000000L); fclose(f); return 0; }`],
  ])(
    "file growth is charged before allocating: %s",
    async (_name, source) => {
      const result = await exec(source, "", { outputBytes: 1 << 20 });
      expect(result).toMatchObject({ exitCode: null, fault: { type: "output-limit" } });
    },
    TIMEOUT,
  );

  test(
    "many small file writes take linear time",
    async () => {
      const started = performance.now();
      const result = await exec(
        `#define _POSIX_C_SOURCE 200809L\n#include <fcntl.h>\n#include <stdio.h>\n#include <unistd.h>\nint main(void) { int fd = open("bytes.bin", O_WRONLY | O_CREAT, 0644); for (int i = 0; i < 600000; i++) write(fd, "x", 1); close(fd); FILE *f = fopen("bytes.bin", "rb"); fseek(f, 0, SEEK_END); printf("%ld\\n", ftell(f)); return 0; }`,
        "",
        { work: 1e9 },
      );
      expect(result).toMatchObject({ stdout: "600000\n", fault: null });
      expect(performance.now() - started).toBeLessThan(5000);
    },
    TIMEOUT,
  );

  test(
    "O_APPEND appends on every write, also with two handles",
    async () => {
      const result = await exec(`#define _POSIX_C_SOURCE 200809L
#include <fcntl.h>
#include <stdio.h>
#include <unistd.h>
int main(void) { int a = open("log.txt", O_WRONLY | O_CREAT | O_APPEND, 0644), b = open("log.txt", O_WRONLY | O_APPEND);
  write(a, "A1\\n", 3); write(b, "B1\\n", 3); write(a, "A2\\n", 3); close(a); close(b);
  char buf[32] = {0}; FILE *f = fopen("log.txt", "r"); fread(buf, 1, sizeof buf - 1, f); fputs(buf, stdout); return 0; }`);
      expect(result).toMatchObject({ stdout: "A1\nB1\nA2\n", fault: null });
    },
    TIMEOUT,
  );

  test(
    "creating many files with long names is charged",
    async () => {
      const result = await exec(
        `#include <stdio.h>\n#include <string.h>\nint main(void) { char name[4001]; memset(name, 'a', 4000); name[4000] = 0; for (int i = 0; i < 100000; i++) { name[0] = (char)('a' + i % 26); name[1] = (char)('a' + i / 26 % 26); name[2] = (char)('a' + i / 676 % 26); FILE *f = fopen(name, "w"); if (f) fclose(f); } return 0; }`,
        "",
        { outputBytes: 1 << 20, work: 1e9 },
      );
      expect(result).toMatchObject({ exitCode: null, fault: { type: "output-limit" } });
    },
    TIMEOUT,
  );

  test(
    "the output limit keeps what fits, and covers files too",
    async () => {
      const big = await exec(`#include <stdio.h>\n#include <string.h>\nint main(void) { char s[10001]; memset(s, 'x', 10000); s[10000] = 0; fputs(s, stdout); return 0; }`, "", { outputBytes: 4000 });
      expect(big).toMatchObject({ fault: { type: "output-limit" } });
      expect(big.stdout).toBe("x".repeat(4000));
      const file = await exec(`#include <stdio.h>\nint main(void) { FILE *f = fopen("big.bin", "wb"); char b[4096] = {0}; for (int i = 0; i < 1000; i++) fwrite(b, 1, sizeof b, f); fclose(f); return 0; }`, "", { outputBytes: 1 << 20 });
      expect(file).toMatchObject({ fault: { type: "output-limit" } });
    },
    TIMEOUT,
  );

  test(
    "recursion is limited by a weighted stack budget, deterministically",
    async () => {
      const wasm = await program(`#include <stdio.h>\nstatic int d(int n) { return n == 0 ? 0 : 1 + d(n - 1); }\nint main(void) { int n; if (scanf("%d", &n) != 1) return 1; printf("%d\\n", d(n)); return 0; }`, "c", {}, "O0");
      const ok = await runWasm(wasm, { stdin: "1500", limits: LIMITS });
      const deep = await runWasm(wasm, { stdin: "5000", limits: LIMITS });
      expect(ok).toMatchObject({ stdout: "1500\n", fault: null });
      expect(deep).toMatchObject({ exitCode: null, fault: { type: "stack-overflow" } });
      // Warm code (after many runs of the same module) hits the same limit: the counter, not the engine, decides.
      for (let i = 0; i < 5; i++) expect((await runWasm(wasm, { stdin: "5000", limits: LIMITS })).fault).toMatchObject({ type: "stack-overflow" });
    },
    TIMEOUT,
  );

  test(
    "abort() after legitimately deep recursion is a crash, not a stack overflow",
    async () => {
      const result = await exec(`#include <stdlib.h>\nstatic int d(int n) { volatile char pad[4096]; pad[0] = (char)n; return n == 0 ? pad[0] : pad[0] + d(n - 1); }\nint main(void) { d(500); abort(); }`);
      expect(result.fault).toMatchObject({ type: "crash" });
    },
    TIMEOUT,
  );

  test(
    "stack overflow from endless recursion",
    async () => {
      const result = await exec(`static int down(int n) { volatile char pad[256]; pad[0] = (char)n; return pad[0] + down(n + 1); }\nint main(void) { return down(0); }`);
      expect(result).toMatchObject({ exitCode: null, fault: { type: "stack-overflow" } });
    },
    TIMEOUT,
  );

  test.each([
    ["abort()", `#include <stdlib.h>\nint main(void) { abort(); }`, /abort\(\)/],
    ["a failed assert", `#include <assert.h>\nint main(int argc, char **argv) { (void)argv; assert(argc == 2); return 0; }`, /assert/],
    ["an access beyond memory", `#include <stdint.h>\nint main(void) { volatile int *p = (int *)(uintptr_t)0x7ffffff0; return *p; }`, /outside the program's memory/],
  ])(
    "crash: %s",
    async (_name, source, message) => {
      const result = await exec(source);
      expect(result.exitCode).toBeNull();
      expect(result.fault).toMatchObject({ type: "crash", message: expect.stringMatching(message) });
    },
    TIMEOUT,
  );

  test(
    "a failed assert also prints its message to stderr",
    async () => {
      const result = await exec(`#include <assert.h>\nint main(int argc, char **argv) { (void)argv; assert(argc == 2); return 0; }`);
      expect(result.stderr).toMatch(/Assertion failed: argc == 2/);
    },
    TIMEOUT,
  );

  test(
    "a heap overflow in a block never freed is found after the program ends, without adding work",
    async () => {
      // memset is libc code, so UBSan does not see the overflow; only the canary after the block does.
      // -O0: at -O1 clang may remove a malloc whose pointer never escapes (allowed by the standard).
      const code = (n: number) =>
        `#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nint main(void) { char *p = malloc(8); memset(p, 1, ${n}); printf("%d\\n", p[0]); return 0; }`;
      const run0 = async (n: number) => runWasm(await program(code(n), "c", {}, "O0"), { stdin: "", limits: LIMITS });
      const clean = await run0(8);
      const broken = await run0(10);
      expect(clean).toMatchObject({ exitCode: 0, fault: null });
      expect(broken).toMatchObject({ exitCode: null, fault: { type: "undefined-behavior", ub: { kind: "heap-buffer-overflow" } } });
      expect(broken.metrics!.work).toBe(clean.metrics!.work);
    },
    TIMEOUT,
  );
});

describe("function tasks measure only the call", () => {
  const harness = `#include <stdio.h>
#include <stdlib.h>
#include <embeddit.h>
int solve(const int *a, int n);
int main(void) {
  int n; if (scanf("%d", &n) != 1) return 1;
  int *a = malloc(n * sizeof *a); for (int i = 0; i < n; i++) a[i] = i;
  embeddit_measure_begin(); int r = solve(a, n); embeddit_measure_end();
  printf("%d\\n", r); free(a); return 0; }
`;

  const measure = async (solution: string, stdin: string, functionTask = true) => {
    const wasm = await program(harness, "c", { "solution.c": solution });
    return runWasm(wasm, { stdin, limits: LIMITS, measureRegion: functionTask });
  };

  test(
    "work, heap and stack cover the call, not reading input or allocating it",
    async () => {
      const sum = `int solve(const int *a, int n) { int s = 0; for (int i = 0; i < n; i++) s += a[i] % 3; return s; }`;
      const region = await measure(sum, "10000");
      const whole = await measure(sum, "10000", false);
      expect(region.stdout).toBe(`${Array.from({ length: 10000 }, (_, i) => i % 3).reduce((x, y) => x + y)}\n`);
      expect(region.metrics!.work).toBeLessThan(whole.metrics!.work / 2);
      expect(region.metrics!.heapPeakBytes).toBe(0);
      expect(whole.metrics!.heapPeakBytes).toBeGreaterThanOrEqual(40_000);
    },
    TIMEOUT,
  );

  test(
    "recursion inside the call is counted as stack, and grows with depth",
    async () => {
      const rec = `static int depth(const int *a, int i, int n) { return i == n ? 0 : a[i] % 2 + depth(a, i + 1, n); }
int solve(const int *a, int n) { return depth(a, 0, n); }`;
      const [small, large] = [await measure(rec, "500"), await measure(rec, "2000")];
      expect([small.stdout, large.stdout]).toEqual(["250\n", "1000\n"]);
      expect(small.metrics!.stackPeakBytes).toBeGreaterThan(500 * 8);
      expect(large.metrics!.stackPeakBytes).toBeGreaterThan(small.metrics!.stackPeakBytes * 3);
    },
    TIMEOUT,
  );

  test(
    "heap allocated inside the call is counted",
    async () => {
      const copy = `#include <stdlib.h>
int solve(const int *a, int n) { int *b = malloc(n * sizeof *b); int s = 0; for (int i = 0; i < n; i++) { b[i] = a[i]; s += b[i] % 2; } free(b); return s; }`;
      expect((await measure(copy, "1000")).metrics!.heapPeakBytes).toBe(4000);
    },
    TIMEOUT,
  );


  test(
    "exit() inside the measured call does not hide its work",
    async () => {
      const honest = `int solve(const int *a, int n) { long s = 0; for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) s += a[i] ^ a[j]; return (int)(s % 7); }`;
      const exiting = `#include <stdio.h>\n#include <stdlib.h>\n${honest.replace("return (int)(s % 7); }", "printf(\"%d\\n\", (int)(s % 7)); exit(0); }")}`;
      const [a, b] = await Promise.all([measure(honest, "300"), measure(exiting, "300")]);
      expect(b.stdout).toBe(a.stdout);
      expect(b.metrics!.work).toBeGreaterThanOrEqual(a.metrics!.work * 0.9);
    },
    TIMEOUT,
  );

  test(
    "an early embeddit_measure_end() from the solution does not hide the rest of its work",
    async () => {
      const honest = `int solve(const int *a, int n) { long s = 0; for (int i = 0; i < n; i++) for (int j = 0; j < n; j++) s += a[i] ^ a[j]; return (int)(s % 7); }`;
      const cheat = `#include <embeddit.h>\n${honest.replace("{ long s = 0;", "{ embeddit_measure_end(); embeddit_measure_begin(); long s = 0;")}`;
      const [a, b] = await Promise.all([measure(honest, "300"), measure(cheat, "300")]);
      expect(b.stdout).toBe(a.stdout);
      expect(b.metrics!.work).toBeGreaterThanOrEqual(a.metrics!.work);
    },
    TIMEOUT,
  );
});

test("invalid limits are a caller error; an infinite work budget means no budget", async () => {
  const wasm = await program(`int main(void) { return 0; }`);
  await expect(runWasm(wasm, { stdin: "", limits: { ...LIMITS, memoryBytes: Number.NaN } })).rejects.toThrow(/memoryBytes/);
  expect(await runWasm(wasm, { stdin: "", limits: { ...LIMITS, work: Number.POSITIVE_INFINITY } })).toMatchObject({ exitCode: 0 });
}, TIMEOUT);

test("a budget of 2^64 or more means no budget", async () => {
  const wasm = await program(`int main(void) { return 0; }`);
  expect(await runWasm(wasm, { stdin: "", limits: { ...LIMITS, work: 2 ** 64 } })).toMatchObject({ exitCode: 0, fault: null });
}, TIMEOUT);
