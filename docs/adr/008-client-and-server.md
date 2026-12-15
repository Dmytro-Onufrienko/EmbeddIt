# ADR-008: Client and server

- Status: Proposed
- Date: 2026-12-15

## Context

The web app read tasks from disk at build time, judged Run in the browser, and called the API only for Submit. The API had no tables: the database answered `select 1`. Nothing was remembered about a learner, and "where is the backend" had no clear answer from the layout (`apps/web`, `apps/api`, `apps/mcp`, `packages/content`).

## Decision

- **Two top-level directories:**
  - `server/` (NestJS): owns the content, the database, accounts and judging. Modules: `tasks`, `submissions`, `auth`, `users`, `db`, and `mcp` (the MCP entry, ADR-005).
  - `client/` (Next.js): UI only. Every page gets its data from the server; nothing under `client/` reads `content/` or the database.
  - `packages/runtime` and `packages/judge` stay shared: the client compiles and judges Run in the browser (ADR-004), the server judges Submit (ADR-007).
- **One origin.** The client rewrites `/api/*` to the server. The browser never calls the server's port, so the session cookie is first-party and there is no CORS. Server components call the server directly (`SERVER_URL`) and forward the visitor's cookie.
- **Data through TypeORM** (ADR-003): tables `users` and `submissions`, created by a migration applied at startup. A task is solved when the learner has an AC submission. A lesson is done when its quiz is passed once (`lesson_completions`); the quiz answers stay on the server.
- **Sessions are PASETO v4.public tokens** (`paseto`, no dependencies): Ed25519-signed, holding only the user id and the expiry, in an `HttpOnly`, `SameSite=Lax` cookie for 30 days. The key is a `k4.secret` PASERK in `SESSION_KEY`.
  - Not JWT: PASETO has one algorithm per version, so there is no `alg: none` or algorithm confusion to guard against.
  - Not v4.local: it needs XChaCha20, which Node's Web Crypto lacks. Only the server reads the token, and the token holds nothing secret, so signing is enough.
- **Sign-in:** GitHub OAuth (ADR-003), and guest accounts where `AUTH_GUEST=true` (Docker Compose and e2e), so the site works without setting up an OAuth App.
- **Submit needs a session**; Run does not. One judging per user at a time (429 for a second one).

## Consequences

- `docker compose up -d` starts the database, the server and the client; CI runs the same command and submits through the client's `/api`.
- Task pages are rendered per request instead of at build time; the client image no longer contains the content.
- e2e needs PostgreSQL: `pnpm db:up` locally, a service container in CI.
- The one-judging-per-user limit lives in the server's memory; with more than one server instance it moves to a shared store.

## Alternatives considered

- **Keep `apps/*`:** a common monorepo layout, but it hid that the server exists and what it owns.
- **Sessions in a table:** revocable at once, but a database read on every request; PASETO tokens are checked with the public key alone. Sign-out clears the cookie.
- **Client calls the server's port with CORS:** cross-site cookies need `SameSite=None` and `Secure`, which breaks plain-HTTP local runs.
