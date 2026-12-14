import { describe, expect, test } from "vitest";
import { compareOutput, type Checker, type Comparator } from "./compare.ts";

const run = (comparator: Comparator, expected: string, actual: string, input = "") =>
  compareOutput(comparator, input, expected, actual);

describe("lines (default)", () => {
  const c: Comparator = { kind: "lines" };

  test.each([
    ["3\n", "3"],
    ["3\n", "3\n\n\n"],
    ["a b\nc\n", "a b  \nc\t\n"],
    ["a\nb\n", "a\r\nb\r\n"],
    ["", ""],
    ["", " \n\t\n"],
  ])("%j matches %j", (expected, actual) => {
    expect(run(c, expected, actual)).toEqual({ ok: true });
  });

  test("leading spaces and inner spacing still matter; the column points at the difference", () => {
    expect(run(c, "a b\n", " a b\n")).toEqual({ ok: false, mismatch: { at: "line", line: 1, column: 1, expected: "a b", actual: " a b" } });
    expect(run(c, "a b\n", "a  b\n")).toMatchObject({ ok: false, mismatch: { column: 3 } });
  });

  test("a missing line is null, not an empty string", () => {
    expect(run(c, "1\n2\n3\n", "1\n2\n")).toEqual({ ok: false, mismatch: { at: "line", line: 3, column: 1, expected: "3", actual: null } });
    expect(run(c, "1\n", "1\n2\n")).toEqual({ ok: false, mismatch: { at: "line", line: 2, column: 1, expected: null, actual: "2" } });
  });

  test("an empty line and a missing line are told apart", () => {
    expect(run(c, "1\n\n2\n", "1\n2\n")).toMatchObject({ ok: false, mismatch: { line: 2, expected: "", actual: "2" } });
  });

  test("a long line shows an excerpt around the difference", () => {
    const expected = Array.from({ length: 300 }, (_, i) => i).join(" ");
    const actual = expected.replace(" 250 ", " 999 ");
    const result = run(c, expected, actual);
    if (result.ok || result.mismatch.at !== "line") throw new Error("expected a line mismatch");
    expect(result.mismatch.expected).toContain("250");
    expect(result.mismatch.actual).toContain("999");
    expect(result.mismatch.actual!.startsWith("…")).toBe(true);
    expect(result.mismatch.actual!.length).toBeLessThanOrEqual(120);
  });

  test("never splits a surrogate pair when clipping", () => {
    const line = "😀".repeat(200);
    const result = run(c, line, line + "x");
    if (result.ok || result.mismatch.at !== "line") throw new Error("expected a line mismatch");
    for (const text of [result.mismatch.expected!, result.mismatch.actual!]) {
      expect(text).not.toMatch(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/);
    }
  });

  test("the column counts characters, not UTF-16 units, and never points inside an emoji", () => {
    expect(run(c, "😀😀", "😀😁")).toMatchObject({ ok: false, mismatch: { column: 2 } });
  });

  test("stays linear on a long run of spaces inside a line (user output can be hostile)", () => {
    const line = " ".repeat(200_000) + "x";
    const start = performance.now();
    expect(run(c, line, line)).toEqual({ ok: true });
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe("exact", () => {
  const c: Comparator = { kind: "exact" };

  test("only line endings are normalized", () => {
    expect(run(c, "a\nb\n", "a\r\nb\r\n")).toEqual({ ok: true });
    expect(run(c, "a\nb\n", "a\rb\r")).toEqual({ ok: true });
    expect(run(c, "3\n", "3 \n").ok).toBe(false);
  });

  test("a missing final newline is reported as a missing line, not two empty strings", () => {
    expect(run(c, "3\n", "3")).toEqual({ ok: false, mismatch: { at: "line", line: 2, column: 1, expected: "", actual: null } });
  });
});

describe("tokens", () => {
  const c: Comparator = { kind: "tokens" };

  test("spacing and line breaks are ignored", () => {
    expect(run(c, "1 2 3\n", "1\n2   3")).toEqual({ ok: true });
  });

  test("a long token shows an excerpt around the difference", () => {
    const token = "a".repeat(300);
    const result = run(c, token + "x", token + "y");
    if (result.ok || result.mismatch.at !== "token") throw new Error("expected a token mismatch");
    expect(result.mismatch.expected!.endsWith("x")).toBe(true);
    expect(result.mismatch.actual!.endsWith("y")).toBe(true);
  });

  test("reports token position with its line, and a missing token as null", () => {
    expect(run(c, "1 2\n3", "1 2\n5")).toEqual({ ok: false, mismatch: { at: "token", token: 3, line: 2, expected: "3", actual: "5" } });
    expect(run(c, "1 2 3", "1 2")).toEqual({ ok: false, mismatch: { at: "token", token: 3, line: 1, expected: "3", actual: null } });
    expect(run(c, "1", "1 2")).toEqual({ ok: false, mismatch: { at: "token", token: 2, line: 1, expected: null, actual: "2" } });
  });
});

describe("float", () => {
  const c: Comparator = { kind: "float", absolute: 1e-6, relative: 1e-6 };

  test.each([
    ["3.141593", "3.14159265"],
    ["1e9", "1000000000.5"],
    ["0.0", "-0.0000001"],
    ["x = 2.5", "x = 2.5000001"],
    ["2.0", "2"],
    ["nan", "nan"],
    ["inf", "inf"],
  ])("%j accepts %j", (expected, actual) => {
    expect(run(c, expected, actual)).toEqual({ ok: true });
  });

  test.each([
    ["3", "3.0000001"],
    ["2", "2.0"],
    ["0", "0.0"],
    [".5e3", "500"],
  ])("tolerance applies when either side is fractional: %j accepts %j", (expected, actual) => {
    expect(run(c, expected, actual)).toEqual({ ok: true });
  });

  test.each([
    ["3.14", "3.15"],
    ["1e9", "1000002000"],
    ["2.5", "abc"],
    ["nan", "0"],
    ["1.0", "0x1"],
    ["1000000", "1000001"],
    ["1e400", "5"],
    ["2.5", "1e400"],
    ["1.0 2.0", "1.0"],
  ])("%j rejects %j", (expected, actual) => {
    expect(run(c, expected, actual).ok).toBe(false);
  });

  test("stays linear on a long digit run in the actual output (user output can be hostile)", () => {
    const start = performance.now();
    expect(run(c, "1.5", "1".repeat(200_000) + "x").ok).toBe(false);
    expect(performance.now() - start).toBeLessThan(500);
  });

  test.each([
    [{ absolute: -1, relative: 0 }],
    [{ absolute: Number.NaN, relative: 0 }],
    [{ absolute: Number.POSITIVE_INFINITY, relative: 0 }],
  ])("invalid tolerances are a content error: %j", (tolerance) => {
    expect(() => run({ kind: "float", ...tolerance }, "1.0", "1.0")).toThrow(/tolerances/);
  });
});

describe("custom", () => {
  // Any valid answer: two numbers from the input that sum to the target.
  const pairSum: Checker = (input, _expected, actual) => {
    const [target, ...nums] = input.split(/\s+/).filter(Boolean).map(Number);
    const [a, b] = actual.split(/\s+/).filter(Boolean).map(Number);
    return a !== undefined && b !== undefined && nums.includes(a) && nums.includes(b) && a + b === target
      ? { ok: true }
      : { ok: false, message: "pair does not sum to the target" };
  };

  test("accepts any valid answer and passes the checker's message through", () => {
    const c: Comparator = { kind: "custom", check: pairSum };
    expect(run(c, "1 4", "4 1", "5 1 2 3 4")).toEqual({ ok: true });
    expect(run(c, "1 4", "2 3", "5 1 2 3 4")).toEqual({ ok: true });
    expect(run(c, "1 4", "1 2", "5 1 2 3 4")).toEqual({ ok: false, mismatch: { at: "checker", message: "pair does not sum to the target" } });
  });

  test("a throwing or malformed checker is a content error, reported clearly", () => {
    const throwing: Checker = () => {
      throw new Error("bug in checker");
    };
    expect(() => run({ kind: "custom", check: throwing }, "", "")).toThrow("bug in checker");
    const malformed = (() => ({ ok: false })) as unknown as Checker;
    expect(() => run({ kind: "custom", check: malformed }, "", "")).toThrow(/malformed/);
    const silent = (() => ({ ok: false, message: " " })) as Checker;
    expect(() => run({ kind: "custom", check: silent }, "", "")).toThrow(/malformed/);
    const asyncChecker = (async () => ({ ok: true })) as unknown as Checker;
    expect(() => run({ kind: "custom", check: asyncChecker }, "", "")).toThrow(/malformed/);
  });
});
