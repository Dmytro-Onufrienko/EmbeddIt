import { Module } from "@nestjs/common";
import { CoursesModule } from "../courses/courses.module.ts";
import { TasksModule } from "../tasks/tasks.module.ts";
import { ChatController } from "./chat.controller.ts";
import { ChatService } from "./chat.service.ts";

@Module({ imports: [TasksModule, CoursesModule], controllers: [ChatController], providers: [ChatService] })
export class ChatModule {}
