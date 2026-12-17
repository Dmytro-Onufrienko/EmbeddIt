import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import type { DataSource } from "typeorm";
import { CoursesService } from "../courses/courses.service.ts";
import { TasksService, type Locale } from "../tasks/tasks.service.ts";
import { lessonText, type PageText, taskText } from "./context.ts";
import { chainOf, type ChatMessage, startChat } from "./providers.ts";

/** Questions a learner can ask a day: AI_DAILY_LIMIT, 50 by default. */
export const dailyLimit = () => Number(process.env.AI_DAILY_LIMIT) || 50;

@Injectable()
export class ChatService {
  constructor(
    @Inject(TasksService) private readonly tasks: TasksService,
    @Inject(CoursesService) private readonly courses: CoursesService,
    @InjectDataSource() private readonly db: Pick<DataSource, "query">,
  ) {}

  /** The page the learner is on, from the content on disk: a task's statement and the files it shows, or a lesson. */
  async page(kind: "lesson" | "task", slug: string, lang: Locale): Promise<PageText> {
    if (kind === "lesson") {
      const lesson = this.courses.lesson(slug);
      if (!lesson) throw new NotFoundException(`no lesson: ${slug}`);
      return lessonText(lesson, lang);
    }
    return taskText(await this.tasks.task(slug), lang);
  }

  /** Counts a question against today's limit; false when the limit is reached (nothing is counted then). */
  async take(userId: string, limit = dailyLimit()): Promise<boolean> {
    if (limit < 1) return false;
    const rows: unknown[] = await this.db.query(
      `insert into chat_usage (user_id, day, count) values ($1, current_date, 1)
       on conflict (user_id, day) do update set count = chat_usage.count + 1 where chat_usage.count < $2
       returning count`,
      [userId, limit],
    );
    return rows.length > 0;
  }

  /** Gives back a question that got no answer. */
  async refund(userId: string): Promise<void> {
    await this.db.query(`update chat_usage set count = count - 1 where user_id = $1 and day = current_date and count > 0`, [userId]);
  }

  start(messages: ChatMessage[]) {
    return startChat(chainOf(process.env), messages);
  }
}
