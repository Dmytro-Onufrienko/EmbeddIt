import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Submission } from "../submissions/submission.entity.ts";
import { TasksModule } from "../tasks/tasks.module.ts";
import { TasksService } from "../tasks/tasks.service.ts";
import { CoursesController } from "./courses.controller.ts";
import { CoursesService } from "./courses.service.ts";
import { LessonCompletion } from "./lesson-completion.entity.ts";

@Module({
  imports: [TasksModule, TypeOrmModule.forFeature([LessonCompletion, Submission])],
  controllers: [CoursesController],
  exports: [CoursesService],
  providers: [{ provide: CoursesService, useFactory: (tasks: TasksService) => new CoursesService(tasks), inject: [TasksService] }],
})
export class CoursesModule {}
