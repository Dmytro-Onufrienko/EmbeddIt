import { describe, expect, test } from "vitest";
import { HIDDEN, limitCode } from "./guard.ts";

/** The text through the guard, fed in the given chunks. */
const guard = async (chunks: string[], lang: "en" | "uk" = "en") => {
  const source = new ReadableStream<string>({ start: (c) => (chunks.forEach((x) => c.enqueue(x)), c.close()) });
  let out = "";
  for await (const part of source.pipeThrough(limitCode(lang))) out += part;
  return out;
};
const everySplit = (text: string) => [[text], [...text], text.split(/(?<=\n)/)];

describe("limitCode", () => {
  const solution = "Here it is:\n```c\nlong long sum(const int *a, int n) {\n  long long s = 0;\n  for (int i = 0; i < n; i++) s += a[i];\n  return s;\n}\n```\nGood luck.";
  const pointer = "Line 2 is the problem:\n```c\nint s = 0;\n```\nWhat if the sum does not fit?";

  test.each(everySplit(solution))("a code block over 3 lines is hidden, however the stream is split (%#)", async (...chunks) => {
    expect(await guard(chunks)).toBe(`Here it is:\n${HIDDEN.en}\nGood luck.`);
  });

  test.each(everySplit(pointer))("a short block and the prose pass unchanged (%#)", async (...chunks) => {
    expect(await guard(chunks)).toBe(pointer);
  });

  test("an unclosed long block at the end is hidden too; the note follows the locale", async () => {
    expect(await guard(["```\n1\n2\n3\n4\n"], "uk")).toBe(`${HIDDEN.uk}\n`);
  });

  test("triple backticks in the middle of a line do not open a block", async () => {
    expect(await guard(["Use ", "```", " for code.\nok"])).toBe("Use ``` for code.\nok");
  });
});
