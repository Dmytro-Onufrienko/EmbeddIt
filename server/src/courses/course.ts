/**
 * The course tree on disk (ADR-002): content/courses/<course>/<level>/<module>/, with
 *
 *   course.yaml, level.yaml, module.yaml   title (and a course summary) per locale
 *   lesson.{en,uk}.md                      a module's lesson: front matter `title:`, `summary:`, then Markdown;
 *                                          a ```c run block is an example the learner runs, ```output its output
 *   quiz.yaml                              "check yourself" questions after the lesson
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import { COURSES } from "../tasks/catalog.ts";
import { LOCALES } from "../tasks/task.ts";

type Locale = (typeof LOCALES)[number];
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

function yaml<T>(file: string, schema: z.ZodType<T>): T {
  const parsed = schema.safeParse(parse(readFileSync(file, "utf8")));
  if (!parsed.success) throw new Error(`${file}: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  return parsed.data;
}

export const titleOf = (dir: string, file: string) => yaml(join(dir, file), titled);

export type ModuleRef = { course: string; level: string; module: string };

export function modules(): (ModuleRef & { dir: string })[] {
  return folders(COURSES).flatMap((course) =>
    folders(join(COURSES, course)).flatMap((level) => folders(join(COURSES, course, level)).map((module) => ({ course, level, module, dir: join(COURSES, course, level, module) }))),
  );
}

export function moduleDir(slug: string[]): string {
  if (slug.length !== 3 || !slug.every((s) => SEGMENT.test(s))) throw new ContentNotFound(`not a lesson: ${slug.join("/")}`);
  const dir = join(COURSES, ...slug);
  if (!existsSync(join(dir, "module.yaml"))) throw new ContentNotFound(`not a lesson: ${slug.join("/")}`);
  return dir;
}

/** `---\ntitle, summary\n---` then the Markdown. Null when the module has no lesson. */
export function loadLesson(dir: string): Lesson | null {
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
}

export const text = (value: string | Record<Locale, string>, locale: Locale) => (typeof value === "string" ? value : value[locale]);

/** A lesson's ```<lang> run blocks, each with the ```output block right after it, if any. */
export function examples(markdown: string): { language: string; code: string; expected?: string }[] {
  const found = [...markdown.matchAll(/```(\w+) run\n([\s\S]*?)```\n(?:\s*```output\n([\s\S]*?)```)?/g)];
  return found.map(([, language, code, expected]) => ({ language: language!, code: code!, expected }));
}
