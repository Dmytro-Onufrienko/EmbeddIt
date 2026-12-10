/** Browser Web Worker that runs one program at a time (protocol: serve.ts). */
import { serveRunner, type WorkerScope } from "./serve.ts";

serveRunner(self as unknown as WorkerScope);
