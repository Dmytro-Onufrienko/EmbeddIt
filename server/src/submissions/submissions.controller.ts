import { BadRequestException, Body, Controller, Get, HttpCode, HttpException, HttpStatus, Inject, Post, Query, Req, UseGuards } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import type { PublicJudgeResult } from "@embeddit/judge";
import type { Repository } from "typeorm";
import { z } from "zod";
import { SessionGuard, type SignedInRequest } from "../auth/session.guard.ts";
import { Submission } from "./submission.entity.ts";
import { SubmissionsService } from "./submissions.service.ts";

const submission = z
  .object({
    task: z.string().max(200),
    files: z.record(z.string().max(128), z.string().max(64 * 1024)).refine((files) => Object.keys(files).length > 0, "at least one file"),
    std: z.string().max(20).optional(),
  })
  .strict();

export type Attempt = Pick<Submission, "id" | "verdict" | "createdAt">;

/**
 * A signed-in learner's submissions. POST judges code on all of a task's tests and stores the result; the answer
 * never contains hidden test data or the compiled program.
 */
@Controller("submissions")
@UseGuards(SessionGuard)
export class SubmissionsController {
  /** ponytail: one judging per user at a time, per process; a shared store (Redis) when there is more than one server. */
  private readonly judging = new Set<string>();

  constructor(
    @Inject(SubmissionsService) private readonly submissions: SubmissionsService,
    @InjectRepository(Submission) private readonly records: Pick<Repository<Submission>, "save" | "find" | "createQueryBuilder">,
  ) {}

  @Post()
  @HttpCode(200)
  async create(@Body() body: unknown, @Req() request: SignedInRequest): Promise<PublicJudgeResult> {
    const parsed = submission.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`));
    const { userId } = request;
    if (this.judging.has(userId)) throw new HttpException("your previous submission is still being judged", HttpStatus.TOO_MANY_REQUESTS);
    this.judging.add(userId);
    try {
      const result = await this.submissions.judge(parsed.data);
      await this.records.save({ userId, task: parsed.data.task, files: parsed.data.files, verdict: result.verdict, result });
      return result;
    } finally {
      this.judging.delete(userId);
    }
  }

  /** GET /submissions?task=<slug>: the learner's last attempts at a task, newest first. */
  @Get()
  history(@Query("task") task: unknown, @Req() request: SignedInRequest): Promise<Attempt[]> {
    if (typeof task !== "string") throw new BadRequestException("task is required");
    return this.records.find({ where: { userId: request.userId, task }, order: { createdAt: "DESC" }, take: 20, select: { id: true, verdict: true, createdAt: true } });
  }

  /** GET /submissions/solved: the slugs of the tasks the learner has an accepted submission for. */
  @Get("solved")
  async solved(@Req() request: SignedInRequest): Promise<string[]> {
    const rows = await this.records
      .createQueryBuilder("s")
      .select("distinct s.task", "task")
      .where("s.user_id = :userId and s.verdict = 'AC'", { userId: request.userId })
      .getRawMany<{ task: string }>();
    return rows.map((r) => r.task);
  }
}
