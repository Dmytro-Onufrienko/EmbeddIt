import { BadRequestException, Body, Controller, HttpCode, HttpException, Inject, Post } from "@nestjs/common";
import type { PublicJudgeResult } from "@embeddit/judge";
import { z } from "zod";
import { SubmissionError, SubmissionsService } from "./submissions.service.js";

const submission = z
  .object({
    task: z.string().max(200),
    files: z.record(z.string().max(128), z.string().max(64 * 1024)).refine((files) => Object.keys(files).length > 0, "at least one file"),
    std: z.string().max(20).optional(),
  })
  .strict();

/**
 * POST /submissions judges code on all of a task's tests, hidden ones included. The answer never contains hidden
 * test data or the compiled program. ponytail: no auth or rate limit yet; both come with accounts (ADR-003).
 */
@Controller("submissions")
export class SubmissionsController {
  constructor(@Inject(SubmissionsService) private readonly submissions: SubmissionsService) {}

  @Post()
  @HttpCode(200)
  async create(@Body() body: unknown): Promise<PublicJudgeResult> {
    const parsed = submission.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`));
    try {
      return await this.submissions.judge(parsed.data);
    } catch (error) {
      if (error instanceof SubmissionError) throw new HttpException(error.message, error.status);
      throw error;
    }
  }
}
