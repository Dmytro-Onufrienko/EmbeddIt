import type { MigrationInterface, QueryRunner } from "typeorm";

export class LessonCompletions1765900000000 implements MigrationInterface {
  name = "LessonCompletions1765900000000";

  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      create table lesson_completions (
        user_id uuid not null references users (id) on delete cascade,
        lesson varchar(200) not null,
        created_at timestamptz not null default now(),
        primary key (user_id, lesson)
      )`);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query(`drop table lesson_completions`);
  }
}
