/** The wasm runtime in-process on Node: the content check and the build run the reference solutions with it. */
import { commands } from "@yowasp/clang";
import type { Runtime, WasmMetrics } from "../runtime/types";
import { compileWasm, type Toolchain } from "../runtime/wasm/compile";
import { runWasm } from "../runtime/wasm/run";

export const nodeRuntime: Runtime<WasmMetrics> = {
  kind: "wasm",
  load: async () => {},
  compile: (request) => compileWasm(commands as unknown as Toolchain, request),
  run: (artifact, request) => runWasm(artifact.data, request),
  dispose: () => {},
};
