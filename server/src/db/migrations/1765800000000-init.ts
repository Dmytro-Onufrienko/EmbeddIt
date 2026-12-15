import type { MigrationInterface, QueryRunner } from "typeorm";

export class Init1765800000000 implements MigrationInterface {
  name = "Init1765800000000";

  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      create table users (
        id uuid primary key default gen_random_uuid(),
        provider varchar(16) not null,
        provider_id varchar(64) not null,
        name varchar(100) not null,
        avatar_url varchar(500),
        created_at timestamptz not null default now(),
        unique (provider, provider_id)
      )`);
    await db.query(`
      create table submissions (
        id uuid primary key default gen_random_uuid(),
        user_id uuid not null references users (id) on delete cascade,
        task varchar(200) not null,
        files jsonb not null,
        verdict varchar(8) not null,
        result jsonb not null,
        created_at timestamptz not null default now()
      )`);
    // A learner's attempts at a task, newest first; also which tasks they solved.
    await db.query(`create index submissions_user_task on submissions (user_id, task, created_at desc)`);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query(`drop table submissions`);
    await db.query(`drop table users`);
  }
}
