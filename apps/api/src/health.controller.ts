import { Controller, Get, HttpException, HttpStatus, Inject } from "@nestjs/common";
import type pg from "pg";
import { PG_POOL } from "./db.js";

@Controller("health")
export class HealthController {
  constructor(@Inject(PG_POOL) private readonly pool: Pick<pg.Pool, "query">) {}

  @Get()
  async check() {
    try {
      await this.pool.query("select 1");
      return { status: "ok", db: "up" };
    } catch {
      throw new HttpException({ status: "error", db: "down" }, HttpStatus.SERVICE_UNAVAILABLE);
    }
  }
}
