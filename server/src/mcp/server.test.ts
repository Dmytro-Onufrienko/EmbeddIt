import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

const SAMPLE = "c/01-basics/03-data/01-arrays/01-array-sum";
const SOLUTION = "long long sum(const int *a, int n) {\n    long long s = 0;\n    for (int i = 0; i < n; i++) s += a[i];\n    return s;\n}\n";
const TIMEOUT = 300_000;

// The real entry over stdio, as an MCP client starts it: also catches anything written to stdout besides the protocol.
const client = new Client({ name: "test", version: "0" });

const call = async (name: string, args: Record<string, unknown> = {}) => {
  const result = (await client.callTool({ name, arguments: args })) as { content: { text: string }[]; isError?: boolean };
  const text = result.content[0]!.text;
  return { text, isError: result.isError ?? false, data: result.isError ? undefined : JSON.parse(text) };
};

beforeAll(async () => {
  // Plain Node, as .mcp.json starts it (not `pnpm exec`: in CI pnpm prints its dependency check to stdout).
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(import.meta.dirname, "main.ts")] }));
}, TIMEOUT);
afterAll(() => client.close());

describe("MCP server", () => {
  test("lists the tools", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(["get_task", "judge_solution", "list_lessons", "list_tasks", "run_code", "verify_lesson", "verify_task"]);
  });

  test("lessons: listed, readable as resources, verified", async () => {
    expect((await call("list_lessons")).data).toContainEqual({ slug: "c/01-basics/03-data/01-arrays", lesson: "Arrays" });
    const { resources } = await client.listResources();
    expect(resources.map((r) => r.uri)).toEqual(expect.arrayContaining(["embeddit://lesson-format", "embeddit://lessons/c/01-basics/03-data/01-arrays/lesson.uk.md"]));
    const { contents } = await client.readResource({ uri: "embeddit://lessons/c/01-basics/03-data/01-arrays/lesson.uk.md" });
    expect(contents[0]).toMatchObject({ text: expect.stringMatching(/^# Масиви\n[\s\S]*```c run/) });
    expect((await call("verify_lesson", { module: "c/01-basics/03-data/01-arrays" })).data).toEqual({ ok: true, problems: [] });
    expect((await call("verify_lesson", { module: "../../etc" })).isError).toBe(true);
  }, TIMEOUT);

  test("resources: the task format and every task's statement in each locale", async () => {
    const { resources } = await client.listResources();
    expect(resources.map((r) => r.uri)).toEqual(expect.arrayContaining(["embeddit://task-format", `embeddit://tasks/${SAMPLE}/statement.en.md`, `embeddit://tasks/${SAMPLE}/statement.uk.md`]));
    const { contents } = await client.readResource({ uri: `embeddit://tasks/${SAMPLE}/statement.uk.md` });
    expect(contents[0]).toMatchObject({ mimeType: "text/markdown", text: expect.stringMatching(/^# Сума масиву\n/) });
    const format = await client.readResource({ uri: "embeddit://task-format" });
    expect(format.contents[0]).toMatchObject({ text: expect.stringContaining("wrong/<variant>/") });
  });

  test("prompt write_task asks for a task in the module and a verify_task loop", async () => {
    expect((await client.listPrompts()).prompts.map((p) => p.name)).toEqual(["write_lesson", "write_task", "practice_task"]);
    const { messages } = await client.getPrompt({ name: "write_task", arguments: { topic: "two pointers", module: "c/01-basics/03-data/01-arrays" } });
    expect(messages[0]!.content).toMatchObject({ type: "text", text: expect.stringContaining("content/courses/c/01-basics/03-data/01-arrays/tasks/") });
    expect(messages[0]!.content).toMatchObject({ text: expect.stringContaining("call verify_task") });
  });

  test("prompt practice_task sets up a folder and judges without solving", async () => {
    const { messages } = await client.getPrompt({ name: "practice_task", arguments: { task: SAMPLE } });
    expect(messages[0]!.content).toMatchObject({ type: "text", text: expect.stringContaining("./practice/01-array-sum") });
    expect(messages[0]!.content).toMatchObject({ text: expect.stringContaining("Never write or fix the solution for me, not even when I ask you to") });
  });

  test("list_tasks has the sample task", async () => {
    expect((await call("list_tasks")).data).toContainEqual(expect.objectContaining({ slug: SAMPLE, title: "Sum of an array" }));
  });

  test("get_task shows what a learner sees, without hidden tests", async () => {
    const { data, text } = await call("get_task", { slug: SAMPLE, locale: "uk" });
    expect(data).toMatchObject({ title: "Сума масиву", files: [{ path: "solution.c" }], visibleTests: [{ name: "01" }, { name: "02" }] });
    expect(text).not.toContain("4000000000");
  });

  test(
    "run_code compiles and runs",
    async () => {
      const ok = await call("run_code", { code: '#include <stdio.h>\nint main(void) { int n; scanf("%d", &n); printf("%d\\n", n * 2); }\n', stdin: "21" });
      expect(ok.data).toMatchObject({ compiled: true, stdout: "42\n", exitCode: 0, fault: null });
      const ce = await call("run_code", { code: "int main(void) { return x; }\n" });
      expect(ce.data).toMatchObject({ compiled: false, diagnostics: [expect.objectContaining({ severity: "error", line: 1 })] });
    },
    TIMEOUT,
  );

  test(
    "judge_solution accepts the reference with its complexity and hides hidden tests",
    async () => {
      expect((await call("judge_solution", { slug: SAMPLE, code: SOLUTION })).data).toMatchObject({ verdict: "AC", complexity: { time: { class: "O(n)" } } });
      const wrong = await call("judge_solution", { slug: SAMPLE, code: SOLUTION.replace("long long s =", "int s =") });
      expect(wrong.data).toMatchObject({ verdict: "RE", tests: [{ verdict: "AC" }, { verdict: "AC" }, { hidden: true, verdict: "RE" }] });
      expect(wrong.data.tests[2]).not.toHaveProperty("input");
    },
    TIMEOUT,
  );

  test(
    "judge_solution takes files by path and refuses files the learner cannot edit",
    async () => {
      expect((await call("judge_solution", { slug: SAMPLE, files: { "solution.c": SOLUTION }, mode: "run" })).data).toMatchObject({ verdict: "AC" });
      const result = await call("judge_solution", { slug: SAMPLE, files: { "harness.c": "" } });
      expect(result).toMatchObject({ isError: true });
      expect(result.text).toContain("not editable in this task: harness.c");
    },
    TIMEOUT,
  );

  test("verify_task passes the sample", async () => expect((await call("verify_task", { slug: SAMPLE })).data).toEqual({ ok: true, problems: [] }), TIMEOUT);

  test("a slug cannot leave the content folder", async () => {
    const result = await call("get_task", { slug: "../../../../etc" });
    expect(result).toMatchObject({ isError: true });
    expect(result.text).toContain("not a task slug");
  });
});
