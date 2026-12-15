# ADR-006: Domain code in workspace packages

- Status: Proposed
- Amended by [ADR-008](008-client-and-server.md): the content code moved into `server/`; `apps/web` is now `client/`, `apps/api` and `apps/mcp` are `server/`.
- Date: 2026-12-14

## Context

The runtime, the judge and the task format lived inside `apps/web`. The MCP server imported them from there, and the API will need them for server-side judging (#9) and for serving hidden tests (ADR-001). The Next app was becoming a library for other apps.

Imports were mixed: `.ts` extensions in the runtime, none in the judge and the content code. Plain Node could not run the shared code, so the MCP server needed `tsx`.

## Decision

- **Three packages** under `packages/`, each with its own `package.json`, tests and public entry points:
  - `@embeddit/runtime`: the `Runtime` contract, language plugins, toolchain assets (`.`), the browser runtime (`./browser`), the Node runtimes (`./node`);
  - `@embeddit/judge`: verdicts, comparators, complexity;
  - `@embeddit/content`: the task format, the loader, the catalog, the task check. Node only.
- **One direction:** `runtime` ← `judge` ← `content` ← apps. A package imports only the packages it declares, so a wrong import fails to resolve.
- **Apps are thin:** `apps/web` is UI only (`app/` routes, `features/`, `components/`, `lib/`), `apps/mcp` is the MCP server, `apps/api` stays as it is.
- **Packages ship TypeScript sources, no build step.** Imports use `.ts` extensions and `erasableSyntaxOnly` is on, so Node runs them directly (type stripping). Next compiles them with `transpilePackages`.
- **Symlinked, not injected:** `injectWorkspacePackages: false`. Node does not strip types under `node_modules`, and injected copies would not see edits. The API image uses `pnpm deploy --legacy`.
- **Shared config:** `tsconfig.base.json` and a root `eslint.config.mjs` for the packages and `apps/mcp`.

## Consequences

- The API can import the judge and the content code for #9 without copying it.
- Each package is tested on its own; CI runs them all through `pnpm -r`.
- The API compiles to `dist/` with `tsc` and `rewriteRelativeImportExtensions`, and imports the packages' sources at run time (ADR-007).
- Content is found by walking up from the working directory to `content/courses`, so any app in the repo can read it.

## Alternatives considered

- **Keep one web package with folders:** no boundaries enforced, and the API would import from a Next app.
- **Build packages to `dist/`:** a watch step in dev and source maps to debug, for no gain while every consumer can read TypeScript.
- **Turborepo or Nx:** ADR-001 still holds; `pnpm -r` is enough for six packages.
