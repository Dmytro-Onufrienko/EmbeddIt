import { judgeTask, loadTask, taskDir, type Task } from "@embeddit/content";
import { judge, publicResult, type JudgeTask, type PublicJudgeResult } from "@embeddit/judge";
import type { Runtime } from "@embeddit/runtime";
import { existsSync } from "node:fs";
import { RuntimePool } from "./runtime-pool.js";

export type Submission = { task: string; files: Record<string, string>; std?: string };

/** Why a submission is not judged; the controller maps it to a status code. */
export class SubmissionError extends Error {
  readonly status: 400 | 404 | 503;

  constructor(status: 400 | 404 | 503, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Judges a submission on every test of the task, hidden ones included, then on the generator sizes (ADR-007).
 * Content is part of the build, so loaded tasks and the reference outputs for generated inputs are cached for the
 * life of the process.
 */
export class SubmissionsService {
  private readonly tasks = new Map<string, Promise<Task>>();
  private readonly generated = new Map<string, Promise<{ input: string; expected: string }>>();

  constructor(readonly pool: RuntimePool) {}

  async judge(submission: Submission): Promise<PublicJudgeResult> {
    const task = await this.task(submission.task);
    const std = submission.std ?? task.std.default;
    if (!task.std.allowed.includes(std)) throw new SubmissionError(400, `std must be one of: ${task.std.allowed.join(", ")}`);
    const unknown = Object.keys(submission.files).filter((path) => !task.files.includes(path));
    if (unknown.length > 0) throw new SubmissionError(400, `not editable in this task: ${unknown.join(", ")}`);
    const files = Object.entries(submission.files).map(([path, content]) => ({ path, content }));

    const result = await this.pool.use((runtime) => judge(runtime, this.judgeTask(submission.task, task, runtime, std), files, "submit"));
    if (!result) throw new SubmissionError(503, "every judge is busy, try again in a moment");
    return publicResult(result);
  }

  private task(slug: string): Promise<Task> {
    let dir: string;
    try {
      dir = taskDir(slug.split("/"));
    } catch {
      throw new SubmissionError(400, `not a task slug: ${slug}`);
    }
    if (!existsSync(dir)) throw new SubmissionError(404, `no such task: ${slug}`);
    if (!this.tasks.has(slug)) {
      const loading = loadTask(dir);
      loading.catch(() => this.tasks.delete(slug));
      this.tasks.set(slug, loading);
    }
    return this.tasks.get(slug)!;
  }

  /** The judge's input, with each generated case computed once per task, std and size. */
  private judgeTask(slug: string, task: Task, runtime: Runtime, std: string): JudgeTask {
    const judged = judgeTask(task, runtime, std);
    const { complexity } = judged;
    if (!complexity) return judged;
    const generate = (n: number) => {
      const key = `${slug}|${std}|${n}`;
      if (!this.generated.has(key)) {
        const running = Promise.resolve(complexity.generate(n));
        running.catch(() => this.generated.delete(key));
        this.generated.set(key, running);
      }
      return this.generated.get(key)!;
    };
    return { ...judged, complexity: { ...complexity, generate } };
  }
}
