import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module.ts";
import { ChatModule } from "./chat/chat.module.ts";
import { CoursesModule } from "./courses/courses.module.ts";
import { DbModule } from "./db/db.module.ts";
import { HealthController } from "./health.controller.ts";
import { SubmissionsModule } from "./submissions/submissions.module.ts";
import { TasksModule } from "./tasks/tasks.module.ts";

@Module({ imports: [DbModule, AuthModule, TasksModule, SubmissionsModule, CoursesModule, ChatModule], controllers: [HealthController] })
export class AppModule {}
