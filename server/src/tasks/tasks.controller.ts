import { Controller, Get, Inject, Param, Query } from "@nestjs/common";
import { locale, type TaskPage, type TaskSummary, TasksService } from "./tasks.service.ts";

@Controller("tasks")
export class TasksController {
  constructor(@Inject(TasksService) private readonly tasks: TasksService) {}

  /** GET /tasks?lang=uk */
  @Get()
  list(@Query("lang") lang: unknown): Promise<TaskSummary[]> {
    return this.tasks.summaries(locale(lang));
  }

  /** GET /tasks/c/01-basics/03-data/01-arrays/01-array-sum?lang=uk */
  @Get("*slug")
  page(@Param("slug") slug: string[] | string, @Query("lang") lang: unknown): Promise<TaskPage> {
    return this.tasks.page(Array.isArray(slug) ? slug.join("/") : slug, locale(lang));
  }
}
