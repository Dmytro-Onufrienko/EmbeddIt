import type { PublicJudgeResult } from "@embeddit/judge";

/** Inlined at build time; the API's own default port in development. */
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** POST /submissions (ADR-007): judged on every test, hidden ones included. */
export async function submit(task: string, files: Record<string, string>): Promise<PublicJudgeResult> {
  const response = await fetch(`${API_URL}/submissions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ task, files }) });
  const body = (await response.json().catch(() => null)) as (PublicJudgeResult & { message?: unknown }) | null;
  if (!response.ok || !body) throw new ApiError(response.status, typeof body?.message === "string" ? body.message : `HTTP ${response.status}`);
  return body;
}
