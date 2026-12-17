/**
 * The contract between the UI / judge and every code runtime (ADR-002, ADR-004).
 * UI and judge depend only on these types, never on a concrete toolchain.
 * Ported from the prototype; only the `wasm` target exists so far.
 */

/** One file of the program. `path` is relative ("main.c", "lib/list.h"); see validateSourceFiles. */
export type SourceFile = { path: string; content: string };

export type OptimizationLevel = "O0" | "O1" | "O2" | "O3" | "Os";

export type CompileRequest = {
  /**
   * The whole program: the user's files plus task files (e.g. the hidden harness of a function task).
   * The runtime adds its own support files under `__embeddit/`, which no valid source path can reach.
   */
  files: SourceFile[];
  /** A registered language id (languages.ts). */
  language: string;
  /** Passed as `-std=`; must be one of the language's standards. */
  std: string;
  optimization: OptimizationLevel;
};

export type Diagnostic = {
  /** Absent for driver and linker messages that name no source location. */
  file?: string;
  /** 1-based. */
  line?: number;
  /** 1-based, in bytes as the compiler counts them. */
  column?: number;
  severity: "error" | "warning" | "note";
  message: string;
  /** Warning option that produced it, e.g. "-Wunused-variable". */
  flag?: string;
};

export type RuntimeKind = Metrics["kind"];

/** Compiled program, opaque to the UI. Plain data so it can be stored and re-run. */
export type Artifact = { readonly kind: RuntimeKind; readonly data: Uint8Array };

/** `ok: false` covers compile and link errors and a compiler stopped by the time limit. `log` is the raw output. */
export type CompileResult =
  | { ok: true; artifact: Artifact; diagnostics: Diagnostic[]; log: string }
  | { ok: false; diagnostics: Diagnostic[]; log: string };

/**
 * Hard limits for one run; the runtime reports which one stopped the program.
 * - `work`: deterministic budget in work units, the same on any machine.
 * - `memoryBytes`: live heap.
 * - `outputBytes`: stdout + stderr together.
 * - `wallMs`: backstop against hangs; the worker is killed.
 */
export type Limits = {
  work: number;
  memoryBytes: number;
  outputBytes: number;
  wallMs: number;
};

/** Limits when a task sets none, and for lesson examples. */
export const DEFAULT_LIMITS: Limits = { work: 1e9, memoryBytes: 64 << 20, outputBytes: 1 << 20, wallMs: 10_000 };

/** Throws unless every limit is a positive number (Infinity allowed: no limit). */
export const checkLimits = (limits: Limits): void => {
  for (const key of ["work", "memoryBytes", "outputBytes", "wallMs"] as const) {
    if (!(limits[key] > 0)) throw new Error(`limits.${key} must be a positive number`);
  }
};

/** stdin is encoded as UTF-8; stdout/stderr are decoded as UTF-8 (invalid bytes become U+FFFD). */
export type RunRequest = {
  stdin: string;
  limits: Limits;
  /**
   * Function tasks: metrics cover only the region the hidden harness marks around the call.
   * Off for everything else, so user code cannot shrink its own metrics with the markers.
   */
  measureRegion?: boolean;
};

/**
 * Stable keys, translated by the UI. Support code reports them by index, so only append:
 * never reorder or remove.
 */
export const UNDEFINED_BEHAVIOR_KINDS = [
  "signed-integer-overflow",
  /** Division or remainder by zero, or INT_MIN / -1. */
  "division-overflow",
  "shift-out-of-bounds",
  "array-index-out-of-bounds",
  "pointer-overflow",
  "null-pointer-access",
  "invalid-value",
  "builtin-unreachable-reached",
  "missing-return",
  "vla-bound-not-positive",
  "float-cast-overflow",
  "null-argument",
  "null-return",
  "alignment-assumption",
  "invalid-builtin-use",
  /** Write just past or before a heap block, found by canaries (no AddressSanitizer in the browser). */
  "heap-buffer-overflow",
  /** Never emitted on wasm; kept for index stability with the prototype. */
  "function-type-mismatch",
  "double-free",
  /** free() of a pointer that malloc did not return. */
  "invalid-free",
  "misaligned-access",
  /** Access through a pointer to an object too small for the accessed type. */
  "access-outside-object",
] as const;

export type UndefinedBehaviorKind = (typeof UNDEFINED_BEHAVIOR_KINDS)[number];

/** Undefined behavior detected at run time, pointing at the user's source when known. */
export type UndefinedBehavior = {
  kind: UndefinedBehaviorKind;
  file?: string;
  line?: number;
  column?: number;
};

/**
 * Why a program did not finish normally. The judge maps it to a verdict:
 * `memory-limit` → MLE; `work-limit`, `wall-limit` → TLE; any other fault, or a non-zero exit → RE.
 */
export type Fault =
  | { type: "undefined-behavior"; ub: UndefinedBehavior }
  | { type: "stack-overflow" }
  /** Invalid memory access, a WebAssembly trap, abort(), failed assert(). */
  | { type: "crash"; message: string }
  | { type: "memory-limit" }
  | { type: "work-limit" }
  | { type: "wall-limit" }
  | { type: "output-limit" };

export type WasmMetrics = {
  kind: "wasm";
  /** Function entries + loop iterations + bulk-memory bytes / 16. */
  work: number;
  heapPeakBytes: number;
  stackPeakBytes: number;
  /** Reference only: noisy in the browser. */
  wallMs: number;
};

/** One member per target; the emulator and Linux targets add theirs. */
export type Metrics = WasmMetrics;

export type RunResult<M extends Metrics = Metrics> = {
  stdout: string;
  stderr: string;
  /** Always null when `fault` is set. */
  exitCode: number | null;
  fault: Fault | null;
  /** Null after `wall-limit` (the run was killed) or when a crash left no measurements. */
  metrics: M | null;
};

/**
 * `load()` is idempotent; `compile()` and `run()` load on first use. Calls run one at a time.
 * `dispose()` terminates the workers and rejects pending calls. Promises reject only when the runtime
 * itself fails (download, toolchain crash), never because of the user's program.
 */
export interface Runtime<M extends Metrics = Metrics> {
  readonly kind: M["kind"];
  load(onProgress?: (loadedBytes: number, totalBytes: number) => void): Promise<void>;
  compile(request: CompileRequest): Promise<CompileResult>;
  run(artifact: Artifact, request: RunRequest): Promise<RunResult<M>>;
  dispose(): void;
}

const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;

/**
 * Checks paths of user and task files: relative, each segment starting with a letter or digit (so no
 * `..`, dotfiles, the reserved `__embeddit/`, or names a compiler would read as flags like `-o`),
 * unique ignoring case, and no file used as a folder. Returns a problem, or null when valid.
 */
export const validateSourceFiles = (files: readonly SourceFile[]): string | null => {
  const seen = new Set<string>();
  for (const { path } of files) {
    if (path.length > 128 || !path.split("/").every((part) => SEGMENT.test(part))) return `invalid path: ${path}`;
    const key = path.toLowerCase();
    if (seen.has(key)) return `duplicate path: ${path}`;
    seen.add(key);
  }
  for (const key of seen) {
    const parts = key.split("/");
    for (let i = 1; i < parts.length; i++) {
      const folder = parts.slice(0, i).join("/");
      if (seen.has(folder)) return `path used as both file and folder: ${folder}`;
    }
  }
  return null;
};
