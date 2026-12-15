import { Controller, Get, HttpException, HttpStatus, Inject } from "@nestjs/common";
import { DataSource } from "typeorm";

@Controller("health")
export class HealthController {
  constructor(@Inject(DataSource) private readonly db: Pick<DataSource, "query">) {}

  @Get()
  async check() {
    try {
      await this.db.query("select 1");
      return { status: "ok", db: "up" };
    } catch {
      throw new HttpException({ status: "error", db: "down" }, HttpStatus.SERVICE_UNAVAILABLE);
    }
  }
}
