/**
 * What the task page needs, as plain data: built on the server, so the reference solution, the generator and the
 * wrong solutions never reach the browser.
 */
import { marked } from "marked";
import type { JudgeTask } from "../judge/judge";
import { taskDir } from "./catalog";
import { nodeRuntime } from "./node-runtime";
import { loadTask } from "./task";
import { judgeTask } from "./verify";

type Complexity = NonNullable<JudgeTask["complexity"]>;
export type GeneratedCase = { n: number; input: string; expected: string };

export type PageTask = {
  slug: string;
  title: string;
  /** HTML from the task's own Markdown (repo content, trusted). */
  statementHtml: string;
  hints: { title: string; html: string }[];
  solutionNoteHtml: string;
  file: string;
  starter: string;
  /**
   * The judge runs in the browser, so hidden tests are sent to it.
   * ponytail: hidden tests are readable in the page data; judge on the server (#9) to keep them secret.
   */
  judge: Omit<JudgeTask, "complexity"> & { complexity?: Omit<Complexity, "generate"> & { cases: GeneratedCase[] } };
};

const html = (markdown: string) => marked.parse(markdown, { async: false });

export async function pageTask(slug: string[]): Promise<PageTask> {
  const task = await loadTask(taskDir(slug));
  // ponytail: one editor; tabs when a task has several editable files. A custom checker is code, not data: needs #9.
  if (task.starter.length !== 1) throw new Error(`${slug.join("/")}: the task page supports one editable file`);
  if (task.comparatorImpl.kind === "custom") throw new Error(`${slug.join("/")}: the task page does not support custom checkers yet`);
  const { complexity, ...judge } = judgeTask(task, nodeRuntime);
  const cases: GeneratedCase[] = [];
  for (const n of complexity?.sizes ?? []) cases.push({ n, ...(await complexity!.generate(n)) });
  const statement = task.statement.en; // ponytail: English until the UI gets locales
  return {
    slug: slug.join("/"),
    title: statement.title!,
    statementHtml: html(statement.content),
    hints: task.hints.en.map((h) => ({ title: h.title, html: html(h.body) })),
    solutionNoteHtml: html(task.solutionNote.en),
    file: task.starter[0]!.path,
    starter: task.starter[0]!.content,
    judge: { ...judge, complexity: complexity && { sizes: complexity.sizes, time: complexity.time, memory: complexity.memory, cases } },
  };
}

