/**
 * What the task page needs, as plain data. Built on the server at build time, so the reference solution,
 * the generator and the wrong solutions never reach the browser.
 */
import { judgeTask, loadTask, taskDir } from "@embeddit/content";
import type { JudgeTask } from "@embeddit/judge";
import { inProcessRuntime } from "@embeddit/runtime/node";
import { marked } from "marked";
import type { Locale } from "../../lib/i18n/locales";

type Complexity = NonNullable<JudgeTask["complexity"]>;
export type GeneratedCase = { n: number; input: string; expected: string };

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
   * The judge runs in the browser, so hidden tests are sent to it.
   * ponytail: hidden tests are readable in the page data; judge on the server (#9) to keep them secret.
   */
  judge: Omit<JudgeTask, "complexity"> & { complexity?: Omit<Complexity, "generate"> & { cases: GeneratedCase[] } };
};

/** Expected outputs come from running the reference: once per task, shared by every locale's page and its metadata. */
const generated = new Map<string, Promise<GeneratedCase[]>>();

async function generate(complexity: JudgeTask["complexity"]): Promise<GeneratedCase[]> {
  const cases: GeneratedCase[] = [];
  for (const n of complexity?.sizes ?? []) cases.push({ n, ...(await complexity!.generate(n)) });
  return cases;
}

const html = (markdown: string) => marked.parse(markdown, { async: false });

export async function pageTask(slug: string[], locale: Locale): Promise<PageTask> {
  const task = await loadTask(taskDir(slug));
  // ponytail: a custom checker is code, not data; it needs server-side judging (#9).
  if (task.comparatorImpl.kind === "custom") throw new Error(`${slug.join("/")}: the task page does not support custom checkers yet`);
  const { complexity, ...judge } = judgeTask(task, inProcessRuntime);
  const id = slug.join("/");
  if (!generated.has(id)) generated.set(id, generate(complexity));
  const cases = await generated.get(id)!;
  const statement = task.statement[locale];
  return {
    slug: slug.join("/"),
    title: statement.title!,
    statementHtml: html(statement.content),
    hints: task.hints[locale].map((h) => ({ title: h.title, html: html(h.body) })),
    solutionNoteHtml: html(task.solutionNote[locale]),
    files: [...task.starter.map((f) => ({ ...f, readOnly: false })), ...task.provided.map((f) => ({ ...f, readOnly: true }))],
    judge: { ...judge, complexity: complexity && { sizes: complexity.sizes, time: complexity.time, memory: complexity.memory, cases } },
  };
}

