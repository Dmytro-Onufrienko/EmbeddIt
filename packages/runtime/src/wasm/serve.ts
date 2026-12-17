/**
 * Message handlers of the compile and run workers, shared by the browser entries (compile.worker.ts,
 * run.worker.ts) and the Node adapter (node.worker.ts), so CI runs exactly the browser's code path.
 *
 * Compiler:  → { id, type: "load" }               ← { id, type: "progress", loaded, total }* then { id, type: "done" }
 *            → { id, type: "compile", request }   ← { id, type: "done", result: CompileResult }
 * Runner:    → { id, type: "run", artifact, program?, request }   ← { id, type: "started" } (module compiled, the program
 *            starts: the wall-clock limit counts from here) then { id, type: "done", result: RunResult<WasmMetrics> }
 *            `artifact` numbers the program; `program` (wasm bytes) is sent only when this worker does not hold that program yet,
 *            so a submit (many runs of one program) compiles the wasm module once.
 * Both:      ← { id, type: "error", message } when the runtime itself fails (download, toolchain crash),
 *            never for faults of the user's program.
 * Time limits are enforced by the caller, which terminates the worker (src/runtime/worker-runtime.ts).
 */
import type { CompileRequest, RunRequest } from "../types.ts";
import { compileWasm, type Toolchain } from "./compile.ts";
import { compiled, runWasm } from "./run.ts";

export type WorkerScope = {
  onmessage: ((event: { data: never }) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};

type CompileMessage = { id: number; type: "load" } | { id: number; type: "compile"; request: CompileRequest };
type RunMessage = { id: number; type: "run"; artifact: number; program?: Uint8Array; request: RunRequest };

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const serveCompiler = (scope: WorkerScope, load: (onProgress: (loaded: number, total: number) => void) => Promise<Toolchain>): void => {
  let toolchain: Promise<Toolchain> | undefined;
  (scope as { onmessage: ((event: { data: CompileMessage }) => void) | null }).onmessage = async ({ data }) => {
    const { id } = data;
    try {
      toolchain ??= load((loaded, total) => scope.postMessage({ id, type: "progress", loaded, total }));
      toolchain.catch(() => (toolchain = undefined));
      const tools = await toolchain;
      if (data.type === "load") return scope.postMessage({ id, type: "done" });
      const result = await compileWasm(tools, data.request);
      scope.postMessage({ id, type: "done", result }, result.ok ? [result.artifact.data.buffer as ArrayBuffer] : []);
    } catch (error) {
      scope.postMessage({ id, type: "error", message: errorMessage(error) });
    }
  };
};

export const serveRunner = (scope: WorkerScope): void => {
  // The same Uint8Array object for the same program: run.ts caches the compiled module by it.
  let current: { artifact: number; wasm: Uint8Array } | undefined;
  (scope as { onmessage: ((event: { data: RunMessage }) => void) | null }).onmessage = async ({ data }) => {
    try {
      if (data.program) current = { artifact: data.artifact, wasm: data.program };
      if (current?.artifact !== data.artifact) throw new Error("run worker does not hold this program");
      await compiled(current.wasm);
      scope.postMessage({ id: data.id, type: "started" });
      const result = await runWasm(current.wasm, data.request);
      scope.postMessage({ id: data.id, type: "done", result });
    } catch (error) {
      scope.postMessage({ id: data.id, type: "error", message: errorMessage(error) });
    }
  };
};
