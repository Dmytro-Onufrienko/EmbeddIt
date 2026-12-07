import { Global, Inject, Logger, Module, type OnApplicationShutdown } from "@nestjs/common";
import pg from "pg";

export const PG_POOL = Symbol("PG_POOL");

function createPool(): pg.Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set (see .env.example)");
  const pool = new pg.Pool({ connectionString });
  // Without a listener, an idle client losing its connection (DB restart) crashes the process.
  pool.on("error", (error) => new Logger("Database").error(error.message));
  return pool;
}

@Global()
@Module({ providers: [{ provide: PG_POOL, useFactory: createPool }], exports: [PG_POOL] })
export class DbModule implements OnApplicationShutdown {
  constructor(@Inject(PG_POOL) private readonly pool: pg.Pool) {}

  onApplicationShutdown() {
    return this.pool.end();
  }
}
