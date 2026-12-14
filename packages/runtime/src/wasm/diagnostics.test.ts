import { expect, test } from "vitest";
import { cleanLog, parseDiagnostics } from "./diagnostics.ts";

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

test("driver errors, flags with values, relative paths and linker errors", () => {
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

test("a duplicate symbol names the source files it is defined in", () => {
  expect(
    parseDiagnostics(
      ["wasm-ld: error: duplicate symbol: helper", ">>> defined in /tmp/main-62bf3f.o", ">>> defined in /tmp/list-0a1b2c.o"].join("\n"),
    ),
  ).toEqual([{ severity: "error", message: "duplicate symbol: helper — defined in main, list" }]);
});

test("cleanLog drops the driver's version and -cc1 lines", () => {
  const log = ["clang version 22.0.0", "Target: wasm32-unknown-wasip1", ' "" "clang" "-cc1"', "main.c:1:1: error: oops", ""].join("\n");
  expect(cleanLog(log)).toBe("main.c:1:1: error: oops");
});
