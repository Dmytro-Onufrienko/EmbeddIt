import type { Runtime } from "@embeddit/runtime";

/**
 * A fixed set of runtimes, each with its own worker threads; a runtime judges one submission at a time.
 * `acquire` returns null when all are busy: the caller answers 503 instead of queueing without bound.
 */
export class RuntimePool {
  private readonly free: Runtime[];
  private readonly runtimes: Runtime[];

  constructor(runtimes: Runtime[]) {
    this.runtimes = runtimes;
    this.free = [...runtimes];
  }

  dispose(): void {
    for (const runtime of this.runtimes) runtime.dispose();
  }

  async use<T>(work: (runtime: Runtime) => Promise<T>): Promise<T | null> {
    const runtime = this.free.pop();
    if (!runtime) return null;
    try {
      return await work(runtime);
    } finally {
      this.free.push(runtime);
    }
  }
}
