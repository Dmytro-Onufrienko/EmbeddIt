import { commands } from "@yowasp/clang";
import { afterAll, describe, expect, test } from "vitest";
import type { Artifact, CompileRequest, RunRequest, WasmMetrics } from "./types.ts";
import { compileWasm, type Toolchain } from "./wasm/compile.ts";
import { createNodeWasmRuntime } from "./wasm/node.ts";
import { runWasm } from "./wasm/run.ts";
import { WASM_SAMPLES as samples } from "./samples.ts";
import { WorkerRuntime, type WorkerLike } from "./worker-runtime.ts";

const LIMITS = { work: 1e9, memoryBytes: 64 << 20, outputBytes: 1 << 20, wallMs: 60_000 };
const TIMEOUT = 600_000;
const c = (content: string): CompileRequest => ({ files: [{ path: "main.c", content }], language: "c", std: "c17", optimization: "O1" });

/** Fake worker: `reply` answers each message with zero or more replies (`after`: delay in ms). */
const fakeWorker = (log: unknown[], reply: (message: Record<string, unknown>) => unknown) => {
  const worker: WorkerLike & { alive: boolean } = {
    alive: true,
    onmessage: null,
    onerror: null,
    postMessage(message) {
      const m = message as Record<string, unknown>;
      log.push(m);
      const answer = reply(m);
      for (const { after = 0, ...data } of (Array.isArray(answer) ? answer : answer === undefined ? [] : [answer]) as { after?: number }[]) {
        setTimeout(() => worker.alive && worker.onmessage?.({ data: { id: m.id, ...data } as never }), after);
      }
    },
    terminate() {
      worker.alive = false;
    },
  };
  return worker;
};

const ARTIFACT_RESULT = { type: "done", result: { ok: true, artifact: { kind: "wasm", data: new Uint8Array([1, 2, 3]) }, diagnostics: [], log: "" } };
const STARTED = { type: "started" };
const DONE = { type: "done", result: { stdout: "ok", stderr: "", exitCode: 0, fault: null, metrics: null } };
const RUN_RESULT = [STARTED, DONE];

type FakeOptions = { compile?: (m: Record<string, unknown>) => unknown; run?: (m: Record<string, unknown>) => unknown; compileTimeLimitMs?: number; runStartLimitMs?: number; idleUnloadMs?: number };

const fakeRuntime = (options: FakeOptions = {}) => {
  const log = { compile: [] as Record<string, unknown>[], run: [] as Record<string, unknown>[], spawned: { compile: 0, run: 0 } };
  const runtime = new WorkerRuntime<WasmMetrics>({
    kind: "wasm",
    compileTimeLimitMs: options.compileTimeLimitMs,
    runStartLimitMs: options.runStartLimitMs,
    idleUnloadMs: options.idleUnloadMs,
    compileWorker: () => {
      log.spawned.compile++;
      return fakeWorker(log.compile, (m) => (m.type === "load" ? { type: "done" } : (options.compile ?? (() => ARTIFACT_RESULT))(m)));
    },
    runWorker: () => {
      log.spawned.run++;
      return fakeWorker(log.run, options.run ?? (() => RUN_RESULT));
    },
  });
  return { runtime, log };
};

const artifact = (): Artifact => ({ kind: "wasm", data: new Uint8Array([0, 97, 115, 109]) });
const request = (wallMs = 1000): RunRequest => ({ stdin: "", limits: { ...LIMITS, wallMs } });

describe("WorkerRuntime with fake workers", () => {
  test("idle unload frees the workers only after calls settle; the next call loads again", async () => {
    const { runtime, log } = fakeRuntime({ idleUnloadMs: 50, run: () => [STARTED, { ...DONE, after: 120 }] });
    const compiled = await runtime.compile(c(""));
    if (!compiled.ok) throw new Error("compile failed");
    await runtime.run(compiled.artifact, request()); // longer than idleUnloadMs: not unloaded meanwhile
    expect(log.compile.filter((m) => m.type === "load")).toHaveLength(1);
    await new Promise((resolve) => setTimeout(resolve, 100));
    await runtime.compile(c(""));
    expect(log.spawned.compile).toBe(2);
    expect(log.compile.filter((m) => m.type === "load")).toHaveLength(2);
    runtime.dispose();
  });

  test("load is shared by concurrent callers", async () => {
    const { runtime, log } = fakeRuntime();
    await Promise.all([runtime.load(), runtime.load(), runtime.compile(c(""))]);
    expect(log.compile.filter((m) => m.type === "load")).toHaveLength(1);
  });

  test("a program's bytes go to the run worker once; the caller's artifact is not detached", async () => {
    const { runtime, log } = fakeRuntime();
    const program = artifact();
    for (let i = 0; i < 3; i++) await runtime.run(program, request());
    await runtime.run(artifact(), request());
    expect(log.run.map((m) => "program" in m)).toEqual([true, false, false, true]);
    expect(log.run.map((m) => m.artifact)).toEqual([0, 0, 0, 1]);
    expect(program.data).toEqual(new Uint8Array([0, 97, 115, 109]));
  });

  test("calls run one at a time, in order", async () => {
    const order: string[] = [];
    const { runtime } = fakeRuntime({ run: (m) => (order.push(`start ${(m.request as RunRequest).stdin}`), RUN_RESULT) });
    const program = artifact();
    await Promise.all(["a", "b", "c"].map((stdin) => runtime.run(program, { ...request(), stdin }).then(() => order.push(`end ${stdin}`))));
    expect(order).toEqual(["start a", "end a", "start b", "end b", "start c", "end c"]);
  });

  test("wall-clock backstop: the run worker is terminated, the result is wall-limit, the next run gets a new worker", async () => {
    let hang = true;
    const { runtime, log } = fakeRuntime({ run: () => (hang ? [STARTED] : RUN_RESULT) });
    const program = artifact();
    expect(await runtime.run(program, request(50))).toEqual({ stdout: "", stderr: "", exitCode: null, fault: { type: "wall-limit" }, metrics: null });
    hang = false;
    expect((await runtime.run(program, request(50))).stdout).toBe("ok");
    expect(log.spawned.run).toBe(2);
    expect(log.run.map((m) => "program" in m)).toEqual([true, true]); // the new worker gets the bytes again
  });

  test("compile time limit: ok false, and the toolchain is loaded again for the next call", async () => {
    let hang = true;
    const { runtime, log } = fakeRuntime({ compileTimeLimitMs: 50, compile: () => (hang ? undefined : ARTIFACT_RESULT) });
    const stopped = await runtime.compile(c(""));
    expect(stopped).toMatchObject({ ok: false, diagnostics: [{ severity: "error", message: expect.stringMatching(/longer than 0.05 s/) }] });
    hang = false;
    expect((await runtime.compile(c(""))).ok).toBe(true);
    expect(log.spawned.compile).toBe(2);
    expect(log.compile.filter((m) => m.type === "load")).toHaveLength(2);
  });

  test("runtime errors reject; user faults never do", async () => {
    const { runtime } = fakeRuntime({ run: () => ({ type: "error", message: "boom" }) });
    await expect(runtime.run(artifact(), request())).rejects.toThrow("boom");
    await expect(runtime.run({ kind: "linux", data: new Uint8Array() } as unknown as Artifact, request())).rejects.toThrow(/not a wasm artifact/);
  });

  test("a crashed worker rejects its pending call and is replaced", async () => {
    const workers: WorkerLike[] = [];
    const log: Record<string, unknown>[] = [];
    let count = 0;
    const runtime = new WorkerRuntime<WasmMetrics>({
    kind: "wasm",
      compileWorker: () => fakeWorker([], () => undefined),
      runWorker: () => {
        const w = fakeWorker(log, () => (count++ === 0 ? undefined : RUN_RESULT));
        workers.push(w);
        return w;
      },
    });
    const pending = runtime.run(artifact(), request());
    await Promise.resolve();
    workers[0]!.onerror?.(new Error("out of memory"));
    await expect(pending).rejects.toThrow(/worker failed: out of memory/);
    const program = artifact();
    expect((await runtime.run(program, request())).stdout).toBe("ok");
    expect(log.map((m) => "program" in m)).toEqual([true, true]); // the new worker gets the program
    workers[0]!.onerror?.(new Error("late error of the old worker"));
    expect((await runtime.run(program, request())).stdout).toBe("ok");
    expect(workers).toHaveLength(2);
  });

  test("worker start-up does not count toward the wall-clock limit; a start-up that never ends is a runtime failure", async () => {
    const { runtime } = fakeRuntime({ run: () => [{ ...STARTED, after: 100 }, { ...DONE, after: 110 }] });
    expect((await runtime.run(artifact(), request(50))).stdout).toBe("ok");
    const stuck = fakeRuntime({ runStartLimitMs: 50, run: () => undefined });
    await expect(stuck.runtime.run(artifact(), request())).rejects.toThrow(/did not start within 0.05 s/);
  });

  test("an unlimited wall-clock limit runs normally; invalid limits reject before queueing", async () => {
    const { runtime, log } = fakeRuntime({ run: () => [STARTED, { ...DONE, after: 20 }] });
    expect((await runtime.run(artifact(), request(Number.POSITIVE_INFINITY))).stdout).toBe("ok");
    await expect(runtime.run(artifact(), request(0))).rejects.toThrow(/wallMs must be a positive number/);
    await expect(runtime.run(artifact(), request(Number.NaN))).rejects.toThrow(/wallMs/);
    expect(log.run).toHaveLength(1);
  });

  test("progress reaches every caller waiting for the load", async () => {
    const runtime = new WorkerRuntime<WasmMetrics>({
    kind: "wasm",
      compileWorker: () =>
        fakeWorker([], () => [
          { type: "progress", loaded: 1, total: 2 },
          { type: "progress", loaded: 2, total: 2 },
          { type: "done" },
        ]),
      runWorker: () => fakeWorker([], () => undefined),
    });
    const a: number[] = [];
    const b: number[] = [];
    await Promise.all([runtime.load((loaded) => a.push(loaded)), runtime.load((loaded) => b.push(loaded))]);
    expect([a, b]).toEqual([
      [1, 2],
      [1, 2],
    ]);
  });

  test("dispose as the load finishes: the waiting compile is rejected and starts no work", async () => {
    const { runtime, log } = fakeRuntime();
    const compiling = runtime.compile(c(""));
    // Disposed right after the load finishes, before the compile continues.
    void runtime.load().then(() => runtime.dispose());
    await expect(compiling).rejects.toThrow(/disposed/);
    expect(log.compile.filter((m) => m.type === "compile")).toHaveLength(0);
  });

  test("dispose rejects the running and the queued calls", async () => {
    const { runtime } = fakeRuntime({ run: () => undefined });
    const calls = [runtime.run(artifact(), request()), runtime.run(artifact(), request())];
    await Promise.resolve();
    runtime.dispose();
    for (const call of calls) await expect(call).rejects.toThrow(/disposed/);
    await expect(runtime.load()).rejects.toThrow(/disposed/);
  });
});

describe("one worker for compile and run", () => {
  test("the grace period extends the backstop; killing the shared worker means loading again", async () => {
    const log: Record<string, unknown>[] = [];
    let spawned = 0;
    let runs = 0;
    const runtime = new WorkerRuntime<WasmMetrics>({
      kind: "wasm",
      runGraceMs: 100,
      compileWorker: () => {
        spawned++;
        return fakeWorker(log, (m) => (m.type === "load" ? { type: "done" } : m.type === "compile" ? ARTIFACT_RESULT : runs++ === 0 ? [STARTED, { ...DONE, after: 80 }] : [STARTED]));
      },
    });
    await runtime.load();
    const program = artifact();
    expect((await runtime.run(program, request(50))).stdout).toBe("ok"); // done after 80 ms: within 50 + 100
    expect((await runtime.run(program, request(50))).fault).toEqual({ type: "wall-limit" });
    expect((await runtime.compile(c(""))).ok).toBe(true);
    expect(spawned).toBe(2);
    expect(log.filter((m) => m.type === "load")).toHaveLength(2);
  });
});

describe("Node adapter: the browser's code path in worker threads", () => {
  const runtime = createNodeWasmRuntime();
  afterAll(() => runtime.dispose());

  // e2e/runtimes.spec.ts runs the same samples in Web Workers in three browsers and compares with this adapter.

  test.each(samples)(
    "$name: same result as running in this thread",
    async ({ source, stdin }) => {
      const compiled = await runtime.compile(c(source));
      if (!compiled.ok) throw new Error(compiled.log);
      const direct = await compileWasm(commands as unknown as Toolchain, c(source));
      if (!direct.ok) throw new Error(direct.log);
      expect(compiled.artifact.data).toEqual(direct.artifact.data);
      const [viaWorker, here] = [await runtime.run(compiled.artifact, { stdin, limits: LIMITS }), await runWasm(direct.artifact.data, { stdin, limits: LIMITS })];
      const stable = (r: typeof here) => ({ ...r, metrics: r.metrics && { ...r.metrics, wallMs: 0 } });
      expect(stable(viaWorker)).toEqual(stable(here));
    },
    TIMEOUT,
  );

  test(
    "an endless loop with a large work budget is stopped by the wall-clock backstop; the runtime keeps working",
    async () => {
      const loop = await runtime.compile(c(`int main(void) { for (;;) {} }`));
      const hello = await runtime.compile(c(samples[0]!.source));
      if (!loop.ok || !hello.ok) throw new Error("compile failed");
      const started = performance.now();
      const stopped = await runtime.run(loop.artifact, { stdin: "", limits: { ...LIMITS, work: 1e15, wallMs: 1500 } });
      expect(stopped.fault).toEqual({ type: "wall-limit" });
      expect(performance.now() - started).toBeLessThan(5000);
      expect((await runtime.run(hello.artifact, { stdin: "", limits: LIMITS })).stdout).toBe("hello\n");
    },
    TIMEOUT,
  );
});
