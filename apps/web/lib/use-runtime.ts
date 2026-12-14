"use client";

import { useState } from "react";
import type { Runtime } from "@embeddit/runtime";
import { useMessages } from "./i18n/client";

// One wasm runtime per page, created on first use: the compiler is downloaded only then.
let runtime: Promise<Runtime> | undefined;

function pageRuntime(): Promise<Runtime> {
  if (!runtime) {
    runtime = import("@embeddit/runtime/browser").then((m) => m.createWasmRuntime());
    runtime.catch(() => (runtime = undefined)); // a failed download is tried again next time
  }
  return runtime;
}

/**
 * Runs work on the page's runtime: loads the compiler with progress, reports what is happening (`busy`),
 * and turns a failure of the runtime itself into `error`. Faults of the user's program are results, not errors.
 */
export function useRuntime() {
  const m = useMessages();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function withRuntime<T>(work: (runtime: Runtime, step: (message: string) => void) => Promise<T>): Promise<T | undefined> {
    setError(null);
    setBusy(m.runtime.loading);
    try {
      const loaded = await pageRuntime();
      await loaded.load((done, total) => setBusy(m.runtime.loadingPercent(Math.round((100 * done) / total))));
      return await work(loaded, setBusy);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  return { busy, error, withRuntime };
}
