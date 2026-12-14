# ADR-007: Server-side judging

- Status: Proposed
- Date: 2026-12-14

## Context

The task page judges in the browser, so hidden tests, generated inputs and their expected outputs are in the page data (#9). A verdict that counts for progress has to come from the server.

The server runs untrusted code, so isolation and limits are part of the decision.

## Decision

- **`POST /submissions`** in the API: `{ task, files, std? }` → the judge's result on every test, hidden ones included, then complexity on the generator sizes. Hidden tests report only their index, verdict and fault; the compiled program is dropped (`publicResult` in `@embeddit/judge`, shared with the MCP server).
- **Same toolchain as the browser:** clang compiled to WebAssembly, run by Node worker threads (`createNodeWasmRuntime`, ADR-004). The verdict matches the browser's, because it is the same code.
- **Isolation:** the learner's program is a wasm module. It can call only the WASI functions our shim provides: stdin, stdout and a virtual file system. No network, no host files, no processes. The compiler is a wasm module too, with a virtual file system.
- **Limits:**
  - per run, the task's limits (`task.yaml`): work units, memory, output;
  - a wall-clock backstop and a compile time limit (30 s): the worker thread is terminated;
  - request body: Express's 100 KB default, 64 KB per file, only the task's editable files;
  - concurrency: a pool of runtimes (`JUDGE_WORKERS`, default one per CPU); when all are busy the answer is 503, not a growing queue.
- **Run stays in the browser:** visible tests only, instant, no server. Submit goes to the API. The web change is a separate PR.
- **Build:** the API compiles with `tsc` (`rewriteRelativeImportExtensions`) and imports the workspace packages' TypeScript sources at run time (ADR-006). The image keeps the repo layout instead of `pnpm deploy`, because Node strips types only outside `node_modules`. CI starts the image and judges a submission.

## Consequences

- Hidden tests, generated inputs and reference outputs leave the page data once the web app submits to the API.
- Custom checkers (`checker.ts`) can run, on the server.
- Each judge holds the toolchain in memory (about 100 MB compiled), so `JUDGE_WORKERS` is sized to the machine.
- Compiler messages about hidden task files (a harness) still show their lines in the log. The harness is scaffolding, not test data; revisit if a task needs it secret.
- No auth and no rate limit yet: both come with accounts (ADR-003). Until then the pool size is the only cap.
- A bug in V8's WebAssembly engine is the remaining escape route. The production container adds a second layer: non-root (already), read-only file system and no outbound network, decided with hosting (ADR-003).

## Alternatives considered

- **Native compilers in a sandboxed container** (Judge0, nsjail, gVisor): faster programs and every language at once, but a separate service to run and secure, and verdicts that can differ from the browser's.
- **A job queue with workers:** needed for many concurrent submissions; a synchronous endpoint with a bounded pool is enough before accounts exist.
