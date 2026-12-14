import { Module } from "@nestjs/common";
import { DbModule } from "./db.js";
import { HealthController } from "./health.controller.js";
import { SubmissionsModule } from "./submissions/submissions.module.js";

@Module({ imports: [DbModule, SubmissionsModule], controllers: [HealthController] })
export class AppModule {}
