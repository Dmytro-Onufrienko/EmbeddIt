# ADR-004: C and C++ in the browser

- Status: Proposed
- Date: 2026-12-09

## Context

Learners write C and C++ and run it right away, with compiler errors and runtime faults explained. Tasks are judged against tests, and some tasks also check time complexity.

The prototype already does this and its tests pass in Chromium, Firefox and WebKit. It also showed what goes wrong: an asset "cleanup" removed Monaco worker files and the editor stopped loading for a month, and the toolchain is about 100 MB unpacked (~40 MB gzipped with the second, ARM toolchain).

This ADR covers the `wasm` target from ADR-002. The STM32 emulator and the Linux VM get their own ADRs.

## Decision

Port the prototype's wasm runtime and adapt it to the language plugin structure.

- **Toolchain:** `@yowasp/clang` (clang + wasm-ld built for WebAssembly), targeting `wasm32-wasip1`. Version pinned, files served from a versioned path and cached forever.
- **Where it runs:** compile and run each in their own Web Worker. The UI never blocks, and a stuck program or compiler is stopped by terminating the worker.
- **Same code in Node:** the compile and run modules are environment-agnostic. CI runs them in Node with the toolchain from `node_modules`, and the API can use the same path for server-side judging (#9), so a verdict is the same wherever it is computed.
- **Program I/O:** WASI through `@bjorn3/browser_wasi_shim` (stdin, stdout, exit code, a virtual file system).
- **Safety and limits:**
  - user code compiles with warnings and UBSan; undefined behavior is reported as a fault, not a crash;
  - the wasm module is instrumented after linking: a work counter for a deterministic time limit (same result on any machine), a stack depth limit, a heap limit through allocation wrappers.
- **Diagnostics:** clang output is parsed into structured diagnostics for the editor (markers) and for the AI assistant.
- **Editor:** Monaco. Its files are copied as a whole, with no filtering. The e2e test from #3 opens a task and submits it, so a missing file fails CI.
- **Loading:** the toolchain is fetched only on pages that run code, with progress shown. Lesson and landing pages load none of it (#7).

## Consequences

- No servers are needed to run code while learning, so it costs nothing to host and keeps working offline after the first load.
- First run on a task page downloads tens of MB. Mitigated by caching and progress, measured by the size budget (#7).
- Work units are not milliseconds. Time limits are set per task in work units, calibrated on reference solutions.
- C++ exceptions are not supported by this toolchain (`-fno-exceptions`). Lessons avoid them; revisit when the toolchain supports them.
- We depend on one community project (YoWASP). If it stops, the fallback is building clang for WASI ourselves.

## Alternatives considered

- **Compile on the server** (Judge0, a container with gcc): simpler toolchain, but every Run costs server time, needs a sandbox for untrusted code and stops working offline. Kept for hidden-test judging only, if Node-wasm judging turns out too slow.
- **Emscripten:** larger output, its own runtime and a heavier toolchain; WASI is enough for console programs.
- **Remote compiler APIs (Compiler Explorer):** rate limits and a third-party dependency for a core feature.
