import { BadRequestException, Body, Controller, Get, HttpCode, Inject, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import type { Request } from "express";
import type { Repository } from "typeorm";
import { z } from "zod";
import { SessionGuard, type SignedInRequest } from "../auth/session.guard.ts";
import { readCookie, SESSION_COOKIE, Sessions } from "../auth/session.ts";
import { Submission } from "../submissions/submission.entity.ts";
import { locale } from "../tasks/tasks.service.ts";
import { User } from "../users/user.entity.ts";
import { type CourseOutline, CoursesService, type LessonPage, type QuizResult } from "./courses.service.ts";
import { LessonCompletion } from "./lesson-completion.entity.ts";

const quizAnswers = z.object({ lesson: z.string().max(200), answers: z.array(z.array(z.number().int().min(0).max(20)).max(20)).max(50) }).strict();

@Controller()
export class CoursesController {
  constructor(
    @Inject(CoursesService) private readonly courses: CoursesService,
    @Inject(Sessions) private readonly sessions: Sessions,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(LessonCompletion) private readonly completions: Repository<LessonCompletion>,
    @InjectRepository(Submission) private readonly submissions: Repository<Submission>,
  ) {}

  /** GET /courses?lang=uk: every course with its levels, modules, lessons and tasks. */
  @Get("courses")
  outlines(@Query("lang") lang: unknown): Promise<CourseOutline[]> {
    return this.courses.outlines(locale(lang));
  }

  /** GET /lessons/c/01-basics/03-data/01-arrays?lang=uk */
  @Get("lessons/*slug")
  lesson(@Param("slug") slug: string[] | string, @Query("lang") lang: unknown): Promise<LessonPage> {
    return this.courses.page(Array.isArray(slug) ? slug.join("/") : slug, locale(lang));
  }

  /** POST /quizzes: checks the answers; a passed quiz completes the lesson for a signed-in learner. */
  @Post("quizzes")
  @HttpCode(200)
  async check(@Body() body: unknown, @Query("lang") lang: unknown, @Req() request: Request): Promise<QuizResult & { saved: boolean }> {
    const parsed = quizAnswers.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`));
    const result = this.courses.check(parsed.data.lesson, parsed.data.answers, locale(lang));
    const userId = await this.sessions.verify(readCookie(request.headers.cookie, SESSION_COOKIE));
    const saved = result.passed && userId !== null && (await this.users.existsBy({ id: userId }));
    if (saved) await this.completions.upsert({ userId: userId!, lesson: parsed.data.lesson }, ["userId", "lesson"]);
    return { ...result, saved };
  }

  /** GET /progress: the learner's finished lessons and solved tasks. */
  @Get("progress")
  @UseGuards(SessionGuard)
  async progress(@Req() request: SignedInRequest): Promise<{ lessons: string[]; tasks: string[] }> {
    const [lessons, solved] = await Promise.all([
      this.completions.find({ where: { userId: request.userId }, select: { lesson: true } }),
      this.submissions
        .createQueryBuilder("s")
        .select("distinct s.task", "task")
        .where("s.user_id = :userId and s.verdict = 'AC'", { userId: request.userId })
        .getRawMany<{ task: string }>(),
    ]);
    return { lessons: lessons.map((l) => l.lesson), tasks: solved.map((s) => s.task) };
  }
}
