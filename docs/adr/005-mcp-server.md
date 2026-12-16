# ADR-005: MCP server for content and the judge

- Status: Proposed
- Date: 2026-12-14

## Context

Tasks are folders (ADR-002) checked by `verifyTask`: the reference must pass with the declared complexity, and every wrong solution must fail. Today an author runs the whole test suite to check one task and reads the result in the test output.

Authors write tasks with an AI agent more and more. The agent needs to run code and judge solutions the way the site does, not guess. The AI assistant planned for the site needs the same operations.

## Decision

An MCP server (now `server/src/mcp`, ADR-008), over stdio, with the official `@modelcontextprotocol/sdk`.

- **Tools:** `list_lessons`, `verify_lesson`, `list_tasks`, `get_task`, `run_code`, `judge_solution`, `verify_task`.
- **Resources:** `embeddit://lesson-format`, `embeddit://task-format`, each lesson (`embeddit://lessons/<module>/lesson.<locale>.md`) and each task's statement (`embeddit://tasks/<slug>/statement.<locale>.md`), for a client to attach as context.
- **Prompts:** `write_lesson` and `write_task` (topic, module): write in the format and loop on `verify_lesson` / `verify_task`. `practice_task` (task, folder): the task as a local folder opened in the learner's editor, judged with `judge_solution` on request; the agent hints but does not solve.
- **Same code as the site:** the tools call `loadTask`, `judge` and `verifyTask` with the Node wasm runtime (ADR-004), so a verdict matches the site's.
- **Same secrecy as the site:** `get_task` returns what a learner sees. Hidden tests report only their verdict. Solutions are never returned.
- **Scope:** tasks are addressed by slug only, so a call cannot read files outside `content/courses`.
- **Running:** plain `node server/src/mcp/main.ts` (TypeScript sources run with type stripping, ADR-006). `.mcp.json` at the repo root registers it for Claude Code.
- **stdout** carries the protocol, so everything logged goes to stderr.

## Consequences

- An agent can write a task and loop on `verify_task` until it is sound.
- Tested end to end over stdio, so a stray `console.log` fails CI.
- Local only: it runs task scripts (`gen.ts`, `checker.ts`) and compiles code with no sandbox beyond wasm. Trusted for content in this repo; not for remote use.
- The site's AI assistant can reuse these tools later, over HTTP from the API, with auth and limits.

## Alternatives considered

- **A CLI** (`pnpm verify <task>`): enough for authors, but an agent parses text output and gets no tool schema. The MCP server covers both.
- **Inside `apps/web`:** the first version lived there; it moved to `apps/mcp` with the package split (ADR-006).
- **HTTP transport now:** needs auth and rate limits; nothing uses it yet.
