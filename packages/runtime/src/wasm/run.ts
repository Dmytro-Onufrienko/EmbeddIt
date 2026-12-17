/**
 * Runs an instrumented wasm artifact (from compile.ts) once and turns everything that can happen into a
 * RunResult: output, exit code, Fault and WasmMetrics. Environment-agnostic and synchronous: the browser run
 * worker and CI call the same function. The wall-clock backstop is the caller's job (terminate the worker),
 * because a running wasm loop cannot be interrupted from inside its own thread.
 *
 * Determinism: the clock reads simulated time (1 work unit = 1 µs from a fixed epoch; sleep() advances it
 * without waiting), random bytes come from a fixed-seed generator, and recursion is limited by a weighted stack
 * budget (STACK_LIMIT_UNITS) below what the engines' own stacks allow. The same program and input therefore give
 * the same output, metrics and verdict everywhere (Safari: see STACK_LIMIT_UNITS).
 * Files: the program sees an empty in-memory folder "/"; file growth and new entries count against the output
 * limit and are charged before any memory is allocated (a seek to 1 GB plus one write cannot allocate 1 GB).
 * WASI calls the shim cannot serve (sockets, signals) return an error code to the program instead of failing.
 */
import { ConsoleStdout, File, OpenFile, PreopenDirectory, WASI, WASIProcExit, type Fd } from "@bjorn3/browser_wasi_shim";
import { checkLimits, UNDEFINED_BEHAVIOR_KINDS, type Fault, type RunRequest, type RunResult, type WasmMetrics } from "../types.ts";
import { BUDGET_EXPORT, DEPTH_EXCEEDED_EXPORT, DEPTH_EXPORT, DEPTH_LIMIT_EXPORT, DEPTH_MAX_EXPORT, MIN_SP_EXPORT, WORK_EXPORT } from "./instrument.ts";

/**
 * Stack limit in depth units (see instrument.ts: each call costs params + locals + FRAME_BASE of the callee).
 * Calibrated on cold code (baseline compilers, largest frames) in workers: Chromium holds about 55 000–59 000
 * units, Firefox and Node more. Values left on the wasm operand stack across a call are not in the cost, so the
 * limit keeps about 45 % headroom: 30 000 units. That is about 1 850 levels for a small recursive function,
 * about 350 for a heavy one and about 240 for a C++ std::function DFS at -O0. Safari's stack is about a third of
 * Chromium's: it may report stack-overflow sooner.
 */
export const STACK_LIMIT_UNITS = 30_000;

const EPOCH_NS = 1_767_225_600_000_000_000n; // 2026-01-01T00:00:00Z
const NS_PER_WORK = 1000n;
const NO_SP = 0xffffffff;
/**
 * Bytes per depth unit when reporting stack use. Frames held in wasm locals (most recursion) never touch the
 * shadow stack; the depth units (params + locals + frame header per call, see instrument.ts) at ~8 bytes per
 * value make that recursion visible in peak memory. An estimate: its growth is exact, the constant is not.
 */
const BYTES_PER_DEPTH_UNIT = 8;
const ERRNO = { SUCCESS: 0, BADF: 8, FAULT: 21, INVAL: 28, NOSYS: 52 } as const;
const CLOCK = { REALTIME: 0, MONOTONIC: 1, PROCESS_CPUTIME: 2, THREAD_CPUTIME: 3 } as const;

class OutputLimit extends Error {}

type Exports = {
  memory: WebAssembly.Memory;
  _start: () => void;
  __stack_pointer: WebAssembly.Global;
  __embeddit_heap_peak: () => number;
  __embeddit_region_heap_peak: () => number;
  __embeddit_check_heap: () => number;
} & Record<
  | typeof WORK_EXPORT
  | typeof BUDGET_EXPORT
  | typeof MIN_SP_EXPORT
  | typeof DEPTH_EXPORT
  | typeof DEPTH_LIMIT_EXPORT
  | typeof DEPTH_EXCEEDED_EXPORT
  | typeof DEPTH_MAX_EXPORT,
  WebAssembly.Global
>;

type Import = (...args: never[]) => number;

/** Small deterministic generator (xorshift32) for random_get. */
const randomBytes = (seed: { state: number }, out: Uint8Array) => {
  for (let i = 0; i < out.length; i++) {
    let x = seed.state;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    seed.state = x >>> 0;
    out[i] = x & 0xff;
  }
};

/** Trap messages differ between V8, SpiderMonkey and JavaScriptCore; map them to one explanation each. */
const trapMessage = (error: WebAssembly.RuntimeError): string => {
  const m = error.message;
  if (/unreachable/i.test(m)) return "the program stopped: abort(), a failed assert() or __builtin_trap()";
  if (/out of bounds|index out of range/i.test(m)) return "invalid memory access (outside the program's memory)";
  if (/divi(de|sion) by zero/i.test(m)) return "integer division by zero";
  if (/signature|wrong type/i.test(m)) return "a call through a function pointer of the wrong type";
  if (/overflow|unrepresentable/i.test(m)) return "a value too large for an integer conversion";
  return m;
};

const compiledModules = new WeakMap<Uint8Array, Promise<WebAssembly.Module>>();

/** Compiles each artifact once: a submit runs the same program on many tests. */
export const compiled = (wasm: Uint8Array): Promise<WebAssembly.Module> => {
  let pending = compiledModules.get(wasm);
  if (!pending) {
    pending = WebAssembly.compile(wasm as Uint8Array<ArrayBuffer>);
    compiledModules.set(wasm, pending);
  }
  return pending;
};

export const runWasm = async (wasm: Uint8Array, request: RunRequest): Promise<RunResult<WasmMetrics>> => {
  const { limits } = request;
  checkLimits(limits);
  const encoder = new TextEncoder();
  const output = { stdout: [] as Uint8Array[], stderr: [] as Uint8Array[], bytes: 0 };

  /** Counts bytes written anywhere (console or files); returns how many still fit. */
  const spend = (bytes: number): number => {
    const allowed = Math.max(0, Math.min(bytes, limits.outputBytes - output.bytes));
    output.bytes += allowed;
    return allowed;
  };
  const sink = (target: Uint8Array[]) =>
    new ConsoleStdout((data) => {
      const allowed = spend(data.byteLength);
      if (allowed) target.push(data.slice(0, allowed));
      if (allowed < data.byteLength) throw new OutputLimit();
    });

  const fds: Fd[] = [
    new OpenFile(new File(encoder.encode(request.stdin), { readonly: true })),
    sink(output.stdout),
    sink(output.stderr),
    new PreopenDirectory("/", new Map()),
  ];
  const wasi = new WASI(["main"], [], fds, { debug: false });

  // Filled after instantiation; the import functions below only run once the program has started.
  const vm = { exports: undefined as Exports | undefined };
  const memory = () => vm.exports!.memory.buffer;
  const work = () => (vm.exports ? (vm.exports[WORK_EXPORT].value as bigint) : 0n);
  const clock = { slept: 0n };
  // Sleeping advances wall-clock time, not CPU time.
  const now = (id: number) => {
    const cpu = work() * NS_PER_WORK;
    if (id === CLOCK.PROCESS_CPUTIME || id === CLOCK.THREAD_CPUTIME) return cpu;
    return (id === CLOCK.REALTIME ? EPOCH_NS : 0n) + cpu + clock.slept;
  };
  const seed = { state: 0x2545f491 };

  const original = wasi.wasiImport as Record<string, Import>;
  const imports: Record<string, Import> = { ...original };

  imports.clock_time_get = ((id: number, _precision: bigint, time: number) => {
    if (id < CLOCK.REALTIME || id > CLOCK.THREAD_CPUTIME) return ERRNO.INVAL;
    new DataView(memory()).setBigUint64(time, now(id), true);
    return ERRNO.SUCCESS;
  }) as Import;
  imports.clock_res_get = ((id: number, resolution: number) => {
    if (id < CLOCK.REALTIME || id > CLOCK.THREAD_CPUTIME) return ERRNO.INVAL;
    new DataView(memory()).setBigUint64(resolution, NS_PER_WORK, true);
    return ERRNO.SUCCESS;
  }) as Import;
  imports.random_get = ((buf: number, len: number) => {
    randomBytes(seed, new Uint8Array(memory(), buf, len));
    return ERRNO.SUCCESS;
  }) as Import;

  // sleep()/nanosleep() wait in poll_oneoff on a clock: advance the simulated clock instead of busy-waiting.
  // WASI preview1 layout: subscription 48 bytes (userdata, tag, clock id/timeout/precision/flags), event 32 bytes.
  imports.poll_oneoff = ((subscriptions: number, events: number, count: number, eventCount: number) => {
    const view = new DataView(memory());
    let sleep = 0n;
    let fdReady = false;
    for (let i = 0; i < count; i++) {
      const sub = subscriptions + i * 48;
      const tag = view.getUint8(sub + 8);
      if (tag > 2) return ERRNO.INVAL;
      if (tag === 0 && view.getUint32(sub + 16, true) > CLOCK.THREAD_CPUTIME) return ERRNO.INVAL;
      if (tag !== 0) fdReady = true;
    }
    for (let i = 0; i < count; i++) {
      const sub = subscriptions + i * 48;
      const event = events + i * 32;
      const tag = view.getUint8(sub + 8);
      if (tag === 0) {
        const timeout = view.getBigUint64(sub + 24, true);
        const current = now(view.getUint32(sub + 16, true));
        const wait = view.getUint16(sub + 40, true) & 1 ? (timeout > current ? timeout - current : 0n) : timeout;
        if (wait > sleep) sleep = wait;
      }
      view.setBigUint64(event, view.getBigUint64(sub, true), true); // userdata
      // For descriptor subscriptions the fd is at the same offset as a clock id.
      view.setUint16(event + 8, tag !== 0 && !wasi.fds[view.getUint32(sub + 16, true)] ? ERRNO.BADF : ERRNO.SUCCESS, true);
      view.setUint8(event + 10, tag);
      view.setBigUint64(event + 16, 0n, true); // fd readiness: nbytes 0
      view.setUint16(event + 24, 0, true);
    }
    // stdin and files are always ready, so a poll that also waits on a descriptor returns without sleeping.
    if (!fdReady) clock.slept += sleep;
    view.setUint32(eventCount, count, true);
    return ERRNO.SUCCESS;
  }) as Import;

  // Files live in memory, so writing them is handled here instead of by the shim, which reallocates and copies
  // the whole file on every write that grows it (quadratic time for many small writes):
  // - each file keeps a buffer that grows geometrically; `file.data` is a view of its live part;
  // - growth is charged against the output limit before any memory is allocated, by the object behind the
  //   descriptor (after freopen, fd 1 may be a file). Charges are cumulative: a temp file rewritten 20 times counts
  //   20 times, like printing it would;
  // - O_APPEND is honoured on every write; creating a file or folder costs its name plus FS_ENTRY_COST.
  const FS_ENTRY_COST = 64;
  const FDFLAGS_APPEND = 1;
  const OFLAGS_CREAT = 1;
  const appendFds = new Set<number>();
  const buffers = new WeakMap<File, Uint8Array>();
  const charge = (bytes: number) => {
    if (spend(bytes) < bytes) throw new OutputLimit();
  };
  /** Resizes a file to `size` bytes (new bytes are zero), charging growth and growing its buffer geometrically. */
  const resize = (file: File, size: bigint) => {
    const old = file.data.byteLength;
    if (size > BigInt(old)) charge(size - BigInt(old) > BigInt(limits.outputBytes) ? limits.outputBytes + 1 : Number(size - BigInt(old)));
    const next = Number(size);
    let buffer = buffers.get(file) ?? file.data;
    if (next > buffer.byteLength) {
      const grown = new Uint8Array(Math.max(next, buffer.byteLength * 2, 64));
      grown.set(file.data);
      buffer = grown;
      buffers.set(file, buffer);
    } else if (next > old) buffer.fill(0, old, next);
    file.data = buffer.subarray(0, next);
  };
  const gather = (iovs: number, iovsLen: number) => {
    const view = new DataView(memory());
    const parts: Uint8Array[] = [];
    let total = 0;
    for (let i = 0; i < iovsLen; i++) {
      const part = new Uint8Array(memory(), view.getUint32(iovs + i * 8, true), view.getUint32(iovs + i * 8 + 4, true));
      parts.push(part);
      total += part.byteLength;
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const part of parts) {
      bytes.set(part, offset);
      offset += part.byteLength;
    }
    return bytes;
  };
  const writeFile = (target: OpenFile, bytes: Uint8Array, at: bigint) => {
    const end = at + BigInt(bytes.byteLength);
    if (end > BigInt(target.file.data.byteLength)) resize(target.file, end);
    target.file.data.set(bytes, Number(at));
  };
  const writable = (fd: number) => {
    const target = wasi.fds[fd];
    return target instanceof OpenFile && !target.file.readonly ? target : null;
  };
  imports.fd_write = ((fd: number, iovs: number, iovsLen: number, written: number) => {
    const target = writable(fd);
    if (!target) return original.fd_write!(fd as never, iovs as never, iovsLen as never, written as never);
    const bytes = gather(iovs, iovsLen);
    const at = appendFds.has(fd) ? BigInt(target.file.data.byteLength) : target.file_pos;
    writeFile(target, bytes, at);
    target.file_pos = at + BigInt(bytes.byteLength);
    new DataView(memory()).setUint32(written, bytes.byteLength, true);
    return ERRNO.SUCCESS;
  }) as Import;
  imports.fd_pwrite = ((fd: number, iovs: number, iovsLen: number, offset: bigint, written: number) => {
    const target = writable(fd);
    if (!target) return original.fd_pwrite!(fd as never, iovs as never, iovsLen as never, offset as never, written as never);
    const bytes = gather(iovs, iovsLen);
    writeFile(target, bytes, offset);
    new DataView(memory()).setUint32(written, bytes.byteLength, true);
    return ERRNO.SUCCESS;
  }) as Import;
  imports.fd_filestat_set_size = ((fd: number, size: bigint) => {
    const target = writable(fd);
    if (!target) return original.fd_filestat_set_size!(fd as never, size as never);
    resize(target.file, size);
    return ERRNO.SUCCESS;
  }) as Import;
  imports.fd_allocate = ((fd: number, offset: bigint, len: bigint) => {
    const target = writable(fd);
    if (!target) return original.fd_allocate!(fd as never, offset as never, len as never);
    if (offset + len > BigInt(target.file.data.byteLength)) resize(target.file, offset + len);
    return ERRNO.SUCCESS;
  }) as Import;
  imports.path_open = ((dir: number, dirflags: number, path: number, pathLen: number, oflags: number, base: bigint, inheriting: bigint, fdflags: number, opened: number) => {
    if (oflags & OFLAGS_CREAT) charge(pathLen + FS_ENTRY_COST);
    const ret = original.path_open!(dir as never, dirflags as never, path as never, pathLen as never, oflags as never, base as never, inheriting as never, fdflags as never, opened as never);
    if (ret === ERRNO.SUCCESS && fdflags & FDFLAGS_APPEND) appendFds.add(new DataView(memory()).getUint32(opened, true));
    return ret;
  }) as Import;
  imports.path_create_directory = ((dir: number, path: number, pathLen: number) => {
    charge(pathLen + FS_ENTRY_COST);
    return original.path_create_directory!(dir as never, path as never, pathLen as never);
  }) as Import;
  imports.fd_close = ((fd: number) => {
    appendFds.delete(fd);
    return original.fd_close!(fd as never);
  }) as Import;

  // Host side of the support code (src/runtime/wasm/support.ts).
  const host = {
    ub: null as Fault | null,
    memoryLimit: false,
    region: null as null | { work0: bigint; sp0: number; work: bigint; minSp: number; depth0: number; depthMax: number },
  };
  const closeRegion = () => {
    const exports = vm.exports;
    if (!host.region || !exports) return;
    // Every end updates the result, so the last end wins.
    host.region.work = work();
    host.region.minSp = Math.min(host.region.minSp, (exports[MIN_SP_EXPORT].value as number) >>> 0);
    host.region.depthMax = Math.max(host.region.depthMax, exports[DEPTH_MAX_EXPORT].value as number);
  };
  const embeddit = {
    ub: (kind: number, file: number, line: number, column: number) => {
      const bytes = new Uint8Array(memory());
      const name = file ? new TextDecoder().decode(bytes.subarray(file, bytes.indexOf(0, file))) : undefined;
      host.ub = {
        type: "undefined-behavior",
        ub: { kind: UNDEFINED_BEHAVIOR_KINDS[kind] ?? "invalid-value", ...(name ? { file: name, line, column } : {}) },
      };
    },
    memory_limit: () => void (host.memoryLimit = true),
    heap_limit: () => (Number.isFinite(limits.memoryBytes) ? Math.min(limits.memoryBytes, 0xffffffff) : 0xffffffff),
    region: (phase: number) => {
      const exports = vm.exports;
      if (!request.measureRegion || !exports) return;
      if (phase === 0 && !host.region) {
        // First begin opens the region: stack depth is measured from here.
        const sp = exports.__stack_pointer.value as number;
        const depth = exports[DEPTH_EXPORT].value as number;
        exports[MIN_SP_EXPORT].value = sp;
        exports[DEPTH_MAX_EXPORT].value = depth;
        host.region = { work0: work(), sp0: sp, work: work(), minSp: sp, depth0: depth, depthMax: depth };
      } else if (phase === 1) closeRegion();
    },
  };

  // exit() inside a measured call ends the region there, like a embeddit_measure_end() would. (exit() after the
  // harness's end extends the region to the exit: it can only overstate the work, never hide it; harnesses
  // return 0 from main, which does not call proc_exit.)
  imports.proc_exit = ((code: number) => {
    closeRegion();
    return original.proc_exit!(code as never);
  }) as Import;

  // Errors inside the shim (a bad pointer from the program, an unsupported call) become errno for the program.
  for (const [name, fn] of Object.entries(imports)) {
    imports[name] = ((...args: never[]) => {
      try {
        return fn(...args);
      } catch (error) {
        if (error instanceof WASIProcExit || error instanceof OutputLimit) throw error;
        // The engine's own stack ran out inside the call: let the run report stack-overflow.
        if (error instanceof Error && /call stack|too much recursion/i.test(error.message)) throw error;
        return error instanceof RangeError ? ERRNO.FAULT : ERRNO.NOSYS;
      }
    }) as Import;
  }

  const instance = await WebAssembly.instantiate(await compiled(wasm), { wasi_snapshot_preview1: imports, embeddit });
  const exports = (vm.exports = instance.exports as unknown as Exports);
  // Budgets at or above 2^63 mean no budget (the counter is a u64 compared unsigned; -1 is its maximum).
  exports[BUDGET_EXPORT].value = limits.work < 2 ** 63 ? BigInt(Math.floor(limits.work)) : -1n;
  exports[DEPTH_LIMIT_EXPORT].value = STACK_LIMIT_UNITS;
  const sp0 = exports.__stack_pointer.value as number;

  let exitCode: number | null = null;
  let fault: Fault | null = null;
  const started = performance.now();
  try {
    exitCode = wasi.start(instance as unknown as { exports: { memory: WebAssembly.Memory; _start: () => unknown } });
  } catch (error) {
    // The JS engine's own stack can still run out first for very large frames (deep recursion).
    const jsStackExhausted = error instanceof Error && /call stack|too much recursion/i.test(error.message);
    if (error instanceof OutputLimit) fault = { type: "output-limit" };
    else if (jsStackExhausted) fault = host.ub ?? { type: "stack-overflow" };
    else if (!(error instanceof WebAssembly.RuntimeError)) throw error;
    else if (host.ub) fault = host.ub;
    else if (host.memoryLimit) fault = { type: "memory-limit" };
    else if (work() > (exports[BUDGET_EXPORT].value as bigint)) fault = { type: "work-limit" };
    else if (exports[DEPTH_EXCEEDED_EXPORT].value || ((exports.__stack_pointer.value as number) >>> 0) > sp0) {
      // Too many nested calls, or the 8 MiB stack itself ran out: it is placed first in memory
      // (-Wl,--stack-first), so overflowing it wraps the stack pointer below address 0.
      fault = { type: "stack-overflow" };
    } else fault = { type: "crash", message: trapMessage(error) };
  }
  const wallMs = performance.now() - started;

  // Measure before calling any export: support functions are instrumented code, so they must not add work
  // or trip the budget or the depth limit (which may already be exhausted).
  const totalWork = work();
  const minSp = (exports[MIN_SP_EXPORT].value as number) >>> 0;
  const depthMax = exports[DEPTH_MAX_EXPORT].value as number;
  exports[BUDGET_EXPORT].value = -1n;
  exports[DEPTH_LIMIT_EXPORT].value = -1;
  if (!fault) {
    try {
      exports.__embeddit_check_heap();
    } catch (error) {
      if (!(error instanceof WebAssembly.RuntimeError) || !host.ub) throw error;
      fault = host.ub;
    }
  }

  const region = request.measureRegion ? host.region : null;
  const metrics: WasmMetrics = region
    ? {
        kind: "wasm",
        work: Number(region.work - region.work0),
        heapPeakBytes: exports.__embeddit_region_heap_peak(),
        stackPeakBytes:
          (region.minSp === NO_SP ? 0 : Math.max(0, region.sp0 - region.minSp)) +
          (region.depthMax - region.depth0) * BYTES_PER_DEPTH_UNIT,
        wallMs,
      }
    : {
        kind: "wasm",
        work: Number(totalWork),
        heapPeakBytes: exports.__embeddit_heap_peak(),
        stackPeakBytes: (minSp === NO_SP ? 0 : Math.max(0, sp0 - minSp)) + depthMax * BYTES_PER_DEPTH_UNIT,
        wallMs,
      };

  const decode = (chunks: Uint8Array[]) => {
    const decoder = new TextDecoder();
    return chunks.map((c) => decoder.decode(c, { stream: true })).join("") + decoder.decode();
  };
  return {
    stdout: decode(output.stdout),
    stderr: decode(output.stderr),
    exitCode: fault ? null : exitCode,
    fault,
    metrics,
  };
};
