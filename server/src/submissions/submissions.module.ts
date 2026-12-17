import { Inject, Module, type OnApplicationShutdown } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { createNodeWasmRuntime } from "@embeddit/runtime/node";
import { availableParallelism } from "node:os";
import { TasksModule } from "../tasks/tasks.module.ts";
import { TasksService } from "../tasks/tasks.service.ts";
import { RuntimePool } from "./runtime-pool.ts";
import { Submission } from "./submission.entity.ts";
import { SubmissionsController } from "./submissions.controller.ts";
import { SubmissionsService } from "./submissions.service.ts";

/** Judges at once: JUDGE_WORKERS, or one per CPU. Each has its own compiler and runner worker threads. */
const createService = (tasks: TasksService): SubmissionsService => {
  const size = Number(process.env.JUDGE_WORKERS) || availableParallelism();
  return new SubmissionsService(new RuntimePool(Array.from({ length: size }, () => createNodeWasmRuntime())), tasks);
};

@Module({
  imports: [TasksModule, TypeOrmModule.forFeature([Submission])],
  controllers: [SubmissionsController],
  providers: [{ provide: SubmissionsService, useFactory: createService, inject: [TasksService] }],
})
export class SubmissionsModule implements OnApplicationShutdown {
  constructor(@Inject(SubmissionsService) private readonly submissions: SubmissionsService) {}

  onApplicationShutdown() {
    this.submissions.pool.dispose();
  }
}
