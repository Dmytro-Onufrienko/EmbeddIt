import { Inject, Module, type OnApplicationShutdown } from "@nestjs/common";
import { createNodeWasmRuntime } from "@embeddit/runtime/node";
import { availableParallelism } from "node:os";
import { RuntimePool } from "./runtime-pool.js";
import { SubmissionsController } from "./submissions.controller.js";
import { SubmissionsService } from "./submissions.service.js";

/** Judges at once: JUDGE_WORKERS, or one per CPU. Each has its own compiler and runner worker threads. */
function createService(): SubmissionsService {
  const size = Number(process.env.JUDGE_WORKERS) || availableParallelism();
  return new SubmissionsService(new RuntimePool(Array.from({ length: size }, () => createNodeWasmRuntime())));
}

@Module({
  controllers: [SubmissionsController],
  providers: [{ provide: SubmissionsService, useFactory: createService }],
})
export class SubmissionsModule implements OnApplicationShutdown {
  constructor(@Inject(SubmissionsService) private readonly submissions: SubmissionsService) {}

  onApplicationShutdown() {
    this.submissions.pool.dispose();
  }
}
