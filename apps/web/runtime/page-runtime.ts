"use client";

import type { Runtime } from "./types.ts";

// One wasm runtime per page, created on first use: the compiler is downloaded only then.
let runtime: Promise<Runtime> | undefined;

export function pageRuntime(): Promise<Runtime> {
  if (!runtime) {
    runtime = import("./wasm/browser.ts").then((m) => m.createWasmRuntime());
    runtime.catch(() => (runtime = undefined)); // a failed download is tried again next time
  }
  return runtime;
}
