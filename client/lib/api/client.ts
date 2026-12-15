import type { PublicJudgeResult } from "@embeddit/judge";
import type { Attempt, QuizResult } from "./types";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** A call from the browser to the server, through the same-origin /api rewrite (the session cookie goes along). */
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init);
  const body = (await response.json().catch(() => null)) as (T & { message?: unknown }) | null;
  if (!response.ok) throw new ApiError(response.status, typeof body?.message === "string" ? body.message : `HTTP ${response.status}`);
  return body as T;
}

const post = (body?: unknown): RequestInit => ({ method: "POST", headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });

/** Judged on every test, hidden ones included (ADR-007), and stored for the signed-in learner. */
export const submit = (task: string, files: Record<string, string>) => api<PublicJudgeResult>("/submissions", post({ task, files }));
export const attempts = (task: string) => api<Attempt[]>(`/submissions?task=${encodeURIComponent(task)}`);
export const checkQuiz = (lesson: string, answers: number[][], lang: string) => api<QuizResult>(`/quizzes?lang=${lang}`, post({ lesson, answers }));
export const signInAsGuest = () => api<null>("/auth/guest", post());
export const signOut = () => api<null>("/auth/logout", post());
