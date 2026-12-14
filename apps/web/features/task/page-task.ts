/**
 * What the task page needs, as plain data. Only what Run needs in the browser: the visible tests and the files
 * compiled with the learner's. Hidden tests, the generator, the reference and the wrong solutions stay on the
 * server, which judges Submit (ADR-007).
 */
import { loadTask, taskDir } from "@embeddit/content";
import type { JudgeTask } from "@embeddit/judge";
import { marked } from "marked";
import type { Locale } from "../../lib/i18n/locales";

export type PageTask = {
  slug: string;
  title: string;
  /** HTML from the task's own Markdown. */
  statementHtml: string;
  hints: { title: string; html: string }[];
  solutionNoteHtml: string;
  /** Editable files with their starter content, then provided files (read-only), in tab order. */
  files: { path: string; content: string; readOnly: boolean }[];
  /**
   * The judge's input for Run: visible tests only. `files` holds the provided files and the hidden harness of a
   * function task, which Run compiles too (scaffolding, not test data; ADR-007).
   */
  run: Omit<JudgeTask, "complexity">;
};

const html = (markdown: string) => marked.parse(markdown, { async: false });

export async function pageTask(slug: string[], locale: Locale): Promise<PageTask> {
  const task = await loadTask(taskDir(slug));
  // ponytail: Run with a custom checker needs the checker in the browser; run it on the server when a task has one.
  if (task.comparatorImpl.kind === "custom") throw new Error(`${slug.join("/")}: Run does not support custom checkers yet`);
  const statement = task.statement[locale];
  return {
    slug: slug.join("/"),
    title: statement.title!,
    statementHtml: html(statement.content),
    hints: task.hints[locale].map((h) => ({ title: h.title, html: html(h.body) })),
    solutionNoteHtml: html(task.solutionNote[locale]),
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
