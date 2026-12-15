import { BadRequestException, ServiceUnavailableException } from "@nestjs/common";
import { judge, publicResult, type JudgeTask, type PublicJudgeResult } from "@embeddit/judge";
import type { Runtime } from "@embeddit/runtime";
import type { Task } from "../tasks/task.ts";
import type { TasksService } from "../tasks/tasks.service.ts";
import { judgeTask } from "../tasks/verify.ts";
import type { RuntimePool } from "./runtime-pool.ts";

export type SubmissionInput = { task: string; files: Record<string, string>; std?: string };

/**
 * Judges a submission on every test of the task, hidden ones included, then on the generator sizes (ADR-007).
 * The reference output for a generated input is computed once per task, std and size.
 */
export class SubmissionsService {
  readonly pool: RuntimePool;
  private readonly tasks: TasksService;
  private readonly generated = new Map<string, Promise<{ input: string; expected: string }>>();

  constructor(pool: RuntimePool, tasks: TasksService) {
    this.pool = pool;
    this.tasks = tasks;
  }

  async judge(submission: SubmissionInput): Promise<PublicJudgeResult> {
    const task = await this.tasks.task(submission.task);
    const std = submission.std ?? task.std.default;
    if (!task.std.allowed.includes(std)) throw new BadRequestException(`std must be one of: ${task.std.allowed.join(", ")}`);
    const unknown = Object.keys(submission.files).filter((path) => !task.files.includes(path));
    if (unknown.length > 0) throw new BadRequestException(`not editable in this task: ${unknown.join(", ")}`);
    const files = Object.entries(submission.files).map(([path, content]) => ({ path, content }));

    const result = await this.pool.use((runtime) => judge(runtime, this.judgeTask(submission.task, task, runtime, std), files, "submit"));
    if (!result) throw new ServiceUnavailableException("every judge is busy, try again in a moment");
    return publicResult(result);
  }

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
