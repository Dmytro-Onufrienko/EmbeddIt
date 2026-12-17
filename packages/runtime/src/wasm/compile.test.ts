import { commands } from "@yowasp/clang";
import { WASI } from "node:wasi";
import { describe, expect, test } from "vitest";
import { UNDEFINED_BEHAVIOR_KINDS, type CompileRequest, type CompileResult } from "../types.ts";
import { compileWasm, type Toolchain } from "./compile.ts";
import { parseDiagnostics } from "./diagnostics.ts";
import { WORK_EXPORT } from "./instrument.ts";

const TIMEOUT = 300_000;
const toolchain = commands as unknown as Toolchain;

const request = (files: Record<string, string>, language = "c", std = language === "c" ? "c17" : "c++20"): CompileRequest => ({
  files: Object.entries(files).map(([path, content]) => ({ path, content })),
  language,
  std,
  optimization: "O1",
});

const artifact = (result: CompileResult): Uint8Array<ArrayBuffer> => {
  if (!result.ok) throw new Error(`compile failed:\n${result.log}`);
  return result.artifact.data as Uint8Array<ArrayBuffer>;
};

/** Minimal runner for these tests: stdout text, exit status and a reported UB kind. */
const run = async (wasm: Uint8Array<ArrayBuffer>, heapLimit = 0xffffffff) => {
  const { mkdtempSync, openSync, closeSync, readFileSync, rmSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const dir = mkdtempSync(join(tmpdir(), "ei-compile-"));
  const fd = openSync(join(dir, "out"), "w");
  try {
    const wasi = new WASI({ version: "preview1", args: ["main"], stdout: fd, returnOnExit: true });
    let ub: string | null = null;
    let memoryLimit = false;
    const embeddit = {
      ub: (kind: number) => void (ub = UNDEFINED_BEHAVIOR_KINDS[kind]!),
      memory_limit: () => void (memoryLimit = true),
      heap_limit: () => heapLimit,
      region: () => {},
    };
    const instance = await WebAssembly.instantiate(await WebAssembly.compile(wasm), { wasi_snapshot_preview1: wasi.wasiImport, embeddit });
    let exitCode: number | null = null;
    try {
      exitCode = wasi.start(instance as never) as number;
    } catch (error) {
      if (!(error instanceof WebAssembly.RuntimeError)) throw error;
    }
    return { stdout: readFileSync(join(dir, "out"), "utf8"), exitCode, ub, memoryLimit, work: (instance.exports[WORK_EXPORT] as WebAssembly.Global).value as bigint };
  } finally {
    closeSync(fd);
    rmSync(dir, { recursive: true, force: true });
  }
};

describe("language standards", () => {
  const c: [string, string, string][] = [
    ["c89", `#include <stdio.h>\nint main(void) { int i; for (i = 0; i < 3; i++) printf("%d", i); printf("\\n"); return 0; }`, "012\n"],
    ["c99", `#include <stdio.h>\n#include <stdbool.h>\nint main(void) { bool ok = true; for (int i = 0; i < 2; i++) printf("%d", ok); printf("\\n"); return 0; }`, "11\n"],
    ["c11", `#include <stdio.h>\n_Static_assert(sizeof(int) == 4, "int");\nint main(void) { printf("%s\\n", _Generic(1.0, double: "double", default: "other")); return 0; }`, "double\n"],
    ["c17", `#include <stdio.h>\nint main(void) { printf("%ld\\n", __STDC_VERSION__); return 0; }`, "201710\n"],
    ["c23", `#include <stdio.h>\nint main(void) { constexpr int n = 3; bool b = true; int *p = nullptr; printf("%d %d %d\\n", n, b, p == nullptr); return 0; }`, "3 1 1\n"],
  ];
  test.each(c)(
    "C %s",
    async (std, source, expected) => {
      const result = await compileWasm(toolchain, request({ "main.c": source }, "c", std));
      expect((await run(artifact(result))).stdout).toBe(expected);
    },
    TIMEOUT,
  );

  const cpp: [string, string, string][] = [
    ["c++11", `#include <cstdio>\n#include <memory>\nint main() { auto p = std::unique_ptr<int>(new int(5)); std::printf("%d\\n", *p); }`, "5\n"],
    ["c++14", `#include <cstdio>\nint main() { auto f = [](auto x) { return x * 2; }; std::printf("%d\\n", f(21)); }`, "42\n"],
    ["c++17", `#include <cstdio>\n#include <string_view>\nint main() { std::string_view s = "abc"; if constexpr (sizeof(int) == 4) std::printf("%zu\\n", s.size()); }`, "3\n"],
    ["c++20", `#include <cstdio>\n#include <span>\n#include <array>\ntemplate <typename T> concept Small = sizeof(T) <= 4;\nint sum(std::span<const int> s) { int t = 0; for (int v : s) t += v; return t; }\nint main() { static_assert(Small<int>); std::array<int, 3> a{1, 2, 3}; std::printf("%d\\n", sum(a)); }`, "6\n"],
    ["c++23", `#include <cstdio>\n#include <expected>\nstd::expected<int, int> half(int x) { if (x % 2) return std::unexpected(x); return x / 2; }\nint main() { std::printf("%d %d\\n", half(8).value(), half(3).error()); }`, "4 3\n"],
  ];
  test.each(cpp)(
    "C++ %s",
    async (std, source, expected) => {
      const result = await compileWasm(toolchain, request({ "main.cpp": source }, "cpp", std));
      expect((await run(artifact(result))).stdout).toBe(expected);
    },
    TIMEOUT,
  );

  test("an unknown standard is a compile error, not a flag passed to clang", async () => {
    const result = await compileWasm(toolchain, request({ "main.c": "int main(void) { return 0; }" }, "c", "c17 -include /etc/passwd"));
    expect(result).toMatchObject({ ok: false, diagnostics: [{ severity: "error", message: "C has no standard c17 -include /etc/passwd" }] });
  });
});

describe("the compiled program", () => {
  test(
    "is instrumented, linked with the support code, and detects UB",
    async () => {
      const result = await compileWasm(toolchain, request({ "main.c": `#include <limits.h>\nint main(int argc, char **argv) { (void)argv; return argc + INT_MAX; }` }));
      const outcome = await run(artifact(result));
      expect(outcome.ub).toBe("signed-integer-overflow");
      expect(outcome.work).toBeGreaterThan(0n);
    },
    TIMEOUT,
  );

  test(
    "multi-file programs compile with headers in folders",
    async () => {
      const result = await compileWasm(
        toolchain,
        request({
          "main.c": `#include <stdio.h>\n#include "lib/list.h"\nint main(void) { printf("%d\\n", list_sum(4)); return 0; }`,
          "lib/list.h": "int list_sum(int n);\n",
          "lib/list.c": `#include "list.h"\nint list_sum(int n) { int s = 0; while (n) s += n--; return s; }\n`,
        }),
      );
      expect((await run(artifact(result))).stdout).toBe("10\n");
    },
    TIMEOUT,
  );

  test(
    "C++ tasks can use the support header and C functions",
    async () => {
      const result = await compileWasm(
        toolchain,
        request({ "main.cpp": `#include <cstdio>\n#include <embeddit.h>\nint main() { embeddit_measure_begin(); int x = 6 * 7; embeddit_measure_end(); std::printf("%d\\n", x); }` }, "cpp"),
      );
      expect((await run(artifact(result))).stdout).toBe("42\n");
    },
    TIMEOUT,
  );

  test.each([
    ["an asm label", `unsigned long f(void) __asm__("__embeddit.host.heap_limit");\nunsigned long f(void) { return 0xffffffffu; }`],
    ["a split asm label", `void g(void) __asm__("__embed" "dit.host.memory_limit");\nvoid g(void) {}`],
    ["a weak definition", `__attribute__((weak)) unsigned long h(void) __asm__("__embeddit.host.heap_limit");\nunsigned long h(void) { return 0; }`],
    ["an export of a reserved name", `__attribute__((export_name("__ei_work"))) int w(void) { return 1; }`],
    ["an export of a support name", `__attribute__((export_name("__embeddit_heap_peak"))) int w(void) { return 1; }`],
  ])(
    "replacing host imports or reserved exports through %s is a compile error",
    async (_route, code) => {
      const result = await compileWasm(toolchain, request({ "main.c": `${code}\nint main(void) { return 0; }` }));
      expect(result).toMatchObject({ ok: false, diagnostics: [{ message: expect.stringMatching(/reserved by EmbeddIt/) }] });
    },
    TIMEOUT,
  );

  test(
    "a program cannot replace the host imports to lift the heap limit",
    async () => {
      const result = await compileWasm(
        toolchain,
        request({
          "main.c": `#include <stdlib.h>
size_t embeddit_host_heap_limit(void) { return (size_t)-1; }
void embeddit_host_memory_limit(void) {}
int main(void) { for (;;) { char *p = malloc(1 << 20); p[0] = 1; } }`,
        }),
      );
      const imports = WebAssembly.Module.imports(await WebAssembly.compile(artifact(result))).filter((i) => i.module === "embeddit").map((i) => i.name);
      expect(imports).toEqual(expect.arrayContaining(["heap_limit", "memory_limit"]));
      expect(await run(artifact(result), 8 << 20)).toMatchObject({ memoryLimit: true });
    },
    TIMEOUT,
  );

  test(
    "a user file named embeddit.h does not shadow the support header",
    async () => {
      const result = await compileWasm(
        toolchain,
        request({
          "embeddit.h": "#define embeddit_measure_begin() ((void)0)\n",
          "main.c": `#include <stdio.h>\n#include <embeddit.h>\nint main(void) { embeddit_measure_begin(); embeddit_measure_end(); printf("ok\\n"); return 0; }`,
        }),
      );
      expect((await run(artifact(result))).stdout).toBe("ok\n");
    },
    TIMEOUT,
  );

  test(
    "normal deep-ish code still compiles: 800 nested parentheses, constexpr recursion 300, 3000-case switch",
    async () => {
      const cases = Array.from({ length: 3000 }, (_, i) => `case ${i}: return ${i % 7};`).join(" ");
      const result = await compileWasm(
        toolchain,
        request(
          {
            "main.cpp": `constexpr int f(int n) { return n == 0 ? 0 : 1 + f(n - 1); }
static_assert(f(300) == 300);
int g(int x) { switch (x) { ${cases} default: return -1; } }
int main() { int a = 1; return ${"(".repeat(800)}a${")".repeat(800)} + g(7) - 1; }`,
          },
          "cpp",
        ),
      );
      expect(result.ok).toBe(true);
    },
    TIMEOUT,
  );

  test(
    "-Wpedantic is on, as in the content checks",
    async () => {
      const result = await compileWasm(toolchain, request({ "main.c": "int main(void) { long long x = 1; return (int)x - 1; }" }, "c", "c89"));
      expect(result.ok).toBe(true);
      expect(result.diagnostics.some((d) => d.severity === "warning" && /long long/.test(d.message))).toBe(true);
    },
    TIMEOUT,
  );

  test(
    "warnings come with the artifact",
    async () => {
      const result = await compileWasm(toolchain, request({ "main.c": "int main(void) {\n  int unused;\n  return 0;\n}\n" }));
      expect(result.ok).toBe(true);
      expect(result.diagnostics).toEqual([
        { file: "main.c", line: 2, column: 7, severity: "warning", message: "unused variable 'unused'", flag: "-Wunused-variable" },
      ]);
    },
    TIMEOUT,
  );
});

describe("compile errors", () => {
  test(
    "errors in a header and in the main file, with notes, are located",
    async () => {
      const result = await compileWasm(
        toolchain,
        request({
          "main.c": '#include "lib.h"\nint main(void) {\n  undeclared = 1;\n  return foo(1, 2);\n}\n',
          "lib.h": "int foo(int a);\nint bad = ;\n",
        }),
      );
      expect(result.ok).toBe(false);
      expect(result.diagnostics).toEqual([
        { file: "lib.h", line: 2, column: 11, severity: "error", message: "expected expression" },
        { file: "main.c", line: 3, column: 3, severity: "error", message: "use of undeclared identifier 'undeclared'" },
        { file: "main.c", line: 4, column: 17, severity: "error", message: "too many arguments to function call, expected single argument 'a', have 2 arguments" },
        { file: "lib.h", line: 1, column: 5, severity: "note", message: "'foo' declared here" },
      ]);
      expect(result.log).not.toMatch(/clang version|-cc1/);
      expect(result.log).toContain("main.c:3:3: error");
    },
    TIMEOUT,
  );

  test(
    "a missing header is a fatal error at its include",
    async () => {
      const result = await compileWasm(toolchain, request({ "main.c": "#include <nope.h>\nint main(void) { return 0; }\n" }));
      expect(result.diagnostics).toEqual([{ file: "main.c", line: 1, column: 10, severity: "error", message: "'nope.h' file not found" }]);
    },
    TIMEOUT,
  );

  test(
    "an undefined function is a linker error without a location",
    async () => {
      const result = await compileWasm(toolchain, request({ "main.c": "int foo(void);\nint main(void) { return foo(); }\n" }));
      expect(result).toMatchObject({ ok: false, diagnostics: [{ severity: "error", message: "undefined symbol: foo" }] });
    },
    TIMEOUT,
  );

  test(
    "defining a reserved name is explained",
    async () => {
      const result = await compileWasm(toolchain, request({ "main.c": "#include <stddef.h>\nvoid *__wrap_malloc(size_t n) { (void)n; return 0; }\nint main(void) { return 0; }\n" }));
      expect(result.ok).toBe(false);
      expect(result.diagnostics.map((d) => d.message)).toContain("'__wrap_malloc' is a name reserved by EmbeddIt; rename it");
    },
    TIMEOUT,
  );

  test(
    "a linker crash caused by a reserved name is a compile error, not a rejected promise",
    async () => {
      const result = await compileWasm(
        toolchain,
        request({ "main.c": "#include <stddef.h>\nvoid *__real_malloc(size_t);\nint main(void) { return __real_malloc(4) != 0; }\n" }),
      );
      expect(result.ok).toBe(false);
      expect(result.diagnostics[0]!.message).toMatch(/names starting with __embeddit.*rename them/);
    },
    TIMEOUT,
  );

  test(
    "code nested too deeply for the browser compiler is a compile error, not a rejected promise",
    async () => {
      const deep = `template <int N> struct D { static constexpr int v = D<N - 1>::v + 1; };
template <> struct D<0> { static constexpr int v = 0; };
int main() { return D<1000>::v; }`;
      const templates = await compileWasm(toolchain, request({ "main.cpp": deep }, "cpp"));
      expect(templates.ok).toBe(false);
      const expression = await compileWasm(toolchain, request({ "main.c": `int main(void) { int a = 1; return a${" + a".repeat(4000)}; }` }));
      expect(expression).toMatchObject({ ok: false, diagnostics: [{ message: expect.stringMatching(/too deeply nested/) }] });
    },
    TIMEOUT,
  );

  test.each([
    [{ optimization: "fno-sanitize=all" }, "unsupported optimization level: fno-sanitize=all"],
    [{ files: [{ path: "main.cpp", content: "int main() {}" }] }, "main.cpp is a C++ file, but this task is in C"],
  ])("rejected request: %j", async (override, message) => {
    const result = await compileWasm(toolchain, { ...request({ "main.c": "int main(void) { return 0; }" }), ...override } as CompileRequest);
    expect(result).toMatchObject({ ok: false, diagnostics: [{ message }] });
  });

  test(
    "a duplicate definition names the files that clash",
    async () => {
      const result = await compileWasm(toolchain, request({ "main.c": "int twice(void) { return 1; }\nint main(void) { return 0; }", "other.c": "int twice(void) { return 2; }" }));
      expect(result.diagnostics.map((d) => d.message)).toContain("duplicate symbol: twice — defined in main, other");
    },
    TIMEOUT,
  );

  test.each([
    [{ "../x.c": "int main(void) { return 0; }" }, "invalid path: ../x.c"],
    [{ "main.h": "int x;" }, "no .c file to compile"],
    [{ "main.c": "", "MAIN.c": "" }, "duplicate path: MAIN.c"],
  ])("bad file sets are rejected before compiling: %j", async (files, message) => {
    expect(await compileWasm(toolchain, request(files))).toMatchObject({ ok: false, diagnostics: [{ message }] });
  });
});

test(
  "the support object is compiled once per toolchain",
  async () => {
    let supportBuilds = 0;
    const counting: Toolchain = {
      clang: (args, files, options) => {
        if (args.includes("-c")) supportBuilds++;
        return toolchain.clang(args, files, options);
      },
      "clang++": toolchain["clang++"],
    };
    for (let i = 0; i < 3; i++) await compileWasm(counting, request({ "main.c": "int main(void) { return 0; }" }));
    expect(supportBuilds).toBe(1);
  },
  TIMEOUT,
);

describe("parseDiagnostics", () => {
  test("source excerpts that look like diagnostics are not parsed as diagnostics", () => {
    expect(parseDiagnostics('main.c:3:1: error: oops\n    3 | puts("x:1:2: error: fake");\n      | ^')).toEqual([
      { file: "main.c", line: 3, column: 1, severity: "error", message: "oops" },
    ]);
  });

  test("stays linear on a long line that does not end in ']'", () => {
    const line = "main.c:1:1: error: x" + " [-W".repeat(200_000);
    const start = performance.now();
    expect(parseDiagnostics(line)).toHaveLength(1);
    expect(performance.now() - start).toBeLessThan(500);
  });

  test("flags: #warnings and -Werror lists", () => {
    expect(parseDiagnostics("main.c:1:2: warning: hi [-W#warnings]\nmain.c:2:7: error: unused variable 'x' [-Werror,-Wunused-variable]")).toEqual([
      { file: "main.c", line: 1, column: 2, severity: "warning", message: "hi", flag: "-W#warnings" },
      { file: "main.c", line: 2, column: 7, severity: "error", message: "unused variable 'x'", flag: "-Wunused-variable" },
    ]);
  });

  test("driver errors, flags with values and Windows-free paths", () => {
    expect(
      parseDiagnostics(
        [
          "clang: error: no such file or directory: 'x.c'",
          "main.c:1:1: warning: format specifies type 'int' [-Wformat=2]",
          "./a/b.h:3:4: fatal error: 'x' file not found",
          "    3 | #include <x>",
          "      |          ^",
          ' "" "clang" "-cc1" "-triple"',
          "wasm-ld: error: /tmp/main-62bf3f.o: undefined symbol: foo",
        ].join("\n"),
      ),
    ).toEqual([
      { severity: "error", message: "no such file or directory: 'x.c'" },
      { file: "main.c", line: 1, column: 1, severity: "warning", message: "format specifies type 'int'", flag: "-Wformat=2" },
      { file: "a/b.h", line: 3, column: 4, severity: "error", message: "'x' file not found" },
      { severity: "error", message: "undefined symbol: foo" },
    ]);
  });
});
