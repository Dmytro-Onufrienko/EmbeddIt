import { BadRequestException, Injectable, NotFoundException, NotImplementedException } from "@nestjs/common";
import type { JudgeTask } from "@embeddit/judge";
import { existsSync } from "node:fs";
import { taskDir, taskSlugs } from "./catalog.ts";
import { loadTask, LOCALES, type Task } from "./task.ts";
import { loadLesson } from "../courses/course.ts";
import { dirname } from "node:path";

export type Locale = (typeof LOCALES)[number];

export type TaskSummary = { slug: string; title: string; difficulty: number };

/** What the task page shows, and what Run needs in the browser. No hidden tests, reference or generator (ADR-007). */
export type TaskPage = TaskSummary & {
  /** Markdown. */
  statement: string;
  hints: { title: string; body: string }[];
  solutionNote: string;
  /** Editable files with their starter content, then provided files (read-only), in tab order. */
  files: { path: string; content: string; readOnly: boolean }[];
  /** The module's lesson, to go back to the theory. */
  lesson: { slug: string; title: string } | null;
  /** The judge's input for Run: visible tests, plus the files compiled with the learner's (a harness is scaffolding). */
  run: Omit<JudgeTask, "complexity">;
};

export const locale = (value: unknown): Locale => {
  if (value === undefined) return "en";
  if (typeof value === "string" && (LOCALES as readonly string[]).includes(value)) return value as Locale;
  throw new BadRequestException(`lang must be one of: ${LOCALES.join(", ")}`);
};

/** The course content on disk. It ships with the server, so a loaded task is kept for the life of the process. */
@Injectable()
export class TasksService {
  private readonly loaded = new Map<string, Promise<Task>>();

  task(slug: string): Promise<Task> {
    let dir: string;
    try {
      dir = taskDir(slug.split("/"));
    } catch {
      throw new BadRequestException(`not a task slug: ${slug}`);
    }
    if (!existsSync(dir)) throw new NotFoundException(`no such task: ${slug}`);
    if (!this.loaded.has(slug)) {
      const loading = loadTask(dir);
      loading.catch(() => this.loaded.delete(slug));
      this.loaded.set(slug, loading);
    }
    return this.loaded.get(slug)!;
  }

  summaries(lang: Locale): Promise<TaskSummary[]> {
    return Promise.all(
      taskSlugs().map(async (parts) => {
        const slug = parts.join("/");
        const task = await this.task(slug);
        return { slug, title: task.statement[lang].title!, difficulty: task.difficulty };
      }),
    );
  }

  async page(slug: string, lang: Locale): Promise<TaskPage> {
    const task = await this.task(slug);
    // ponytail: Run with a custom checker needs the checker in the browser; run it on the server when a task has one.
    if (task.comparatorImpl.kind === "custom") throw new NotImplementedException(`${slug}: Run does not support custom checkers yet`);
    const statement = task.statement[lang];
    const lesson = loadLesson(dirname(dirname(taskDir(slug.split("/")))));
    return {
      slug,
      lesson: lesson && { slug: slug.split("/").slice(0, 4).join("/"), title: lesson.title[lang] },
      title: statement.title!,
      difficulty: task.difficulty,
      statement: statement.content,
      hints: task.hints[lang],
      solutionNote: task.solutionNote[lang],
      files: [...task.starter.map((f) => ({ ...f, readOnly: false })), ...task.provided.map((f) => ({ ...f, readOnly: true }))],
      run: {
        kind: task.kind,
        files: [...task.hidden, ...task.provided],
        language: task.language,
        std: task.std.default,
        optimization: task.optimization,
        limits: task.limits,
        comparator: task.comparatorImpl,
        tests: task.tests.filter((t) => !t.hidden),
      },
    };
  }
}
