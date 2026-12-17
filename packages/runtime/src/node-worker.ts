/** A Node worker thread as a WorkerLike (worker-runtime.ts): CI runs the browser's runtime code in Node. */
import { Worker } from "node:worker_threads";
import type { WorkerLike } from "./worker-runtime.ts";

export const nodeWorker = (entry: URL, workerData: unknown): WorkerLike => {
  const worker = new Worker(entry, { workerData });
  let terminated = false;
  const like: WorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage: (message, transfer) => worker.postMessage(message, transfer as never),
    terminate: () => {
      terminated = true;
      void worker.terminate();
    },
  };
  worker.on("message", (data) => like.onmessage?.({ data }));
  worker.on("error", (error) => like.onerror?.(error));
  // A thread can also end without an error event (process.exit, a fatal V8 error); `exit` follows every terminate too.
  worker.on("exit", (code) => terminated || like.onerror?.(new Error(`worker exited with code ${code}`)));
  return like;
};
