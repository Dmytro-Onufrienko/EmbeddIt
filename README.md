# EmbeddIt

Learn C, C++, Rust and embedded development right in the browser: lessons, tasks with automatic checks, and microcontroller simulation. Each language has its own course; embedded courses accept solutions in any supported language.

> Work in progress. The prototype lives in a private repo; its code is being moved here step by step.

## Stack

- `apps/web`: Next.js (App Router), TypeScript
- `apps/api`: NestJS, PostgreSQL (`pg`)
- pnpm workspaces, Vitest, ESLint, GitHub Actions, Docker Compose

## Layout

```
packages/
  runtime/   Runtime contract, language plugins, C/C++ in wasm (browser and Node)
  judge/     verdicts, output comparison, complexity grading
  content/   task format, loader, catalog, task check (Node only)
apps/
  web/       Next.js UI: app/ (routes), features/ (task, playground), components/, lib/
  mcp/       MCP server over the content and the judge
  api/       NestJS API
content/     courses as files
```

Dependencies go one way: `runtime` ← `judge` ← `content` ← apps ([ADR-006](docs/adr/006-workspace-packages.md)).

## Quick start

Everything in Docker (database, API, web):

```bash
docker compose up -d     # http://localhost:3000
```

For development (Node 24, pnpm 11, Docker for the database):

```bash
cp .env.example .env
pnpm install
pnpm db:up        # PostgreSQL in Docker
pnpm dev          # web: http://localhost:3000, api: http://localhost:3001/health
```

Run works in the browser alone; Submit is judged by the API (ADR-007).

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

CI runs the same checks on every push and pull request.

## MCP server

`apps/mcp` exposes the tasks and the judge to AI agents ([ADR-005](docs/adr/005-mcp-server.md)): tools `list_tasks`, `get_task`, `run_code`, `judge_solution`, `verify_task`; resources for the task format and statements; a `write_task` prompt. Claude Code picks it up from `.mcp.json`; other clients run `node apps/mcp/src/main.ts`.

## Process

Every change goes through an issue (clarifying questions and acceptance criteria) and a PR that passes the [self-check](docs/self-check.md). Progress is in [DEVLOG.md](DEVLOG.md), architecture decisions in [docs/adr](docs/adr/README.md).

## License

Code: [MIT](LICENSE). The license for course content will be chosen later.
