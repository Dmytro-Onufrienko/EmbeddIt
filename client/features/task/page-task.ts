/** The task page's data: the server's task, with its Markdown rendered to HTML on the way. */
import { marked } from "marked";
import { serverGet } from "../../lib/api/server";
import type { TaskPage } from "../../lib/api/types";
import type { Locale } from "../../lib/i18n/locales";

export type PageTask = Omit<TaskPage, "statement" | "hints" | "solutionNote"> & {
  statementHtml: string;
  hints: { title: string; html: string }[];
  solutionNoteHtml: string;
};

const html = (markdown: string) => marked.parse(markdown, { async: false });

export const pageTask = async (slug: string[], locale: Locale): Promise<PageTask> => {
  const { statement, hints, solutionNote, ...task } = await serverGet<TaskPage>(`/tasks/${slug.map(encodeURIComponent).join("/")}?lang=${locale}`);
  return { ...task, statementHtml: html(statement), hints: hints.map((h) => ({ title: h.title, html: html(h.body) })), solutionNoteHtml: html(solutionNote) };
};
