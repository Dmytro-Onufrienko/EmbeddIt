import { commands } from "@yowasp/clang";
import { WASI } from "node:wasi";
import { describe, expect, test } from "vitest";
import { UNDEFINED_BEHAVIOR_KINDS, type SourceFile } from "../types.ts";
import { SUPPORT_COMPILE_FLAGS, SUPPORT_LINK_FLAGS, supportFiles } from "./support.ts";

const TIMEOUT = 300_000;
type Tree = { [name: string]: Tree | string };

const tree = (files: SourceFile[]): Tree => {
  const root: Tree = {};
  for (const { path, content } of files) {
    const parts = path.split("/");
    let dir = root;
    for (const part of parts.slice(0, -1)) dir = (dir[part] ??= {}) as Tree;
    dir[parts.at(-1)!] = content;
  }
  return root;
};

const build = async (source: string, opts: { cpp?: boolean; optimization?: string; flags?: string[] } = {}) => {
  const main = opts.cpp ? "main.cpp" : "main.c";
  const args = [opts.optimization ?? "-O0", ...SUPPORT_COMPILE_FLAGS, ...SUPPORT_LINK_FLAGS, "-fno-exceptions", ...(opts.flags ?? [])];
  // C++ tasks compile the support file as C++ too.
  const sources = opts.cpp ? ["-x", "c++", main, "__embeddit/support.c"] : [main, "__embeddit/support.c"];
  const log: string[] = [];
  const command = opts.cpp ? commands["clang++"] : commands.clang;
  try {
    const out = await command([...args, ...sources, "-o", "m.wasm"], tree([{ path: main, content: source }, ...supportFiles()]) as never, {
      stderr: (b: Uint8Array | null) => void (b && log.push(new TextDecoder().decode(b))),
    });
    return out!["m.wasm"] as Uint8Array<ArrayBuffer>;
  } catch {
    throw new Error(log.join(""));
  }
};

type Outcome = {
  ub: { kind: string; file: string; line: number; column: number } | null;
  memoryLimit: boolean;
  regions: number[];
  trapped: boolean;
  exports: Record<string, (...args: number[]) => number>;
};

const run = async (wasm: Uint8Array<ArrayBuffer>, heapLimit = 0xffffffff): Promise<Outcome> => {
  const wasi = new WASI({ version: "preview1", args: ["m"], returnOnExit: true });
  const memory = { current: null as WebAssembly.Memory | null };
  const outcome: Outcome = { ub: null, memoryLimit: false, regions: [], trapped: false, exports: {} };
  const embeddit = {
    ub: (kind: number, file: number, line: number, column: number) => {
      const bytes = new Uint8Array(memory.current!.buffer);
      const name = file ? new TextDecoder().decode(bytes.subarray(file, bytes.indexOf(0, file))) : "";
      outcome.ub = { kind: UNDEFINED_BEHAVIOR_KINDS[kind]!, file: name, line, column };
    },
    memory_limit: () => void (outcome.memoryLimit = true),
    heap_limit: () => heapLimit,
    region: (phase: number) => void outcome.regions.push(phase),
  };
  const instance = await WebAssembly.instantiate(await WebAssembly.compile(wasm), { wasi_snapshot_preview1: wasi.wasiImport, embeddit });
  memory.current = instance.exports.memory as WebAssembly.Memory;
  outcome.exports = instance.exports as Outcome["exports"];
  try {
    wasi.start(instance as never);
  } catch (error) {
    if (!(error instanceof WebAssembly.RuntimeError)) throw error;
    outcome.trapped = true;
  }
  return outcome;
};

const PRELUDE = `#include <limits.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
__attribute__((nonnull)) static int nn(int *p) { return *p; }
__attribute__((returns_nonnull)) static int *rn(int *p) { return p; }
int main(int argc, char **argv) {
  (void)argv; volatile int x = argc, z = argc - 1, m = INT_MIN; char two = 2; (void)two; (void)m; (void)z;
`;
const LINE = 9; // the case statement is on this line of main.c

describe("undefined behavior is reported with its kind and exact location", () => {
  // [kind, statement, column clang reports]
  const cases: [string, string, number][] = [
    ["signed-integer-overflow", "int r = x + INT_MAX;", 13],
    ["signed-integer-overflow", "int r = x * INT_MAX * 2;", 23],
    ["signed-integer-overflow", "int r = -m;", 11],
    ["division-overflow", "int r = x / z;", 13],
    ["division-overflow", "int r = m % (-1);", 13],
    ["shift-out-of-bounds", "int r = x << 40;", 13],
    ["array-index-out-of-bounds", "int a[4] = {0}; int r = a[x + 4];", 27],
    ["pointer-overflow", "char *p = (char *)(UINTPTR_MAX - 4); p += 8 * x; int r = p != 0;", 42],
    ["null-pointer-access", "int *p = 0; int r = *p + x * 0;", 23],
    ["invalid-value", "_Bool b; memcpy(&b, &two, 1); int r = b;", 41],
    ["builtin-unreachable-reached", "if (x) __builtin_unreachable(); int r = 0;", 10],
    ["vla-bound-not-positive", "int v[z]; v[0] = 0; int r = 0;", 9],
    ["float-cast-overflow", "volatile double d = 1e30; int r = (int)d;", 37],
    ["null-argument", "int r = nn(0);", 14],
    ["invalid-builtin-use", "int r = __builtin_clz(z);", 25],
    ["alignment-assumption", "char buf[16]; int *q = (int *)__builtin_assume_aligned(buf + x, 64); int r = q != 0;", 62],
  ];

  test.each(cases)(
    "%s: %s",
    async (kind, statement, column) => {
      const outcome = await run(await build(`${PRELUDE}  ${statement}\n  return r; }\n`));
      expect(outcome.ub).toEqual({ kind, file: "main.c", line: LINE, column });
      expect(outcome.trapped).toBe(true);
    },
    TIMEOUT,
  );

  test.each([
    ["a heap pointer", "char *h = malloc(8); int r = *(int *)(h + x);", 32],
    ["a struct member", "struct T { int v; }; char buf[16] = {0}; int r = ((struct T *)(buf + x))->v;", 77],
  ])(
    "misaligned access through %s",
    async (_name, statement, column) => {
      const outcome = await run(await build(`${PRELUDE}  ${statement}\n  return r; }\n`));
      expect(outcome.ub).toEqual({ kind: "misaligned-access", file: "main.c", line: LINE, column });
    },
    TIMEOUT,
  );

  test(
    "an object too small for the access (object-size check at -O2) is a buffer overflow, not a null access",
    async () => {
      const outcome = await run(
        await build(`#include <stdlib.h>\nstruct S { int a[10]; };\nint main(int argc, char **argv) { (void)argv; struct S *s = malloc(8); int r = s->a[argc + 4]; free(s); return r; }\n`, { optimization: "-O2" }),
      );
      expect(outcome.ub).toMatchObject({ kind: "access-outside-object", file: "main.c", line: 3 });
    },
    TIMEOUT,
  );

  test(
    "handlers work in optimized builds too (-O2)",
    async () => {
      const outcome = await run(await build(`${PRELUDE}  int r = x + INT_MAX;\n  return r; }\n`, { optimization: "-O2" }));
      expect(outcome.ub).toMatchObject({ kind: "signed-integer-overflow", file: "main.c", line: LINE });
    },
    TIMEOUT,
  );

  test(
    "C++: a member call through a null pointer",
    async () => {
      const outcome = await run(
        await build(`struct S { int v; int get() { return v; } };\nint main(int argc, char **) { S *s = nullptr; if (argc > 5) s = new S{1}; return s->get(); }\n`, { cpp: true }),
      );
      expect(outcome.ub).toMatchObject({ kind: "null-pointer-access", file: "main.cpp", line: 2 });
    },
    TIMEOUT,
  );

  test(
    "null-return points at the function that returned null",
    async () => {
      const outcome = await run(await build(`${PRELUDE}  int r = *rn(0);\n  return r; }\n`));
      expect(outcome.ub).toMatchObject({ kind: "null-return", file: "main.c", line: 6 });
    },
    TIMEOUT,
  );

  test(
    "C++: missing return is reported",
    async () => {
      const outcome = await run(await build(`int f(int x) { if (x) return 1; }\nint main(int argc, char **) { return f(argc - 1); }\n`, { cpp: true }));
      expect(outcome.ub).toMatchObject({ kind: "missing-return", file: "main.cpp", line: 1 });
    },
    TIMEOUT,
  );

  test(
    "a call through a wrong function type traps in wasm itself (no sanitizer for it on this target)",
    async () => {
      const outcome = await run(
        await build(`static int f(int x) { return x; }\nint main(int argc, char **) { auto g = (int (*)(long long))(void *)f; return g(argc); }\n`, { cpp: true }),
      );
      expect(outcome).toMatchObject({ ub: null, trapped: true });
    },
    TIMEOUT,
  );

  test(
    "a correct program reports nothing and keeps its exit code",
    async () => {
      const outcome = await run(await build(`${PRELUDE}  int r = x + 1;\n  return r - 2; }\n`));
      expect(outcome).toMatchObject({ ub: null, trapped: false });
    },
    TIMEOUT,
  );
});

describe("heap accounting", () => {
  const heap = (body: string) => `#include <stdlib.h>
#include <string.h>
#include <embeddit.h>
int main(void) {
${body}
  return 0; }
`;

  test(
    "peak counts requested bytes, across malloc, calloc, realloc, strdup and free",
    async () => {
      const outcome = await run(
        await build(heap(`  char *a = malloc(1000); char *b = calloc(10, 50); free(a);
  b = realloc(b, 700); char *s = strdup("hello"); free(b); free(s);`)),
      );
      expect(outcome.trapped).toBe(false);
      expect(outcome.exports.__embeddit_heap_peak!()).toBe(1500); // a + b alive together; realloc peak is 500 + 700 = 1200
    },
    TIMEOUT,
  );

  test(
    "C++ new and delete are counted",
    async () => {
      const outcome = await run(await build(`int main() { int *a = new int[256]; delete[] a; return 0; }\n`, { cpp: true }));
      expect(outcome.exports.__embeddit_heap_peak!()).toBe(1024);
    },
    TIMEOUT,
  );

  test(
    "the heap limit stops the program with memory_limit instead of returning NULL",
    async () => {
      const outcome = await run(await build(heap(`  for (;;) { void *p = malloc(1 << 20); if (!p) return 7; }`)), 10 << 20);
      expect(outcome).toMatchObject({ memoryLimit: true, trapped: true });
      expect(outcome.exports.__embeddit_heap_peak!()).toBe(10 << 20);
    },
    TIMEOUT,
  );

  test(
    "calloc with an overflowing size returns NULL",
    async () => {
      const outcome = await run(await build(heap(`  if (calloc((size_t)-1, 16) != NULL) return 1;`)));
      expect(outcome).toMatchObject({ trapped: false, memoryLimit: false });
    },
    TIMEOUT,
  );

  test(
    "aligned allocations are aligned and counted",
    async () => {
      const outcome = await run(
        await build(heap(`  void *a = aligned_alloc(256, 512); void *b = 0;
  if ((size_t)a % 256 || posix_memalign(&b, 64, 100) || (size_t)b % 64) return 1;
  free(a); free(b);`)),
      );
      expect(outcome).toMatchObject({ trapped: false });
      expect(outcome.exports.__embeddit_heap_peak!()).toBe(612);
    },
    TIMEOUT,
  );

  test(
    "realloc keeps the contents",
    async () => {
      const outcome = await run(
        await build(heap(`  char *p = malloc(4); memcpy(p, "abc", 4); p = realloc(p, 100);
  if (strcmp(p, "abc")) return 1; p = realloc(p, 2); if (p[0] != 'a' || p[1] != 'b') return 1; free(p);`)),
      );
      expect(outcome).toMatchObject({ trapped: false, ub: null });
    },
    TIMEOUT,
  );

  test(
    "C++ containers are counted (vector reserve)",
    async () => {
      const outcome = await run(await build(`#include <vector>\nint main() { std::vector<int> v; v.reserve(1000); v.push_back(1); return v[0] - 1; }\n`, { cpp: true }));
      expect(outcome.exports.__embeddit_heap_peak!()).toBe(4000);
    },
    TIMEOUT,
  );

  test(
    "the limit is exact: a block of exactly the limit fits, one more byte is MLE",
    async () => {
      const fits = await run(await build(heap(`  char *p = malloc(1000); p[999] = 1; free(p);`)), 1000);
      expect(fits).toMatchObject({ memoryLimit: false, trapped: false });
      const over = await run(await build(heap(`  char *p = malloc(1001); p[0] = 1;`)), 1000);
      expect(over).toMatchObject({ memoryLimit: true, trapped: true });
    },
    TIMEOUT,
  );

  test(
    "realloc is counted as growing in place: 6000 -> 7000 fits a 10000 limit",
    async () => {
      const outcome = await run(await build(heap(`  char *p = malloc(6000); p = realloc(p, 7000); p[6999] = 1; free(p);`)), 10000);
      expect(outcome).toMatchObject({ memoryLimit: false, trapped: false });
      expect(outcome.exports.__embeddit_heap_peak!()).toBe(7000);
    },
    TIMEOUT,
  );

  test(
    "running out of real memory without a limit is MLE, not a NULL dereference",
    async () => {
      const outcome = await run(
        await build(heap(`  for (;;) { int *p = malloc(4); *p = 1; }`), { flags: ["-Wl,--max-memory=4194304"] }),
      );
      expect(outcome).toMatchObject({ memoryLimit: true, trapped: true, ub: null });
    },
    TIMEOUT,
  );

  test(
    "impossible sizes return NULL with ENOMEM even under a limit",
    async () => {
      const outcome = await run(
        await build(`#include <stdlib.h>\n#include <errno.h>\n#include <stdint.h>\nint main(void) { errno = 0; if (malloc(SIZE_MAX) || errno != ENOMEM) return 1; void *p = malloc(4); if (realloc(p, SIZE_MAX - 8)) return 2; free(p); return 0; }\n`),
        1 << 20,
      );
      expect(outcome).toMatchObject({ memoryLimit: false, trapped: false, ub: null });
    },
    TIMEOUT,
  );

  test(
    "every block is 16-byte aligned and malloc_usable_size gives the requested size",
    async () => {
      const outcome = await run(
        await build(heap(`  for (int i = 0; i < 1000; i++) { char *p = malloc(i % 97); if ((size_t)p % 16) return 1; if (malloc_usable_size(p) != (size_t)(i % 97)) return 2; }`).replace("#include <string.h>", "#include <string.h>\n#include <malloc.h>")),
      );
      expect(outcome).toMatchObject({ trapped: false, ub: null });
    },
    TIMEOUT,
  );

  test.each([100, 400, 100_000])(
    "double free of a %i-byte block while another block is live",
    async (size) => {
      const outcome = await run(await build(heap(`  char *keep = malloc(16); int *a = malloc(${size}); a[0] = 1; free(a); free(a); free(keep);`)));
      expect(outcome.ub).toEqual({ kind: "double-free", file: "", line: 0, column: 0 });
    },
    TIMEOUT,
  );

  test(
    "a write 13-16 bytes before a block is caught at free, not silently ignored",
    async () => {
      const outcome = await run(await build(heap(`  int *a = malloc(64); a[-4] = 7; free(a);`)));
      expect(outcome.trapped).toBe(true);
      expect(outcome.ub?.kind).toMatch(/heap-buffer-overflow|invalid-free/);
    },
    TIMEOUT,
  );

  test(
    "after a real out-of-memory MLE the peak does not include the failed request",
    async () => {
      const outcome = await run(
        await build(heap(`  char *a = malloc(1000); a[0] = 1; char *b = malloc(0x700000); b[0] = 1;`), { flags: ["-Wl,--max-memory=4194304"] }),
      );
      expect(outcome).toMatchObject({ memoryLimit: true, trapped: true });
      expect(outcome.exports.__embeddit_heap_peak!()).toBe(1000);
    },
    TIMEOUT,
  );

  test.each([
    ["writing past a block, found at free", `  char *p = malloc(8); p[8] = 1; free(p);`, "heap-buffer-overflow"],
    ["double free", `  char *p = malloc(8); free(p); free(p);`, "double-free"],
    ["writing just before a block, found at free", `  char *p = malloc(8); p[-1] = 1; free(p);`, "heap-buffer-overflow"],
    ["freeing a stack address", `  char buf[64] = {0}; free(buf + 32);`, "invalid-free"],
    ["freeing a small made-up address", `  free((void *)8);`, "invalid-free"],
    ["freeing an address beyond memory", `  free((void *)0x7ffffff0);`, "invalid-free"],
  ])(
    "%s",
    async (_name, body, kind) => {
      const outcome = await run(await build(heap(body)));
      expect(outcome.ub).toEqual({ kind, file: "", line: 0, column: 0 });
      expect(outcome.trapped).toBe(true);
    },
    TIMEOUT,
  );

  test(
    "writing past a block that is never freed is found by the final check",
    async () => {
      const outcome = await run(await build(heap(`  char *p = malloc(8); p[9] = 1;`)));
      expect(outcome.trapped).toBe(false);
      expect(() => outcome.exports.__embeddit_check_heap!()).toThrow(WebAssembly.RuntimeError);
      expect(outcome.ub?.kind).toBe("heap-buffer-overflow");
    },
    TIMEOUT,
  );
});

describe("measured region", () => {
  test(
    "region peak counts only what the measured call allocates above the level at its start",
    async () => {
      const outcome = await run(
        await build(`#include <stdlib.h>
#include <embeddit.h>
static int solve(int n) { int *t = malloc(n * sizeof *t); for (int i = 0; i < n; i++) t[i] = i; int s = t[n - 1]; free(t); return s; }
int main(void) { int *input = malloc(4000); input[0] = 1000;
  embeddit_measure_begin(); int r = solve(input[0]); embeddit_measure_end();
  free(input); return r == 999 ? 0 : 1; }
`),
      );
      expect(outcome.regions).toEqual([0, 1]);
      expect(outcome.exports.__embeddit_region_heap_peak!()).toBe(4000);
      expect(outcome.exports.__embeddit_heap_peak!()).toBe(8000);
    },
    TIMEOUT,
  );
  test(
    "an early end from user code does not shorten the region; a second begin is ignored",
    async () => {
      const outcome = await run(
        await build(`#include <stdlib.h>
#include <embeddit.h>
static void solve(void) { embeddit_measure_end(); char *big = malloc(5000); big[0] = 1; free(big); embeddit_measure_begin(); }
int main(void) { embeddit_measure_begin(); solve(); embeddit_measure_end(); return 0; }
`),
      );
      expect(outcome.regions).toEqual([0, 1, 0, 1]);
      expect(outcome.exports.__embeddit_region_heap_peak!()).toBe(5000);
    },
    TIMEOUT,
  );

  test(
    "the region peak is readable while the region is still open (a fault inside it)",
    async () => {
      const outcome = await run(
        await build(`#include <stdlib.h>
#include <embeddit.h>
int main(void) { embeddit_measure_begin(); char *p = malloc(300); p[0] = 1; __builtin_trap(); }
`),
      );
      expect(outcome.trapped).toBe(true);
      expect(outcome.exports.__embeddit_region_heap_peak!()).toBe(300);
    },
    TIMEOUT,
  );
});

test(
  "support code alone compiles without warnings as C89, C11 and C++11 with -pedantic, at -O2",
  async () => {
    for (const [driver, std] of [["clang", "c89"], ["clang", "c11"], ["clang++", "c++11"]] as const) {
      const log: string[] = [];
      await commands[driver](
        ["-O2", `-std=${std}`, "-Wall", "-Wextra", "-Wpedantic", "-I__embeddit", "-c", ...(driver === "clang++" ? ["-x", "c++"] : []), "__embeddit/support.c", "-o", "s.o"],
        tree(supportFiles()) as never,
        { stderr: (b: Uint8Array | null) => void (b && log.push(new TextDecoder().decode(b))) },
      );
      expect(log.join(""), std).not.toMatch(/warning|error/);
    }
  },
  TIMEOUT,
);
