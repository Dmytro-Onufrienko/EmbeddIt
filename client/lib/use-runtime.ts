"use client";

import { useState } from "react";
import type { Runtime } from "@embeddit/runtime";
import { useMessages } from "./i18n/client";

// One wasm runtime per page, created on first use: the compiler is downloaded only then.
let runtime: Promise<Runtime> | undefined;

const pageRuntime = (): Promise<Runtime> => {
  if (!runtime) {
    runtime = import("@embeddit/runtime/browser").then((m) => m.createWasmRuntime());
    runtime.catch(() => (runtime = undefined)); // a failed download is tried again next time
  }
  return runtime;
};

/**
 * Runs work on the page's runtime (`withRuntime`: loads the compiler with progress) or elsewhere (`withBusy`:
 * a request to the API), reports what is happening (`busy`), and turns a failure into `error`.
 * Faults of the user's program are results, not errors.
 */
export const useRuntime = () => {
  const m = useMessages();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const withBusy = async <T>(message: string, work: (step: (message: string) => void) => Promise<T>): Promise<T | undefined> => {
    setError(null);
    setBusy(message);
    try {
      return await work(setBusy);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const withRuntime = <T>(work: (runtime: Runtime, step: (message: string) => void) => Promise<T>) =>
    withBusy(m.runtime.loading, async (step) => {
      const loaded = await pageRuntime();
      await loaded.load((done, total) => step(m.runtime.loadingPercent(Math.round((100 * done) / total))));
      return work(loaded, step);
    });

  return { busy, error, withRuntime, withBusy };
};
