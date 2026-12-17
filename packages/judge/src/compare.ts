/**
 * Output comparison for test cases. A task chooses one comparator; the task loader defaults to "lines".
 * - "lines": line by line; trailing spaces/tabs on each line and trailing empty lines are ignored.
 * - "exact": identical text; only line endings (CRLF, lone CR) are normalized to LF.
 * - "tokens": whitespace-separated tokens must match; spacing and line breaks are ignored.
 * - "float": like "tokens", but numeric tokens may differ by `absolute` or by `relative` × |expected|
 *   (whichever is larger) when at least one of the two has a fraction or exponent, so "3" (from %g) and
 *   "3.0000001" match. Two plain integers ("1000000" vs "1000001") and non-finite values compare as text.
 * - "custom": a checker written by the task author (trusted content code), for tasks with several valid answers.
 *
 * Comparison runs on output from user code, so every path is linear in the output size.
 */
export type Comparator =
  | { kind: "lines" }
  | { kind: "exact" }
  | { kind: "tokens" }
  | { kind: "float"; absolute: number; relative: number }
  | { kind: "custom"; check: Checker };

/**
 * Receives the test input, the expected output and the program's raw stdout. Must be synchronous and
 * deterministic (same arguments, same result). A checker that throws or returns a malformed
 * result has a bug in task content: an Error propagates (CI runs every reference solution through it).
 */
export type Checker = (input: string, expected: string, actual: string) => { ok: true } | { ok: false; message: string };

/**
 * Where the first difference is, with short excerpts around it for the UI.
 * `null` excerpt: that side has no such line/token at all (distinct from an empty line).
 * Excerpts and checker messages contain expected data: the judge must not show them for hidden tests.
 */
export type Mismatch =
  /** `column` is 1-based, in Unicode code points, of the first differing character. */
  | { at: "line"; line: number; column: number; expected: string | null; actual: string | null }
  /** `token` is 1-based; `line` is where that token is in the actual output (or the expected one if actual has none). */
  | { at: "token"; token: number; line: number; expected: string | null; actual: string | null }
  | { at: "checker"; message: string };

export type Comparison = { ok: true } | { ok: false; mismatch: Mismatch };

const EXCERPT = 120;
const BEFORE = 40;

const isHigh = (c: number) => c >= 0xd800 && c <= 0xdbff;
const isLow = (c: number) => c >= 0xdc00 && c <= 0xdfff;

/** At most EXCERPT code units around `center` (0-based), never splitting a surrogate pair; "…" marks cuts. */
const excerpt = (s: string, center = 0): string => {
  if (s.length <= EXCERPT) return s;
  let start = Math.max(0, Math.min(center - BEFORE, s.length - (EXCERPT - 2)));
  let end = Math.min(s.length, start + EXCERPT - 2);
  if (start > 0 && isLow(s.charCodeAt(start))) start++;
  if (end < s.length && isHigh(s.charCodeAt(end - 1))) end--;
  return (start > 0 ? "…" : "") + s.slice(start, end) + (end < s.length ? "…" : "");
};

const lf = (s: string) => s.replace(/\r\n?/g, "\n");

/** Linear trimEnd for spaces and tabs only (a regex like /[ \t]+$/ is quadratic on long space runs). */
const trimSpaces = (line: string): string => {
  let end = line.length;
  while (end > 0 && (line.charCodeAt(end - 1) === 32 || line.charCodeAt(end - 1) === 9)) end--;
  return line.slice(0, end);
};

/** Index (UTF-16) of the first differing character, moved back to the start of a surrogate pair. */
const firstDifference = (a: string, b: string): number => {
  let i = 0;
  while (i < a.length && i < b.length && a.charCodeAt(i) === b.charCodeAt(i)) i++;
  if (i > 0 && isLow(a.charCodeAt(i) || b.charCodeAt(i)) && isHigh(a.charCodeAt(i - 1))) i--;
  return i;
};

const codePoints = (s: string) => Array.from(s).length;

const compareLines = (expected: string, actual: string, lenient: boolean): Comparison => {
  const prepare = (s: string) => {
    const lines = lf(s).split("\n");
    if (!lenient) return lines;
    const trimmed = lines.map(trimSpaces);
    while (trimmed.length && trimmed.at(-1) === "") trimmed.pop();
    return trimmed;
  };
  const [e, a] = [prepare(expected), prepare(actual)];
  for (let i = 0; i < Math.max(e.length, a.length); i++) {
    const [el, al] = [e[i], a[i]];
    if (el === al) continue;
    const at = el !== undefined && al !== undefined ? firstDifference(el, al) : 0;
    return {
      ok: false,
      mismatch: {
        at: "line",
        line: i + 1,
        column: codePoints((el ?? al ?? "").slice(0, at)) + 1,
        expected: el === undefined ? null : excerpt(el, at),
        actual: al === undefined ? null : excerpt(al, at),
      },
    };
  }
  return { ok: true };
};

type Token = { text: string; line: number };

const tokenize = (s: string): Token[] => {
  const result: Token[] = [];
  let line = 1;
  for (const match of s.matchAll(/\S+|\n/g)) {
    if (match[0] === "\n") line++;
    else result.push({ text: match[0], line });
  }
  return result;
};

const compareTokens = (expected: string, actual: string, equal: (e: string, a: string) => boolean): Comparison => {
  const [e, a] = [tokenize(lf(expected)), tokenize(lf(actual))];
  for (let i = 0; i < Math.max(e.length, a.length); i++) {
    const [et, at] = [e[i], a[i]];
    if (et && at && equal(et.text, at.text)) continue;
    const diff = et && at ? firstDifference(et.text, at.text) : 0;
    return {
      ok: false,
      mismatch: {
        at: "token",
        token: i + 1,
        line: (at ?? et)!.line,
        expected: et ? excerpt(et.text, diff) : null,
        actual: at ? excerpt(at.text, diff) : null,
      },
    };
  }
  return { ok: true };
};

// Unambiguous alternatives keep both regexes linear on user output (no overlapping \d runs).
const NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;
const INTEGER = /^[+-]?\d+$/;

const closeEnough = (expected: string, actual: string, absolute: number, relative: number): boolean => {
  if (expected === actual) return true;
  if (!NUMBER.test(expected) || !NUMBER.test(actual)) return false;
  if (INTEGER.test(expected) && INTEGER.test(actual)) return false;
  const [e, a] = [Number(expected), Number(actual)];
  if (!Number.isFinite(e) || !Number.isFinite(a)) return false;
  return Math.abs(e - a) <= Math.max(absolute, relative * Math.abs(e));
};

const checkerResult = (result: unknown): Comparison => {
  if (typeof result === "object" && result !== null && "ok" in result) {
    if (result.ok === true) return { ok: true };
    if (result.ok === false && "message" in result && typeof result.message === "string" && result.message.trim()) {
      return { ok: false, mismatch: { at: "checker", message: excerpt(result.message) } };
    }
  }
  throw new Error("custom checker returned a malformed result (expected { ok: true } or { ok: false, message: non-empty })");
};

export const compareOutput = (comparator: Comparator, input: string, expected: string, actual: string): Comparison => {
  switch (comparator.kind) {
    case "lines":
      return compareLines(expected, actual, true);
    case "exact":
      return compareLines(expected, actual, false);
    case "tokens":
      return compareTokens(expected, actual, (e, a) => e === a);
    case "float": {
      const { absolute, relative } = comparator;
      if (!(absolute >= 0 && relative >= 0 && Number.isFinite(absolute) && Number.isFinite(relative))) {
        throw new Error("float comparator: tolerances must be finite non-negative numbers");
      }
      return compareTokens(expected, actual, (e, a) => closeEnough(e, a, absolute, relative));
    }
    case "custom":
      return checkerResult(comparator.check(input, expected, actual));
  }
};
