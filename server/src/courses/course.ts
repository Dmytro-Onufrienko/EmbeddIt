/** The course tree on disk (ADR-002): courses, levels, sections, modules and their lessons. See LESSON_FORMAT. */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_LIMITS, LANGUAGES, type Runtime } from "@embeddit/runtime";
import { parse } from "yaml";
import { z } from "zod";
import { COURSES } from "../tasks/catalog.ts";
import { LOCALES } from "../tasks/task.ts";

type Locale = (typeof LOCALES)[number];

/** The lesson layout, for people and for agents (the MCP server serves it as a resource). */
export const LESSON_FORMAT = `Courses, levels, sections and modules are folders: content/courses/<course>/<level>/<section>/<module>/

  course.yaml                    title { en, uk }, summary { en, uk }
  <level>/level.yaml             title { en, uk }
  <section>/section.yaml         title { en, uk }
  <module>/module.yaml           title { en, uk }
  <module>/lesson.{en,uk}.md     the module's lesson (optional): front matter \`title:\` and \`summary:\`, then Markdown
  <module>/quiz.yaml             "check yourself" after the lesson
  <module>/tasks/<task>/         the module's tasks (see the task format)

Lesson Markdown:
  \`\`\`c run                       an example the learner edits and runs in the browser; a whole program with main()
  \`\`\`output                      right after a run block: exactly what it prints (checked by verify_lesson)
  \`\`\`c fragment                  code shown, not run (it does not compile on its own)
  Sections used so far: The problem, Minimal example, How it works, What breaks and why, Common mistakes, Summary.
  Both locales have the same examples in the same order; only the prose is translated.

quiz.yaml:
  questions:
    - kind: single | multiple
      question: { en, uk }
      code: |                    optional, shown under the question
        ...
      options:
        - text: "plain" | { en, uk }
          correct: true          exactly one for single, at least one for multiple
      explain: { en, uk }        shown after the answer is checked
`;
const localized = z.object({ en: z.string().min(1), uk: z.string().min(1) }).strict();
const titled = z.object({ title: localized, summary: localized.optional() }).strict();

const quizSchema = z
  .object({
    questions: z
      .array(
        z
          .object({
            kind: z.enum(["single", "multiple"]),
            question: localized,
            /** Shown under the question. */
            code: z.string().optional(),
            run: z.boolean().optional(),
            options: z.array(z.object({ text: z.union([z.string(), localized]), correct: z.literal(true).optional() }).strict()).min(2),
            explain: localized,
          })
          .strict()
          .refine((q) => (q.kind === "single" ? q.options.filter((o) => o.correct).length === 1 : q.options.some((o) => o.correct)), {
            message: "a single-answer question has exactly one correct option, a multiple-answer one at least one",
          }),
      )
      .min(1),
  })
  .strict();

const lessonFront = z.object({ title: z.string().min(1), summary: z.string().min(1) });

export type Quiz = z.infer<typeof quizSchema>;
export type Lesson = { title: Record<Locale, string>; summary: Record<Locale, string>; content: Record<Locale, string>; quiz: Quiz | null };

/** Folder names only, as in task slugs: nothing from outside climbs out with "..". */
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

export class ContentNotFound extends Error {}

const folders = (dir: string) =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true })
        .filter((e) => e.isDirectory() && e.name !== "tasks")
        .map((e) => e.name)
        .sort()
    : [];

const yaml = <T>(file: string, schema: z.ZodType<T>): T => {
  const parsed = schema.safeParse(parse(readFileSync(file, "utf8")));
  if (!parsed.success) throw new Error(`${file}: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  return parsed.data;
};

export const titleOf = (dir: string, file: string) => yaml(join(dir, file), titled);

/** A module: `path` is [course, level, section, module], `slug` the same joined with "/". */
export type ModuleRef = { path: string[]; slug: string; dir: string };

export const modules = (): ModuleRef[] => {
  const below = (path: string[]): string[][] => folders(join(COURSES, ...path)).map((name) => [...path, name]);
  return below([])
    .flatMap(below)
    .flatMap(below)
    .flatMap(below)
    .map((path) => ({ path, slug: path.join("/"), dir: join(COURSES, ...path) }));
};

export const moduleDir = (slug: string[]): string => {
  if (slug.length !== 4 || !slug.every((s) => SEGMENT.test(s))) throw new ContentNotFound(`not a lesson: ${slug.join("/")}`);
  const dir = join(COURSES, ...slug);
  if (!existsSync(join(dir, "module.yaml"))) throw new ContentNotFound(`not a lesson: ${slug.join("/")}`);
  return dir;
};

/** `---\ntitle, summary\n---` then the Markdown. Null when the module has no lesson. */
export const loadLesson = (dir: string): Lesson | null => {
  if (!existsSync(join(dir, "lesson.en.md"))) return null;
  const lesson = { title: {}, summary: {}, content: {} } as Omit<Lesson, "quiz">;
  for (const locale of LOCALES) {
    const file = join(dir, `lesson.${locale}.md`);
    const text = readFileSync(file, "utf8");
    const match = /^---\n([\s\S]*?)\n---\n?/.exec(text);
    const front = lessonFront.safeParse(match && parse(match[1]!));
    if (!match || !front.success) throw new Error(`${file}: front matter needs title and summary`);
    lesson.title[locale] = front.data.title;
    lesson.summary[locale] = front.data.summary;
    lesson.content[locale] = text.slice(match[0].length).trim();
  }
  return { ...lesson, quiz: existsSync(join(dir, "quiz.yaml")) ? yaml(join(dir, "quiz.yaml"), quizSchema) : null };
};

export const text = (value: string | Record<Locale, string>, locale: Locale) => (typeof value === "string" ? value : value[locale]);

/** A lesson's ```<lang> run blocks, each with the ```output block right after it, if any. */
export const examples = (markdown: string): { language: string; code: string; expected?: string }[] => {
  const found = [...markdown.matchAll(/```(\w+) run\n([\s\S]*?)```\n(?:\s*```output\n([\s\S]*?)```)?/g)];
  return found.map(([, language, code, expected]) => ({ language: language!, code: code!, expected }));
};

/** Everything wrong with a module's lesson: the format, then each example compiled, run and compared with its output. */
export const verifyLesson = async (dir: string, runtime: Runtime): Promise<string[]> => {
  let lesson: Lesson | null;
  try {
    lesson = loadLesson(dir);
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  }
  if (!lesson) return ["no lesson.en.md in this module"];
  const problems: string[] = [];
  const counts = LOCALES.map((locale) => examples(lesson.content[locale]).length);
  if (new Set(counts).size > 1) problems.push(`the locales have different numbers of run examples: ${LOCALES.map((l, i) => `${l} ${counts[i]}`).join(", ")}`);
  for (const locale of LOCALES) {
    const content = lesson.content[locale];
    const found = examples(content);
    const blocks = content.match(/```\w+ run\n/g)?.length ?? 0;
    if (found.length !== blocks) problems.push(`lesson.${locale}.md: ${blocks - found.length} run block(s) not closed by a line with \`\`\``);
    for (const [i, example] of found.entries()) {
      const where = `lesson.${locale}.md, example ${i + 1}`;
      const language = LANGUAGES.find((l) => l.id === example.language);
      if (!language) {
        problems.push(`${where}: unknown language ${example.language}`);
        continue;
      }
      const compiled = await runtime.compile({ files: [{ path: `main${language.fileExtensions[0]}`, content: example.code }], language: language.id, std: language.defaultStandard, optimization: "O1" });
      if (!compiled.ok) {
        problems.push(`${where}: does not compile:\n${compiled.log}`);
        continue;
      }
      const run = await runtime.run(compiled.artifact, { stdin: "", limits: DEFAULT_LIMITS });
      if (run.fault) problems.push(`${where}: ${run.fault.type}`);
      else if (example.expected !== undefined && run.stdout !== example.expected) problems.push(`${where}: prints ${JSON.stringify(run.stdout)}, the lesson shows ${JSON.stringify(example.expected)}`);
    }
  }
  return problems;
};
