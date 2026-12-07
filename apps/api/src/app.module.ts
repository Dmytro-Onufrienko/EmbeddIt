import { Module } from "@nestjs/common";
import { DbModule } from "./db.js";
import { HealthController } from "./health.controller.js";

@Module({ imports: [DbModule], controllers: [HealthController] })
export class AppModule {}
