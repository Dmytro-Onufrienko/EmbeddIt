/** Task format (ADR-002): one folder per task, read from disk at build time or by the content check. See TASK_FORMAT. */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parse } from "yaml";
import { z } from "zod";
import { COMPLEXITY_CLASSES, type Checker, type Comparator, type TestCase } from "@embeddit/judge";
import { checkLanguage, DEFAULT_LIMITS, LANGUAGES, type SourceFile } from "@embeddit/runtime";

export const LOCALES = ["en", "uk"] as const;

/** The task folder layout, for people and for agents (the MCP server serves it as a resource). */
export const TASK_FORMAT = `A task is a folder: content/courses/<course>/<level>/<section>/<module>/tasks/<task>/

  task.yaml                      kind (stdin | function), std { default, allowed }, difficulty 1-3, files (editable),
                                 optional: language (c), target (wasm), optimization (O1), limits, comparator
                                 (lines | exact | tokens | custom | { kind: float, absolute, relative }), tags,
                                 complexity { sizes (at least 5), time, memory } with classes like O(n), O(n log n)
  statement.{en,uk}.md           front matter \`title:\`, then the text
  hints.{en,uk}.md               exactly three \`## \` sections: direction, key idea, near-solution
  solution-note.{en,uk}.md       shown after an accepted submit
  starter/<files>                what the learner starts with: exactly \`files\`
  reference/<files>              the reference solution: exactly \`files\`
  wrong/<variant>/<some files>   deliberately wrong solutions; each must be rejected (WA, RE, TLE, ...)
  hidden/                        compiled with the learner's files, never shown (a function task's harness,
                                 which calls the learner's code between embeddit_measure_begin() and
                                 embeddit_measure_end() from <embeddit.h>)
  provided/                      shown read-only and compiled with the learner's files
  tests/{visible,hidden}/NAME.in + NAME.out
  gen.ts                         with complexity: default export (n: number) => string, the input of size n
  checker.ts                     with comparator custom: default export (input, expected, actual) => { ok } | { ok: false, message }
`;

const comparator = z.union([
  z.enum(["lines", "exact", "tokens", "custom"]).transform((kind) => ({ kind })),
  z.object({ kind: z.literal("float"), absolute: z.number().nonnegative(), relative: z.number().nonnegative() }).strict(),
]);

const complexityClass = z.enum(COMPLEXITY_CLASSES);

export const taskSchema = z
  .object({
    /** stdin: a whole program on stdin/stdout. function: the learner's function is called by a harness in hidden/. */
    kind: z.enum(["stdin", "function"]),
    language: z.string().default("c"),
    target: z.string().default("wasm"),
    std: z.object({ default: z.string(), allowed: z.array(z.string()).min(1) }).strict(),
    optimization: z.enum(["O0", "O1", "O2", "O3", "Os"]).default("O1"),
    limits: z
      .object({
        work: z.number().positive(),
        memoryBytes: z.number().int().positive(),
        outputBytes: z.number().int().positive(),
        wallMs: z.number().int().positive(),
      })
      .strict()
      .partial()
      .default({})
      .transform((limits) => ({ ...DEFAULT_LIMITS, ...limits })),
    comparator: comparator.default({ kind: "lines" }),
    difficulty: z.number().int().min(1).max(3),
    tags: z.array(z.string().regex(/^[a-z0-9-]+$/)).default([]),
    /** Files the learner edits. */
    files: z.array(z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*(\/[A-Za-z0-9][A-Za-z0-9_.-]*)*$/)).min(1),
    /** Complexity graded on generated inputs of these sizes (judge/complexity.ts). */
    complexity: z
      .object({
        sizes: z
          .array(z.number().int().positive())
          .min(5, "at least 5 sizes")
          .refine((sizes) => new Set(sizes).size === sizes.length, "sizes must be distinct"),
        time: complexityClass,
        memory: complexityClass,
      })
      .strict()
      .optional(),
  })
  .strict()
  .superRefine((task, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
    const language = LANGUAGES.find((l) => l.id === task.language);
    if (!language) return issue(["language"], `unknown language: ${task.language}`);
    if (!language.targets.includes(task.target as never)) issue(["target"], `${language.name} does not run on ${task.target}`);
    for (const [i, std] of task.std.allowed.entries()) {
      const problem = checkLanguage({ language: task.language, std });
      if (problem) issue(["std", "allowed", i], problem);
    }
    if (!task.std.allowed.includes(task.std.default)) issue(["std", "default"], "std.default must be one of std.allowed");
  });

export type TaskConfig = z.infer<typeof taskSchema>;

export type Text = { title?: string; content: string };
export type Hint = { title: string; body: string };

export type Task = TaskConfig & {
  statement: Record<(typeof LOCALES)[number], Text>;
  hints: Record<(typeof LOCALES)[number], Hint[]>;
  solutionNote: Record<(typeof LOCALES)[number], string>;
  starter: SourceFile[];
  reference: SourceFile[];
  wrong: { variant: string; files: SourceFile[] }[];
  hidden: SourceFile[];
  provided: SourceFile[];
  tests: TestCase[];
  generate?: (n: number) => string;
  comparatorImpl: Comparator;
};

export class TaskError extends Error {
  readonly dir: string;
  readonly problems: string[];

  constructor(dir: string, problems: string[]) {
    super(`${dir}:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
    this.dir = dir;
    this.problems = problems;
  }
}

/** Relative paths of all files under `dir` (dot files skipped). */
const filesIn = (dir: string, prefix = ""): string[] => {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => !name.startsWith("."))
    .flatMap((name) => (statSync(join(dir, name)).isDirectory() ? filesIn(join(dir, name), `${prefix}${name}/`) : [`${prefix}${name}`]));
};

/** `---\ntitle: …\n---\n` front matter, then the body. */
export const frontMatter = (text: string): Text => {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!match) return { content: text.trim() };
  const data = parse(match[1]!) as { title?: unknown } | null;
  return { title: typeof data?.title === "string" ? data.title : undefined, content: text.slice(match[0].length).trim() };
};

const hintSections = (text: string): Hint[] | string => {
  const [before = "", ...parts] = text.split(/^## /m);
  if (before.trim()) return 'text before the first "## " section would never be shown';
  const hints = parts.map((s) => {
    const [title = "", ...body] = s.split("\n");
    return { title: title.trim(), body: body.join("\n").trim() };
  });
  if (hints.length !== 3 || hints.some((h) => !h.title || !h.body)) return `expected exactly 3 "## " sections with text, found ${hints.length}`;
  return hints;
};

const KNOWN = new Set(["task.yaml", "gen.ts", "checker.ts", "starter", "reference", "wrong", "hidden", "provided", "tests", ...["statement", "hints", "solution-note"].flatMap((t) => LOCALES.map((l) => `${t}.${l}.md`))]);

/** Reads and checks a task folder. Throws TaskError with every problem found. */
export const loadTask = async (dir: string): Promise<Task> => {
  const problems: string[] = [];
  const fail = (message: string) => problems.push(message);
  const has = (path: string) => existsSync(join(dir, path));
  const read = (path: string) => readFileSync(join(dir, path), "utf8");

  for (const name of readdirSync(dir)) if (!name.startsWith(".") && !KNOWN.has(name)) fail(`${name}: unexpected in a task folder`);
  if (!has("task.yaml")) throw new TaskError(dir, ["missing task.yaml"]);
  const parsed = taskSchema.safeParse(parse(read("task.yaml")));
  if (!parsed.success) throw new TaskError(dir, parsed.error.issues.map((i) => `task.yaml: ${i.path.join(".") || "(root)"}: ${i.message}`));
  const config = parsed.data;

  const statement = {} as Task["statement"];
  const hints = {} as Task["hints"];
  const solutionNote = {} as Task["solutionNote"];
  for (const locale of LOCALES) {
    const file = (name: string): string | undefined => {
      const path = `${name}.${locale}.md`;
      const text = has(path) ? read(path) : "";
      if (text.trim()) return text;
      fail(has(path) ? `${path} is empty` : `missing ${path}`);
    };
    const s = file("statement");
    if (s !== undefined) {
      statement[locale] = frontMatter(s);
      if (!statement[locale].title) fail(`statement.${locale}.md: missing title in front matter`);
    }
    const h = file("hints");
    if (h !== undefined) {
      const result = hintSections(h);
      if (typeof result === "string") fail(`hints.${locale}.md: ${result}`);
      else hints[locale] = result;
    }
    const n = file("solution-note");
    if (n !== undefined) solutionNote[locale] = n.trim();
  }

  const editable = [...config.files].sort();
  for (const folder of ["starter", "reference"]) {
    const found = filesIn(join(/* turbopackIgnore: true */ dir, folder)).sort(); // content is read at build time only
    if (found.join("\n") !== editable.join("\n")) fail(`${folder}/ must hold exactly the editable files (${editable.join(", ")}), found: ${found.join(", ") || "nothing"}`);
  }
  const wrong = filesIn(join(dir, "wrong"));
  if (wrong.length === 0) fail("missing wrong/<variant>/: at least one deliberately wrong solution");
  for (const path of wrong) {
    if (!config.files.includes(path.split("/").slice(1).join("/"))) fail(`wrong/${path}: expected wrong/<variant>/<one of: ${config.files.join(", ")}>`);
  }
  const hidden = filesIn(join(dir, "hidden"));
  const provided = filesIn(join(dir, "provided"));
  for (const path of [...hidden, ...provided]) if (config.files.includes(path)) fail(`${path} is editable and cannot also be a task file`);
  if (hidden.some((h) => provided.includes(h))) fail("a file cannot be both in hidden/ and provided/");
  const sources = LANGUAGES.find((l) => l.id === config.language)!.fileExtensions.filter((e) => e !== ".h" && e !== ".hpp");
  if (config.kind === "function" && !hidden.some((f) => sources.some((e) => f.endsWith(e)))) fail("missing hidden/<harness>: function tasks call the learner's code from a hidden harness");
  if (config.complexity && !has("gen.ts")) fail("missing gen.ts: complexity is measured on generated inputs");
  if (!config.complexity && has("gen.ts")) fail("gen.ts is only used with complexity");
  if (config.comparator.kind === "custom" && !has("checker.ts")) fail("missing checker.ts: comparator is custom");
  if (config.comparator.kind !== "custom" && has("checker.ts")) fail("checker.ts is only used with comparator: custom");

  const tests: TestCase[] = [];
  for (const group of ["visible", "hidden"] as const) {
    const files = filesIn(join(dir, "tests", group));
    const names: string[] = [];
    for (const file of files) {
      const match = /^([^/]+)\.(in|out)$/.exec(file);
      if (!match) {
        fail(`tests/${group}/${file}: test files are NAME.in and NAME.out`);
        continue;
      }
      if (!files.includes(`${match[1]}.${match[2] === "in" ? "out" : "in"}`)) fail(`tests/${group}/${file} has no pair`);
      else if (match[2] === "in") names.push(match[1]!);
    }
    if (names.length === 0) fail(`missing tests/${group}/*.in + *.out: at least one ${group} test`);
    for (const name of names.sort()) tests.push({ name, input: read(`tests/${group}/${name}.in`), expected: read(`tests/${group}/${name}.out`), hidden: group === "hidden" });
  }
  const extra = filesIn(join(dir, "tests")).filter((f) => !/^(visible|hidden)\//.test(f));
  if (extra.length > 0) fail(`tests/ holds only visible/ and hidden/, found: ${extra.join(", ")}`);

  if (problems.length > 0) throw new TaskError(dir, problems);

  const files = (folder: string, names: string[]) => names.map((path) => ({ path, content: read(`${folder}/${path}`) }));
  // Task scripts are trusted content code, run by Node at build time.
  // ponytail: imported straight from disk; the browser will need them bundled when tasks are judged on the page.
  const script = async <T>(name: string): Promise<T> => ((await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ pathToFileURL(join(dir, name)).href)) as { default: T }).default;
  return {
    ...config,
    statement,
    hints,
    solutionNote,
    starter: files("starter", config.files),
    reference: files("reference", config.files),
    wrong: Object.entries(Object.groupBy(wrong, (path) => path.split("/")[0]!)).map(([variant, paths]) => ({
      variant,
      files: paths!.map((path) => ({ path: path.split("/").slice(1).join("/"), content: read(`wrong/${path}`) })),
    })),
    hidden: files("hidden", hidden),
    provided: files("provided", provided),
    tests,
    generate: config.complexity ? await script<(n: number) => string>("gen.ts") : undefined,
    comparatorImpl: config.comparator.kind === "custom" ? { kind: "custom", check: await script<Checker>("checker.ts") } : (config.comparator as Comparator),
  };
};
