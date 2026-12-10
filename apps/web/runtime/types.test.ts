import { expect, test } from "vitest";
import { checkLimits, DEFAULT_LIMITS, validateSourceFiles } from "./types.ts";

const files = (...paths: string[]) => paths.map((path) => ({ path, content: "" }));

test.each([["main.c"], ["main.c", "list.h", "lib/list.c"], ["a-b_c.1.c"], ["Main.cpp"]])("accepts %j", (...paths) => {
  expect(validateSourceFiles(files(...paths))).toBeNull();
});

test.each([
  "",
  "/etc/passwd",
  "../x.c",
  "lib/../../x.c",
  "./main.c",
  "...",
  ".h",
  "-o",
  "a/-include",
  "__embeddit/malloc.c",
  "a//b.c",
  "main.c/",
  "ма.c",
  "a b.c",
  "x\\y.c",
  "a".repeat(129),
])("rejects %j", (path) => {
  expect(validateSourceFiles(files(path))).toBe(`invalid path: ${path}`);
});

test("rejects paths that differ only in case", () => {
  expect(validateSourceFiles(files("main.c", "MAIN.C"))).toBe("duplicate path: MAIN.C");
});

test("rejects a file that is also used as a folder", () => {
  expect(validateSourceFiles(files("lib", "lib/list.c"))).toBe("path used as both file and folder: lib");
});

test("default limits are valid, Infinity means no limit", () => {
  expect(() => checkLimits(DEFAULT_LIMITS)).not.toThrow();
  expect(() => checkLimits({ ...DEFAULT_LIMITS, work: Infinity })).not.toThrow();
});

test.each([0, -1, NaN])("rejects a limit of %s", (value) => {
  expect(() => checkLimits({ ...DEFAULT_LIMITS, memoryBytes: value })).toThrow("limits.memoryBytes must be a positive number");
});
