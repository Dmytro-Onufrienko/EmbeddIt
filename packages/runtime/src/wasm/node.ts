/** WasmRuntime with Node worker threads: CI and the content verifier run the browser's code path. */
import { nodeWorker } from "../node-worker.ts";
import type { WasmMetrics } from "../types.ts";
import { WorkerRuntime } from "../worker-runtime.ts";

const entry = new URL("./node.worker.ts", import.meta.url);

export const createNodeWasmRuntime = (options: { compileTimeLimitMs?: number } = {}): WorkerRuntime<WasmMetrics> => {
  return new WorkerRuntime<WasmMetrics>({ ...options, kind: "wasm", compileWorker: () => nodeWorker(entry, "compile"), runWorker: () => nodeWorker(entry, "run") });
};
