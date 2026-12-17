import type { MigrationInterface, QueryRunner } from "typeorm";

export class ChatUsage1766000000000 implements MigrationInterface {
  name = "ChatUsage1766000000000";

  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      create table chat_usage (
        user_id uuid not null references users (id) on delete cascade,
        day date not null,
        count integer not null,
        primary key (user_id, day)
      )`);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query(`drop table chat_usage`);
  }
}
