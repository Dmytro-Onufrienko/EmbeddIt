import { describe, expect, test } from "vitest";
import { split } from "./LessonContent";

describe("split", () => {
  test("a ```c run block becomes an example with the ```output after it; prose and fragments stay Markdown", () => {
    const segments = split(["## Title", "", "```c run", "int main(void) { return 0; }", "```", "", "```output", "done", "```", "", "Text", "", "```c fragment", "a[5] = 0;", "```"].join("\n"));
    expect(segments).toHaveLength(3);
    expect(segments[0]).toEqual({ html: expect.stringContaining("<h2>Title</h2>") });
    expect(segments[1]).toEqual({ run: "int main(void) { return 0; }", language: "c", expected: "done" });
    expect((segments[2] as { html: string }).html).toMatch(/<p>Text<\/p>[\s\S]*<code class="language-c">a\[5\] = 0;/);
  });

  test("an output block not right after an example stays a code block", () => {
    expect(split("Text\n\n```output\nx\n```")).toEqual([{ html: expect.stringContaining('class="language-output"') }]);
  });
});
