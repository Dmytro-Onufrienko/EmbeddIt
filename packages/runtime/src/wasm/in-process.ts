/** The wasm runtime in-process on Node, no workers: the content check, the MCP server and the web build use it. */
import { commands } from "@yowasp/clang";
import type { Runtime, WasmMetrics } from "../types.ts";
import { compileWasm, type Toolchain } from "./compile.ts";
import { runWasm } from "./run.ts";

export const inProcessRuntime: Runtime<WasmMetrics> = {
  kind: "wasm",
  load: async () => {},
  compile: (request) => compileWasm(commands as unknown as Toolchain, request),
  run: (artifact, request) => runWasm(artifact.data, request),
  dispose: () => {},
};
