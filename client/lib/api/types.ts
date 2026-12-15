/** The server's answers (server/src): what the client reads from it. */
import type { JudgeTask } from "@embeddit/judge";

export type TaskSummary = { slug: string; title: string; difficulty: number };

export type TaskPage = TaskSummary & {
  /** Markdown, like `hints[].body` and `solutionNote`. */
  statement: string;
  hints: { title: string; body: string }[];
  solutionNote: string;
  /** Editable files with their starter content, then provided files (read-only), in tab order. */
  files: { path: string; content: string; readOnly: boolean }[];
  /** The judge's input for Run, in the browser: visible tests only. */
  run: Omit<JudgeTask, "complexity">;
};

export type User = { id: string; name: string; avatarUrl: string | null; provider: "github" | "guest" };

export type Me = { user: User | null; providers: { github: boolean; guest: boolean } };

export type Attempt = { id: string; verdict: string; createdAt: string };
