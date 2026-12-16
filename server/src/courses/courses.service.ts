import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { join } from "node:path";
import { COURSES } from "../tasks/catalog.ts";
import { type Locale, type TaskSummary, TasksService } from "../tasks/tasks.service.ts";
import { ContentNotFound, type Lesson, loadLesson, moduleDir, modules, text, titleOf } from "./course.ts";

export type ModuleOutline = { slug: string; title: string; lesson: { title: string; summary: string } | null; tasks: TaskSummary[] };
type Titled = { slug: string; title: string };
export type CourseOutline = Titled & { summary: string; levels: (Titled & { sections: (Titled & { modules: ModuleOutline[] })[] })[] };

export type QuizQuestion = { kind: "single" | "multiple"; question: string; code?: string; options: string[] };
export type LessonPage = { slug: string; title: string; summary: string; module: string; content: string; quiz: QuizQuestion[]; tasks: TaskSummary[] };
export type QuizResult = { results: { correct: boolean; explain: string }[]; passed: boolean };

/** Courses, levels, sections, modules and lessons. Content ships with the server, so a loaded lesson is kept. */
@Injectable()
export class CoursesService {
  private readonly lessons = new Map<string, Lesson | null>();

  constructor(private readonly tasks: TasksService) {}

  async outlines(lang: Locale): Promise<CourseOutline[]> {
    const tasks = await this.tasks.summaries(lang);
    const courses: CourseOutline[] = [];
    const meta = (slug: string, file: string) => titleOf(join(COURSES, slug), file);
    for (const { path, slug, dir } of modules()) {
      const [c, l, s] = [1, 2, 3].map((n) => path.slice(0, n).join("/")) as [string, string, string];
      let course = courses.find((x) => x.slug === c);
      if (!course) {
        const { title, summary } = meta(c, "course.yaml");
        courses.push((course = { slug: c, title: title[lang], summary: summary?.[lang] ?? "", levels: [] }));
      }
      let level = course.levels.find((x) => x.slug === l);
      if (!level) course.levels.push((level = { slug: l, title: meta(l, "level.yaml").title[lang], sections: [] }));
      let section = level.sections.find((x) => x.slug === s);
      if (!section) level.sections.push((section = { slug: s, title: meta(s, "section.yaml").title[lang], modules: [] }));
      const lesson = this.lesson(slug);
      section.modules.push({
        slug,
        title: titleOf(dir, "module.yaml").title[lang],
        lesson: lesson && { title: lesson.title[lang], summary: lesson.summary[lang] },
        tasks: tasks.filter((t) => t.slug.startsWith(`${slug}/`)),
      });
    }
    return courses;
  }

  async page(slug: string, lang: Locale): Promise<LessonPage> {
    const lesson = this.lesson(slug);
    if (!lesson) throw new NotFoundException(`no lesson: ${slug}`);
    return {
      slug,
      title: lesson.title[lang],
      summary: lesson.summary[lang],
      module: titleOf(moduleDir(slug.split("/")), "module.yaml").title[lang],
      content: lesson.content[lang],
      // The answers stay here: the client sends its choices to check().
      quiz: (lesson.quiz?.questions ?? []).map((q) => ({ kind: q.kind, question: q.question[lang], code: q.code, options: q.options.map((o) => text(o.text, lang)) })),
      tasks: (await this.tasks.summaries(lang)).filter((t) => t.slug.startsWith(`${slug}/`)),
    };
  }

  /** `answers[i]` holds the indices of the options chosen for question i. */
  check(slug: string, answers: number[][], lang: Locale): QuizResult {
    const questions = this.lesson(slug)?.quiz?.questions;
    if (!questions) throw new NotFoundException(`no quiz: ${slug}`);
    if (answers.length !== questions.length) throw new BadRequestException(`expected answers to ${questions.length} questions`);
    const results = questions.map((q, i) => {
      const chosen = [...new Set(answers[i])].sort().join();
      const right = q.options.flatMap((o, j) => (o.correct ? [j] : [])).join();
      return { correct: chosen === right, explain: q.explain[lang] };
    });
    return { results, passed: results.every((r) => r.correct) };
  }

  /** The lesson of a module, or null when it has none. */
  lesson(slug: string): Lesson | null {
    if (!this.lessons.has(slug)) {
      let dir: string;
      try {
        dir = moduleDir(slug.split("/"));
      } catch (error) {
        if (error instanceof ContentNotFound) throw new NotFoundException(error.message);
        throw error;
      }
      this.lessons.set(slug, loadLesson(dir));
    }
    return this.lessons.get(slug)!;
  }
}
