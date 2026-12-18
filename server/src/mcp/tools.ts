/** MCP tools: actions the model calls. Each one runs the same code as the site (loadTask, judge, verifyTask). */
import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { loadLesson, moduleDir, modules, verifyLesson } from "../courses/course.ts";
import { taskDir, taskSlugs } from "../tasks/catalog.ts";
import { LOCALES, loadTask, TaskError } from "../tasks/task.ts";
import { judgeTask, verifyTask } from "../tasks/verify.ts";
import { judge, publicResult } from "@embeddit/judge";
import { checkLanguage, DEFAULT_LIMITS, LANGUAGES, type Runtime } from "@embeddit/runtime";

export type Tool = {
  name: string;
  description: string;
  inputSchema?: z.ZodRawShape;
  handler: (args: never, runtime: Runtime) => Promise<CallToolResult>;
};

/** Types the handler's arguments from inputSchema. */
const tool = <S extends z.ZodRawShape = Record<never, never>>(t: {
  name: string;
  description: string;
  inputSchema?: S;
  handler: (args: z.output<z.ZodObject<S>>, runtime: Runtime) => Promise<CallToolResult>;
}): Tool => t;

const json = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });
const failure = (message: string) => ({ content: [{ type: "text" as const, text: message }], isError: true });

const slug = z.string().describe("Task slug <course>/<level>/<section>/<module>/<task>, as list_tasks gives it");
const load = (s: string) => loadTask(taskDir(s.split("/")));

export const tools: Tool[] = [
  tool({
    name: "list_tasks",
    description: "Every task in the course content, with its title, kind, language and difficulty. Broken tasks are listed with their problems.",
    handler: async () =>
      json(
        await Promise.all(
          taskSlugs().map(async (s) => {
            const id = s.join("/");
            try {
              const t = await loadTask(taskDir(s));
              return { slug: id, title: t.statement.en.title, kind: t.kind, language: t.language, difficulty: t.difficulty, tags: t.tags };
            } catch (error) {
              return { slug: id, problems: error instanceof TaskError ? error.problems : [String(error)] };
            }
          }),
        ),
      ),
  }),
  tool({
    name: "get_task",
    description: "What a learner sees: statement, hints, starter files, visible tests and limits. Hidden tests and solutions are not included.",
    inputSchema: { slug, locale: z.enum(LOCALES).default("en") },
    handler: async ({ slug, locale }) => {
      const t = await load(slug);
      return json({
        title: t.statement[locale].title,
        statement: t.statement[locale].content,
        hints: t.hints[locale],
        kind: t.kind,
        language: t.language,
        std: t.std,
        files: t.starter,
        provided: t.provided,
        visibleTests: t.tests.filter((x) => !x.hidden).map(({ name, input, expected }) => ({ name, input, expected })),
        limits: t.limits,
        complexity: t.complexity && { time: t.complexity.time, memory: t.complexity.memory },
      });
    },
  }),
  tool({
    name: "run_code",
    description: "Compile and run a single-file program on stdin, as the playground does. Returns diagnostics, or the output and how the run ended.",
    inputSchema: {
      language: z.enum(LANGUAGES.map((l) => l.id) as [string, ...string[]]).default("c"),
      std: z.string().optional().describe("e.g. c17, c++20; the language's default when omitted"),
      code: z.string(),
      stdin: z.string().default(""),
    },
    handler: async ({ language: id, std, code, stdin }, runtime) => {
      const language = LANGUAGES.find((l) => l.id === id)!;
      const request = { files: [{ path: `main${language.fileExtensions[0]}`, content: code }], language: id, std: std ?? language.defaultStandard, optimization: "O1" as const };
      const problem = checkLanguage(request);
      if (problem) return failure(problem);
      const compiled = await runtime.compile(request);
      if (!compiled.ok) return json({ compiled: false, diagnostics: compiled.diagnostics, log: compiled.log });
      return json({ compiled: true, warnings: compiled.diagnostics, ...(await runtime.run(compiled.artifact, { stdin, limits: DEFAULT_LIMITS })) });
    },
  }),
  tool({
    name: "judge_solution",
    description: "Judge a solution as the site does. run: visible tests only. submit: every test, then complexity on generated inputs. Hidden tests report only their verdict.",
    inputSchema: {
      slug,
      code: z.string().optional().describe("The editable file's content, for a task with one editable file"),
      files: z.record(z.string(), z.string()).optional().describe("Editable files by path, as get_task lists them"),
      mode: z.enum(["run", "submit"]).default("submit"),
    },
    handler: async ({ slug, code, files, mode }, runtime) => {
      const t = await load(slug);
      const user = files ?? (code !== undefined && t.files.length === 1 ? { [t.files[0]!]: code } : undefined);
      if (!user) return failure(`pass files with: ${t.files.join(", ")}`);
      const unknown = Object.keys(user).filter((path) => !t.files.includes(path));
      if (unknown.length > 0) return failure(`not editable in this task: ${unknown.join(", ")}; editable: ${t.files.join(", ")}`);
      const sources = Object.entries(user).map(([path, content]) => ({ path, content }));
      return json(publicResult(await judge(runtime, judgeTask(t, runtime), sources, mode)));
    },
  }),
  tool({
    name: "verify_task",
    description: "Check a task folder for authors: the format, then that the reference is accepted with the declared complexity and every wrong solution is rejected.",
    inputSchema: { slug },
    handler: async ({ slug }, runtime) => {
      try {
        const problems = await verifyTask(await load(slug), runtime);
        return json({ ok: problems.length === 0, problems });
      } catch (error) {
        if (error instanceof TaskError) return json({ ok: false, problems: error.problems });
        throw error;
      }
    },
  }),
  tool({
    name: "list_lessons",
    description: "Every module of the course content with its lesson title (null when it has none). Broken lessons are listed with their problem.",
    handler: async () =>
      json(
        modules().map(({ slug, dir }) => {
          try {
            return { slug, lesson: loadLesson(dir)?.title.en ?? null };
          } catch (error) {
            return { slug, problem: error instanceof Error ? error.message : String(error) };
          }
        }),
      ),
  }),
  tool({
    name: "verify_lesson",
    description: "Check a module's lesson for authors: the format of the lesson and its quiz, then every ```c run example compiled, run and compared with its ```output block, in every locale.",
    inputSchema: { module: z.string().describe("Module slug <course>/<level>/<section>/<module>, as list_lessons gives it") },
    handler: async ({ module }, runtime) => {
      let dir: string;
      try {
        dir = moduleDir(module.split("/"));
      } catch (error) {
        return failure(error instanceof Error ? error.message : String(error));
      }
      const problems = await verifyLesson(dir, runtime);
      return json({ ok: problems.length === 0, problems });
    },
  }),
];
