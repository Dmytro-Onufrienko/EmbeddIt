# EmbeddIt

Learn C, C++, Rust and embedded development right in the browser: lessons, tasks with automatic checks, and microcontroller simulation. Each language has its own course; embedded courses accept solutions in any supported language.

> Work in progress. The prototype lives in a private repo; its code is being moved here step by step.

## Stack

- `client/`: Next.js (App Router), TypeScript. UI only; all data comes from the server.
- `server/`: NestJS, PostgreSQL through TypeORM, PASETO sessions, GitHub sign-in. Owns the content, accounts and judging.
- pnpm workspaces, Vitest, Playwright, ESLint, GitHub Actions, Docker Compose

## Layout

```
client/      Next.js: app/ (routes), features/ (task, playground), components/, lib/ (api, i18n)
server/      NestJS
  src/courses/      courses, levels, modules, lessons and quizzes; GET /courses, /lessons, POST /quizzes, GET /progress
  src/chat/         the AI tutor: POST /chat, providers, guardrails, evals
  src/tasks/        task format, loader, catalog, task check; GET /tasks
  src/submissions/  POST /submissions (judged on hidden tests, stored), history, solved tasks
  src/auth/         PASETO sessions, GitHub OAuth, guest sign-in
  src/users/, src/db/  entities, migrations
  src/mcp/          MCP server over the tasks and the judge
packages/    shared by both sides
  runtime/   Runtime contract, language plugins, C/C++ in wasm (browser and Node)
  judge/     verdicts, output comparison, complexity grading
content/     courses as files, read by the server
```

The browser reaches the server through the client's `/api` rewrite, on one origin ([ADR-008](docs/adr/008-client-and-server.md)).

## Quick start

Everything in Docker (database, server, client):

```bash
docker compose up -d     # http://localhost:3000, "Continue as guest" to submit
```

For development (Node 24, pnpm 11, Docker for the database):

```bash
cp .env.example .env
pnpm install
pnpm db:up        # PostgreSQL in Docker
pnpm dev          # client: http://localhost:3000, server: http://localhost:3001/health
```

Run works in the browser alone; Submit needs an account and is judged by the server (ADR-007).

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

CI runs the same checks on every push and pull request.

## AI tutor

Lesson and task pages have an AI tutor (`server/src/chat`, [ADR-009](docs/adr/009-ai-tutor-and-guardrails.md)): hints, not solutions; it never sees hidden tests or references. It needs a provider key in `.env` (see `.env.example`; free tiers work, or `local` for Ollama). Guardrail evals with a live model: `pnpm --filter server eval`.

## MCP server

`server/src/mcp` exposes the tasks and the judge to AI agents ([ADR-005](docs/adr/005-mcp-server.md)): tools `list_lessons`, `verify_lesson`, `list_tasks`, `get_task`, `run_code`, `judge_solution`, `verify_task`; resources for the formats, lessons and task statements; `write_lesson`, `write_task` and `practice_task` (solve a task in your own editor) prompts. Claude Code picks it up from `.mcp.json`; other clients run `node server/src/mcp/main.ts`.

## Process

Every change goes through an issue (clarifying questions and acceptance criteria) and a PR that passes the [self-check](docs/self-check.md). Progress is in [DEVLOG.md](DEVLOG.md), architecture decisions in [docs/adr](docs/adr/README.md).

## License

Code: [MIT](LICENSE). The license for course content will be chosen later.
