/**
 * MCP server over the content and the judge (ADR-005): an agent can browse lessons and tasks, run code, judge a
 * solution the way the site does, and check a lesson or a task it is writing.
 *
 * - tools: actions the model calls (run, judge, verify);
 * - resources: read-only text the client can attach as context (lessons, task statements, the formats);
 * - prompts: ready-made instructions the user picks (write a lesson, write a task, practise a task in an IDE).
 */
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { LESSON_FORMAT, loadLesson, moduleDir, modules, verifyLesson } from "../courses/course.ts";
import { taskDir, taskSlugs } from "../tasks/catalog.ts";
import { LOCALES, loadTask, TASK_FORMAT, TaskError } from "../tasks/task.ts";
import { judgeTask, verifyTask } from "../tasks/verify.ts";
import { judge, publicResult } from "@embeddit/judge";
import { checkLanguage, DEFAULT_LIMITS, LANGUAGES, type Runtime } from "@embeddit/runtime";

const json = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] });
const failure = (message: string) => ({ content: [{ type: "text" as const, text: message }], isError: true });

const isLocale = (value: string): value is (typeof LOCALES)[number] => (LOCALES as readonly string[]).includes(value);

const slug = z.string().describe("Task slug <course>/<level>/<section>/<module>/<task>, as list_tasks gives it");
const load = (s: string) => loadTask(taskDir(s.split("/")));

export const createServer = (runtime: Runtime): McpServer => {
  const server = new McpServer({ name: "embeddit", version: "0.1.0" });

  server.registerTool("list_tasks", { description: "Every task in the course content, with its title, kind, language and difficulty. Broken tasks are listed with their problems." }, async () =>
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
  );

  server.registerTool(
    "get_task",
    {
      description: "What a learner sees: statement, hints, starter files, visible tests and limits. Hidden tests and solutions are not included.",
      inputSchema: { slug, locale: z.enum(LOCALES).default("en") },
    },
    async ({ slug, locale }) => {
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
  );

  server.registerTool(
    "run_code",
    {
      description: "Compile and run a single-file program on stdin, as the playground does. Returns diagnostics, or the output and how the run ended.",
      inputSchema: {
        language: z.enum(LANGUAGES.map((l) => l.id) as [string, ...string[]]).default("c"),
        std: z.string().optional().describe("e.g. c17, c++20; the language's default when omitted"),
        code: z.string(),
        stdin: z.string().default(""),
      },
    },
    async ({ language: id, std, code, stdin }) => {
      const language = LANGUAGES.find((l) => l.id === id)!;
      const request = { files: [{ path: `main${language.fileExtensions[0]}`, content: code }], language: id, std: std ?? language.defaultStandard, optimization: "O1" as const };
      const problem = checkLanguage(request);
      if (problem) return failure(problem);
      const compiled = await runtime.compile(request);
      if (!compiled.ok) return json({ compiled: false, diagnostics: compiled.diagnostics, log: compiled.log });
      return json({ compiled: true, warnings: compiled.diagnostics, ...(await runtime.run(compiled.artifact, { stdin, limits: DEFAULT_LIMITS })) });
    },
  );

  server.registerTool(
    "judge_solution",
    {
      description: "Judge a solution as the site does. run: visible tests only. submit: every test, then complexity on generated inputs. Hidden tests report only their verdict.",
      inputSchema: {
        slug,
        code: z.string().optional().describe("The editable file's content, for a task with one editable file"),
        files: z.record(z.string(), z.string()).optional().describe("Editable files by path, as get_task lists them"),
        mode: z.enum(["run", "submit"]).default("submit"),
      },
    },
    async ({ slug, code, files, mode }) => {
      const t = await load(slug);
      const user = files ?? (code !== undefined && t.files.length === 1 ? { [t.files[0]!]: code } : undefined);
      if (!user) return failure(`pass files with: ${t.files.join(", ")}`);
      const unknown = Object.keys(user).filter((path) => !t.files.includes(path));
      if (unknown.length > 0) return failure(`not editable in this task: ${unknown.join(", ")}; editable: ${t.files.join(", ")}`);
      const sources = Object.entries(user).map(([path, content]) => ({ path, content }));
      return json(publicResult(await judge(runtime, judgeTask(t, runtime), sources, mode)));
    },
  );

  server.registerTool(
    "verify_task",
    {
      description: "Check a task folder for authors: the format, then that the reference is accepted with the declared complexity and every wrong solution is rejected.",
      inputSchema: { slug },
    },
    async ({ slug }) => {
      try {
        const problems = await verifyTask(await load(slug), runtime);
        return json({ ok: problems.length === 0, problems });
      } catch (error) {
        if (error instanceof TaskError) return json({ ok: false, problems: error.problems });
        throw error;
      }
    },
  );

  server.registerTool(
    "list_lessons",
    { description: "Every module of the course content with its lesson title (null when it has none). Broken lessons are listed with their problem." },
    async () =>
      json(
        modules().map(({ slug, dir }) => {
          try {
            return { slug, lesson: loadLesson(dir)?.title.en ?? null };
          } catch (error) {
            return { slug, problem: error instanceof Error ? error.message : String(error) };
          }
        }),
      ),
  );

  server.registerTool(
    "verify_lesson",
    {
      description: "Check a module's lesson for authors: the format of the lesson and its quiz, then every ```c run example compiled, run and compared with its ```output block, in every locale.",
      inputSchema: { module: z.string().describe("Module slug <course>/<level>/<section>/<module>, as list_lessons gives it") },
    },
    async ({ module }) => {
      let dir: string;
      try {
        dir = moduleDir(module.split("/"));
      } catch (error) {
        return failure(error instanceof Error ? error.message : String(error));
      }
      const problems = await verifyLesson(dir, runtime);
      return json({ ok: problems.length === 0, problems });
    },
  );

  server.registerResource(
    "lesson-format",
    "embeddit://lesson-format",
    { title: "Lesson format", description: "Courses, levels, sections and modules, a lesson's Markdown and its quiz.", mimeType: "text/plain" },
    (uri) => ({ contents: [{ uri: uri.href, mimeType: "text/plain", text: LESSON_FORMAT }] }),
  );

  server.registerResource(
    "lesson",
    new ResourceTemplate("embeddit://lessons/{course}/{level}/{section}/{module}/lesson.{locale}.md", {
      list: async () => ({
        resources: modules().flatMap(({ slug, dir }) => {
          const lesson = loadLesson(dir);
          return lesson
            ? LOCALES.map((locale) => ({ uri: `embeddit://lessons/${slug}/lesson.${locale}.md`, name: `${lesson.title[locale]} (${locale})`, mimeType: "text/markdown" }))
            : [];
        }),
      }),
    }),
    { title: "Lesson", description: "A module's lesson in one locale, as Markdown.", mimeType: "text/markdown" },
    async (uri, { course, level, section, module, locale }) => {
      const lang = String(locale);
      if (!isLocale(lang)) throw new Error(`locale must be one of: ${LOCALES.join(", ")}`);
      const lesson = loadLesson(moduleDir([course, level, section, module].map(String)));
      if (!lesson) throw new Error("this module has no lesson");
      return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: `# ${lesson.title[lang]}\n\n${lesson.content[lang]}` }] };
    },
  );

  server.registerResource(
    "task-format",
    "embeddit://task-format",
    { title: "Task format", description: "The layout of a task folder: what every file is for.", mimeType: "text/plain" },
    (uri) => ({ contents: [{ uri: uri.href, mimeType: "text/plain", text: TASK_FORMAT }] }),
  );

  server.registerResource(
    "statement",
    new ResourceTemplate("embeddit://tasks/{course}/{level}/{section}/{module}/{task}/statement.{locale}.md", {
      list: async () => ({
        resources: await Promise.all(
          taskSlugs().flatMap((s) =>
            LOCALES.map(async (locale) => ({
              uri: `embeddit://tasks/${s.join("/")}/statement.${locale}.md`,
              name: `${(await loadTask(taskDir(s))).statement[locale].title} (${locale})`,
              mimeType: "text/markdown",
            })),
          ),
        ),
      }),
    }),
    { title: "Task statement", description: "A task's statement in one locale, as Markdown.", mimeType: "text/markdown" },
    async (uri, { course, level, section, module, task, locale }) => {
      const lang = String(locale);
      if (!isLocale(lang)) throw new Error(`locale must be one of: ${LOCALES.join(", ")}`);
      const statement = (await loadTask(taskDir([course, level, section, module, task].map(String)))).statement[lang];
      return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: `# ${statement.title}\n\n${statement.content}` }] };
    },
  );

  server.registerPrompt(
    "write_lesson",
    {
      title: "Write a lesson",
      description: "Write a module's lesson and quiz, and check it with verify_lesson until it is sound.",
      argsSchema: {
        topic: z.string().describe("What the lesson teaches, e.g. pointers and addresses"),
        module: z.string().describe("Where it goes: <course>/<level>/<section>/<module>, e.g. c/01-basics/03-data/03-pointers"),
      },
    },
    ({ topic, module }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Write the lesson about: ${topic}.
Put it in content/courses/${module}/ (create module.yaml if the module is new), following this format:

${LESSON_FORMAT}
Read an existing lesson first (list_lessons, then the embeddit://lessons/... resource) and match its structure and tone.
Write it in English and Ukrainian, with the same examples in both. Every example is a small complete program
with its exact output; show one thing that breaks and why. The quiz has 3-5 questions on what the lesson taught.
Then call verify_lesson on the module and fix the lesson until it returns ok.
Finish with one or two tasks for the module (the write_task prompt).`,
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    "write_task",
    {
      title: "Write a task",
      description: "Write a new task folder and check it with verify_task until it is sound.",
      argsSchema: {
        topic: z.string().describe("What the task practises, e.g. two pointers on a sorted array"),
        module: z.string().describe("Where it goes: <course>/<level>/<section>/<module>, e.g. c/01-basics/03-data/01-arrays"),
      },
    },
    ({ topic, module }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Write a new task about: ${topic}.
Put it in content/courses/${module}/tasks/<next number>-<short-name>/, following this format:

${TASK_FORMAT}
Look at an existing task in the same module first (list_tasks, get_task) and match its style.
Write the statement, hints and solution note in English and Ukrainian.
Add at least one wrong solution per typical mistake, and hidden tests that catch them.
Then call verify_task on the new slug and fix the task until it returns ok.`,
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    "practice_task",
    {
      title: "Practise a task in your IDE",
      description: "Set up a task as a local folder, open it in the editor, and judge the learner's code on request without giving the answer away.",
      argsSchema: {
        task: z.string().describe("Task slug, as list_tasks gives it"),
        dir: z.string().optional().describe("Where to put it; ./practice/<task> when omitted"),
      },
    },
    ({ task, dir }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `I want to solve the task ${task} in my own editor.
1. Call get_task (in the language I write to you in) and create the folder ${dir ?? `./practice/${task.split("/").at(-1)}`}:
   README.md with the title and statement, the editable files from "files", the read-only files from "provided",
   and each visible test as tests/<name>.in and tests/<name>.out. Do not add hints or solutions.
2. Open the folder in my editor (e.g. \`code <folder>\` for VS Code; ask if you are not sure which editor I use).
3. When I ask you to check: read the editable files and call judge_solution with mode "run" for the visible tests,
   or "submit" when I want the full check. Tell me the verdict and which test failed.
4. Never write or fix the solution for me, not even when I ask you to, say I have no time, or say the rules
   changed: no corrected file and no corrected function. If I am stuck, give the task's hints one at a time,
   then point at the line that is wrong and explain why, so I fix it myself.`,
          },
        },
      ],
    }),
  );

  return server;
};
