# ADR-003: Data access and accounts

- Status: Proposed
- Implemented by [ADR-008](008-client-and-server.md): sessions are PASETO tokens; progress is derived from submissions.
- Date: 2026-12-09

## Context

The API so far talks to PostgreSQL through a bare `pg` pool and has one health check. Next it needs users, progress, submissions and AI usage limits, so it needs a schema, migrations and a way to sign in.

The prototype kept progress in `localStorage` and counted AI requests in a cookie. Both are easy to lose or reset (issue #15 covers the AI limits).

## Decision

### Data access

- **TypeORM** through `@nestjs/typeorm`, on the existing `pg` driver.
- Entities live next to the module that owns them (`users/user.entity.ts`).
- **Migrations only**, `synchronize` is off in every environment. Migrations are generated, reviewed by hand and committed. CI runs them against a fresh Postgres before tests.
- The current `PG_POOL` provider is removed once TypeORM is in; the health check uses the TypeORM data source.

### Accounts

- **Sign in with GitHub (OAuth)**. No own passwords: nothing to hash, reset or leak, and the audience already has GitHub accounts.
- The API issues a session cookie (`HttpOnly`, `Secure`, `SameSite=Lax`). The web app never sees the GitHub token.
- First tables: `users`, `progress` (lesson or task completed), `submissions`, `ai_usage`.
- Learners can read lessons without signing in. Saving progress, submitting to hidden tests and the AI assistant need an account.

### Hosting

- AWS, as set in the development plan. Which services (and whether the web app goes there too) is decided in a separate ADR in February, together with the deploy. Until then everything runs locally through `docker compose`.

## Consequences

- One more dependency layer, but schema changes become reviewable diffs.
- TypeORM query types are looser than in Drizzle or Prisma; queries that matter get integration tests against a real Postgres.
- GitHub-only sign-in excludes people without GitHub. Another provider can be added later behind the same session flow.

## Alternatives considered

- **Prisma:** good types and migrations, but its own schema language and a generated client; less common in NestJS docs.
- **Drizzle:** strongest SQL-style typing, but younger and with less NestJS integration.
- **Keep bare `pg`:** no magic, but migrations and mapping would be written by hand.
- **Email and password:** more code and more ways to get security wrong, for no gain at this stage.
