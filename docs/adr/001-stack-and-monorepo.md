# ADR-001: Stack and monorepo

- Status: Accepted
- Amended by [ADR-008](008-client-and-server.md): `apps/web` is `client/`, `apps/api` is `server/`.
- Date: 2026-12-08

## Context

EmbeddIt teaches C, C++, Rust and embedded development in the browser. It needs:

- a web app that compiles and runs user code client-side (WebAssembly toolchains, emulators);
- a backend for accounts, progress, server-side judging of hidden tests and the AI assistant;
- one repository that a single developer can keep green in CI.

A private prototype (CLearn) proved the in-browser runtimes on Next.js, but it had no backend: progress lived in `localStorage`, reference solutions and hidden tests shipped to the browser, and the AI proxy trusted client-sent context. Its verified modules (runtimes, judge, emulator, editor, content schemas) are ported into this repository and adapted; the prototype itself is not changed.

## Decision

- **Monorepo on pnpm workspaces** (`pnpm-workspace.yaml`), no Turborepo/Nx: `pnpm -r` covers build, lint, typecheck and test for two apps.
- **`apps/web`: Next.js (App Router), TypeScript.** Hosts the course UI, editor and client-side runtimes. Server components render lesson content.
- **`apps/api`: NestJS, TypeScript.** Owns everything the client must not be trusted with: auth, progress, hidden tests, reference solutions, AI context and rate limits.
- **PostgreSQL 17**, run locally with `docker compose`; the API connects through `pg`. ORM/migrations are decided in a separate ADR.
- **TypeScript ~6.0**, pinned below 6.1 until typescript-eslint supports it. **Vitest** for unit tests, **ESLint** flat config per app.
- **Node 24** (`.nvmrc`).
- **CI (GitHub Actions):** `check` (lint, typecheck, test, build) and `docker` (API image build) are required on `main`; changes land only through pull requests.
- **Repository language is English.** Only user-facing locale files are translated (Ukrainian first).

## Consequences

- Two deployables (web and API) instead of one Next.js app: more setup, but secrets and grading logic stay server-side.
- Shared types between web and API will need a `packages/` workspace once the first contract appears; it is not created in advance.
- Upgrades of Next.js and dependencies must be tracked (the prototype's build broke on a pinned vulnerable Next.js version); dependency update automation and `pnpm audit` in CI are planned.

## Alternatives considered

- **Next.js only (route handlers as backend):** the prototype's approach. Rejected: long-running judging, background jobs and a clear trust boundary fit a separate service better, and NestJS is part of the PDP's learning goals.
- **Turborepo/Nx:** caching is not needed at this size; can be added without changing the layout.
- **npm/yarn workspaces:** pnpm gives strict dependency isolation and `pnpm deploy` for slim Docker images.
