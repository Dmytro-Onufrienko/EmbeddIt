# EmbeddIt

Learn C, C++, Rust and embedded development right in the browser: lessons, tasks with automatic checks, and microcontroller simulation. Each language has its own course; embedded courses accept solutions in any supported language.

> Work in progress. The prototype lives in a private repo; its code is being moved here step by step.

## Stack

- `apps/web`: Next.js (App Router), TypeScript
- `apps/api`: NestJS, PostgreSQL (`pg`)
- pnpm workspaces, Vitest, ESLint, GitHub Actions, Docker Compose

## Quick start

Requirements: Node 24, pnpm 11, Docker.

```bash
cp .env.example .env
pnpm install
pnpm db:up        # PostgreSQL in Docker
pnpm dev          # web: http://localhost:3000, api: http://localhost:3001/health
```

The whole backend in Docker: `docker compose up --build`.

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

CI runs the same checks on every push and pull request.

## MCP server

`apps/web/mcp` exposes the tasks and the judge to AI agents ([ADR-005](docs/adr/005-mcp-server.md)): `list_tasks`, `get_task`, `run_code`, `judge_solution`, `verify_task`. Claude Code picks it up from `.mcp.json`; other clients run `pnpm --silent --dir apps/web mcp`.

## Process

Every change goes through an issue (clarifying questions and acceptance criteria) and a PR that passes the [self-check](docs/self-check.md). Progress is in [DEVLOG.md](DEVLOG.md), architecture decisions in [docs/adr](docs/adr/README.md).

## License

Code: [MIT](LICENSE). The license for course content will be chosen later.
