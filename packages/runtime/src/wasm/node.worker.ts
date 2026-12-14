/**
 * Node worker thread entry for the Node adapter (node.ts): the same handlers as the browser workers, with the
 * toolchain from node_modules. Run by plain Node (type stripping), not by a bundler.
 */
import { parentPort, workerData } from "node:worker_threads";
import type { Toolchain } from "./compile.ts";
import { serveCompiler, serveRunner, type WorkerScope } from "./serve.ts";

const port = parentPort!;
const scope: WorkerScope = { onmessage: null, postMessage: (message, transfer) => port.postMessage(message, transfer as never) };
port.on("message", (data) => scope.onmessage?.({ data: data as never }));

if (workerData === "compile") {
  serveCompiler(scope, async () => {
    const tools = (await import("@yowasp/clang")).commands as unknown as Toolchain;
    // Set up LLVM now (as the browser worker does), quietly, so the first compile is not slowed by it.
    await tools.clang(["--version"], {}, { stdout: null, fetchProgress: () => {} });
    return tools;
  });
}
else serveRunner(scope);
