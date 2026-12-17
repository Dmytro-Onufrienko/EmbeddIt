/**
 * What the chat sends along with a question: the task page publishes the learner's code and the last result here, so
 * the drawer does not need to live inside the editor.
 */
import type { PublicJudgeResult } from "@embeddit/judge";

export type ChatContext = { code?: string; verdict?: string };

let current: ChatContext = {};

export const setChatContext = (update: ChatContext) => void (current = { ...current, ...update });
export const chatContext = () => current;
export const clearChatContext = () => void (current = {});

/** The editable files as one text, each under its name when there are several. */
export const codeOf = (files: Record<string, string>) => {
  const entries = Object.entries(files);
  return entries.length === 1 ? entries[0]![1] : entries.map(([path, content]) => `// ${path}\n${content}`).join("\n\n");
};

/** A short account of a result for the model: the verdict, the compiler errors or the first failed test. */
export const verdictOf = (result: PublicJudgeResult): string => {
  if (result.verdict === "CE") return ["CE", ...result.compile.diagnostics.slice(0, 5).map((d) => `${d.line ?? "?"}:${d.column ?? "?"} ${d.message}`)].join("\n");
  const failed = result.tests.find((t) => t.verdict !== "AC");
  if (!failed) return result.verdict;
  if (failed.hidden) return `${result.verdict} on hidden test ${failed.index + 1}`;
  const cut = (s: string) => (s.length > 600 ? `${s.slice(0, 600)}…` : s);
  return `${result.verdict} on test ${failed.index + 1}\ninput:\n${cut(failed.input)}\nexpected:\n${cut(failed.expected)}\nactual:\n${cut(failed.run.stdout)}`;
};
