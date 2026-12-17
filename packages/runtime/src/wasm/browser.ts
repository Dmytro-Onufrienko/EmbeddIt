/** WasmRuntime with browser Web Workers. Call only in the browser (the UI creates one per page). */
import type { WasmMetrics } from "../types.ts";
import { IDLE_UNLOAD_MS, WorkerRuntime, type WorkerLike } from "../worker-runtime.ts";

// The bundler finds worker entries only in the literal `new Worker(new URL("…", import.meta.url))` form.
// A Web Worker is a WorkerLike; its handler types are only wider (MessageEvent, ErrorEvent).
export const createWasmRuntime = (): WorkerRuntime<WasmMetrics> => {
  return new WorkerRuntime<WasmMetrics>({
    kind: "wasm",
    compileWorker: () => new Worker(new URL("./compile.worker.ts", import.meta.url), { type: "module" }) as unknown as WorkerLike,
    runWorker: () => new Worker(new URL("./run.worker.ts", import.meta.url), { type: "module" }) as unknown as WorkerLike,
    idleUnloadMs: IDLE_UNLOAD_MS,
  });
};
