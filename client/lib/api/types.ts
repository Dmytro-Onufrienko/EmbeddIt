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
  /** The module's lesson. */
  lesson: { slug: string; title: string } | null;
  /** The judge's input for Run, in the browser: visible tests only. */
  run: Omit<JudgeTask, "complexity">;
};

export type ModuleOutline = { slug: string; title: string; lesson: { title: string; summary: string } | null; tasks: TaskSummary[] };
type Titled = { slug: string; title: string };
export type CourseOutline = Titled & { summary: string; levels: (Titled & { sections: (Titled & { modules: ModuleOutline[] })[] })[] };

export type QuizQuestion = { kind: "single" | "multiple"; question: string; code?: string; options: string[] };
export type LessonPage = { slug: string; title: string; summary: string; module: string; content: string; quiz: QuizQuestion[]; tasks: TaskSummary[] };
export type QuizResult = { results: { correct: boolean; explain: string }[]; passed: boolean; saved: boolean };
export type Progress = { lessons: string[]; tasks: string[] };

export type User = { id: string; name: string; avatarUrl: string | null; provider: "github" | "guest" };

export type Me = { user: User | null; providers: { github: boolean; guest: boolean } };

export type Attempt = { id: string; verdict: string; createdAt: string };
