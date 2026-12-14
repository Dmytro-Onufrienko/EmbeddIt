import { describe, expect, test } from "vitest";
import { classify, compareClasses, type ComplexityClass, type Sample } from "./complexity.ts";

const doubling = [1024, 2048, 4096, 8192, 16384, 32768];
const samples = (f: (n: number) => number, sizes = doubling): Sample[] => sizes.map((n) => ({ n, value: Math.round(f(n)) }));
const lg = Math.log2;
const factorial = (n: number) => Array.from({ length: n }, (_, i) => i + 1).reduce((a, b) => a * b, 1);

describe("growth with constant offsets and lower-order terms", () => {
  const cases: [string, ComplexityClass | null, (n: number) => number, number[]?][] = [
    ["constant", "O(1)", () => 1168],
    ["zero", "O(1)", () => 0],
    ["7 log n + 100", "O(log n)", (n) => 7 * lg(n) + 100],
    ["3√n + 50", "O(√n)", (n) => 3 * Math.sqrt(n) + 50],
    ["3n + 10⁴", "O(n)", (n) => 3 * n + 10_000],
    ["10⁶ setup + n", "O(n)", (n) => 1e6 + n],
    ["12n + 40 log n + 500", "O(n)", (n) => 12 * n + 40 * lg(n) + 500],
    ["n log n + 50n (input dominates)", "O(n log n)", (n) => n * lg(n) + 50 * n],
    ["2n log n + 1000", "O(n log n)", (n) => 2 * n * lg(n) + 1000],
    ["n² + 100n + 1000", "O(n²)", (n) => n * n + 100 * n + 1000],
    ["n² on sizes 100…1600", "O(n²)", (n) => n * n, [100, 200, 400, 800, 1600]],
    ["n² on sizes 512…1023 (overflow regression)", "O(n²)", (n) => n * n, [512, 640, 768, 896, 1023]],
    ["n³/6 + n²", "O(n³)", (n) => n ** 3 / 6 + n * n, [20, 40, 80, 160, 320, 640]],
    ["2ⁿ + 10n", "O(cⁿ)", (n) => 2 ** n + 10 * n, [10, 12, 14, 16, 18, 20]],
    ["1.5ⁿ", "O(cⁿ)", (n) => 1.5 ** n, [10, 14, 18, 22, 26, 30]],
    ["3ⁿ", "O(cⁿ)", (n) => 3 ** n, [5, 7, 9, 11, 13, 15]],
    ["naive Fibonacci φⁿ", "O(cⁿ)", (n) => 3 * 1.618 ** n, [15, 18, 21, 24, 27, 30]],
    ["n log n with ±1.5 % deterministic wobble (pins the 3 % limit from below)", "O(n log n)", (n) => n * lg(n) * (1 + 0.015 * Math.sin(n))],
    ["50n + 0.001n² (exact, large linear term)", "O(n²)", (n) => 50 * n + 0.001 * n * n],
    ["n² log n (known limit)", "O(n²)", (n) => n * n * lg(n)],
    // Between classes: reported as null with the nearest classes, never as a confident wrong class.
    ["100n + n log n (exact; the simpler O(n) would claim better than the truth)", null, (n) => 100 * n + n * lg(n)],
    ["n√n", null, (n) => n * Math.sqrt(n)],
    ["n log² n", null, (n) => n * lg(n) ** 2],
    ["n! (faster than any cⁿ)", null, factorial, [5, 6, 7, 8, 9, 10]],
    ["table doubling (irregular)", null, (n) => 3 * n + 2 ** Math.ceil(lg(n * 1.3)) * 2, [1000, 1500, 2300, 3500, 5200, 7800, 11700]],
  ];
  test.each(cases)("%s → %s", (_name, expected, f, sizes) => {
    expect(classify(samples(f, sizes)).class).toBe(expected);
  });
});

test("between-class results come with the nearest classes and the effective exponent", () => {
  const result = classify(samples((n) => n * Math.sqrt(n)));
  expect(result.class).toBeNull();
  expect(result.nearest).toContain("O(n²)");
  expect(result.exponent).toBeGreaterThan(1.4);
  expect(result.exponent).toBeLessThan(1.6);
});

test("fit quality and span are reported for the UI", () => {
  const result = classify(samples((n) => 3 * n + 7));
  expect(result).toMatchObject({ class: "O(n)", span: 32 });
  expect(result.error).toBeLessThan(0.001);
});

test("invalid input is rejected", () => {
  const four = [1, 2, 3, 4].map((n) => ({ n, value: n }));
  expect(() => classify(four)).toThrow(/at least 5/);
  expect(() => classify([...four, { n: 4, value: 9 }])).toThrow(/distinct/);
  expect(() => classify([...four, { n: 0, value: 1 }])).toThrow(/sizes/);
  expect(() => classify([...four, { n: 5, value: Number.POSITIVE_INFINITY }])).toThrow(/finite/);
});

test("compareClasses orders classes from cheaper to more expensive", () => {
  expect(compareClasses("O(n log n)", "O(n)")).toBe(1);
  expect(compareClasses("O(n)", "O(n)")).toBe(0);
  expect(compareClasses("O(log n)", "O(n)")).toBe(-1);
  expect(compareClasses("O(cⁿ)", "O(n³)")).toBe(1);
});
