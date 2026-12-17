/**
 * Compiles a CompileRequest to an instrumented wasm Artifact with the YoWASP clang toolchain.
 * Environment-agnostic: the browser worker will pass the toolchain it downloads, tests pass
 * `@yowasp/clang` from node_modules, so both compile exactly the same way.
 *
 * Steps: validate paths and standard → build the support object once (fixed flags, cached per toolchain)
 * → compile the user's .c/.cpp files with the user's -std/-O plus warnings and UBSan → link with the
 * support object (allocation wrappers, 8 MiB stack, 512 MiB memory cap) → instrument.
 * The support object is always compiled as C (its symbols have C linkage), also for C++ tasks.
 * C++ is compiled with -fno-exceptions: exception handling does not link in this toolchain.
 * In a C++ task, .c files are compiled as C++ too (one -x for all sources), as in a single C++ build.
 * Hidden task files (e.g. a function task's harness.c) are not secret: diagnostics may quote them.
 * A time limit for the compiler is enforced by the caller, which terminates the worker.
 */
import { checkLanguage } from "../languages.ts";
import { validateSourceFiles, type CompileRequest, type CompileResult, type Diagnostic } from "../types.ts";
import { cleanLog, parseDiagnostics } from "./diagnostics.ts";
import { instrument, InstrumentError } from "./instrument.ts";
import { SUPPORT_COMPILE_FLAGS, SUPPORT_DIR, SUPPORT_LINK_FLAGS, supportFiles } from "./support.ts";

export type Tree = { [name: string]: Tree | string | Uint8Array };
export type ToolOptions = {
  stdout?: ((bytes: Uint8Array | null) => void) | null;
  stderr?: ((bytes: Uint8Array | null) => void) | null;
  fetchProgress?: (event: { totalLength: number; doneLength: number }) => void;
};
export type ClangCommand = (args: string[], files?: Tree, options?: ToolOptions) => Promise<Tree> | Tree | undefined;
/** The `commands` object of @yowasp/clang (or the same bundle served to the browser). */
export type Toolchain = { clang: ClangCommand; "clang++": ClangCommand };

const OPTIMIZATIONS = ["O0", "O1", "O2", "O3", "Os"];

// Same warning set as the CI checks of lesson content; -Wpedantic only for ISO standards (GNU modes allow extensions).
const WARNINGS = ["-Wall", "-Wextra"];
// Template instantiation is the one depth that overflows the JS stack inside the wasm compiler before clang's own
// limit (near depth 350); other limits stay at clang's defaults.
const TEMPLATE_DEPTH = "-ftemplate-depth=200";
const HOST_IMPORTS = ["ub", "memory_limit", "heap_limit", "region"];
// --stack-first pins the layout run.ts relies on: a stack overflow wraps the stack pointer below address 0.
const LINK_FLAGS = ["-Wl,--export=__stack_pointer", "-Wl,--stack-first", "-Wl,-z,stack-size=8388608", "-Wl,--max-memory=536870912"];
// clock() and friends: WASI has no process clock; the emulation reads the (deterministic) host clock.
const EMULATION_COMPILE = ["-D_WASI_EMULATED_PROCESS_CLOCKS"];
const EMULATION_LINK = ["-lwasi-emulated-process-clocks"];
const OUTPUT = "program.wasm";
const SUPPORT_OBJECT = "support.o";

// Names the support code defines or the linker wraps; a user definition clashes with them.
const RESERVED = /^(__embeddit|embeddit_|__wrap_|__real_|__ubsan_|__ei_)/;

const supportObjects = new WeakMap<Toolchain, Promise<Uint8Array>>();

const supportObject = async (toolchain: Toolchain): Promise<Uint8Array> => {
  let object = supportObjects.get(toolchain);
  if (!object) {
    object = (async () => {
      const files: Tree = { [SUPPORT_DIR]: Object.fromEntries(supportFiles().map((f) => [f.path.split("/")[1]!, f.content])) };
      const out = await toolchain.clang(["-O2", "-std=c11", `-I${SUPPORT_DIR}`, "-c", `${SUPPORT_DIR}/support.c`, "-o", SUPPORT_OBJECT], files);
      return out![SUPPORT_OBJECT] as Uint8Array;
    })();
    supportObjects.set(toolchain, object);
    object.catch(() => supportObjects.delete(toolchain));
  }
  return object;
};

export const toTree = (files: { path: string; content: string | Uint8Array }[]): Tree => {
  const root: Tree = {};
  for (const { path, content } of files) {
    const parts = path.split("/");
    let dir = root;
    for (const part of parts.slice(0, -1)) dir = (dir[part] ??= {}) as Tree;
    dir[parts.at(-1)!] = content;
  }
  return root;
};

const failure = (message: string, log = message): CompileResult => ({ ok: false, diagnostics: [{ severity: "error", message }], log });

/** Rewrites clashes with support code into a message the learner can act on. */
const explainReserved = (diagnostics: Diagnostic[]): Diagnostic[] => {
  return diagnostics.map((d) => {
    const symbol = /^duplicate symbol: (\S+)/.exec(d.message)?.[1];
    return symbol && RESERVED.test(symbol) ? { ...d, message: `'${symbol}' is a name reserved by EmbeddIt; rename it` } : d;
  });
};

export const compileWasm = async (toolchain: Toolchain, request: CompileRequest): Promise<CompileResult> => {
  const pathProblem = validateSourceFiles(request.files);
  if (pathProblem) return failure(pathProblem);
  const languageProblem = checkLanguage(request);
  if (languageProblem) return failure(languageProblem);
  const cpp = request.language === "cpp";
  if (!OPTIMIZATIONS.includes(request.optimization)) return failure(`unsupported optimization level: ${request.optimization}`);
  const misplaced = !cpp && request.files.find((f) => f.path.endsWith(".cpp"));
  if (misplaced) return failure(`${misplaced.path} is a C++ file, but this task is in C`);
  const sources = request.files.map((f) => f.path).filter((p) => (cpp ? /\.(c|cpp)$/ : /\.c$/).test(p));
  if (!sources.length) return failure(cpp ? "no .cpp or .c file to compile" : "no .c file to compile");

  const tree = toTree([
    ...request.files,
    ...supportFiles().filter((f) => f.path.endsWith(".h")),
    { path: `${SUPPORT_DIR}/${SUPPORT_OBJECT}`, content: await supportObject(toolchain) },
  ]);
  const args = [
    `-std=${request.std}`,
    `-${request.optimization}`,
    "-fno-color-diagnostics",
    ...WARNINGS,
    ...(request.std.startsWith("gnu") ? [] : ["-Wpedantic"]),
    ...(cpp ? [TEMPLATE_DEPTH] : []),
    ...SUPPORT_COMPILE_FLAGS,
    ...EMULATION_COMPILE,
    ...(cpp ? ["-fno-exceptions"] : []),
    "-x",
    cpp ? "c++" : "c",
    ...sources,
    "-x",
    "none",
    `${SUPPORT_DIR}/${SUPPORT_OBJECT}`,
    ...SUPPORT_LINK_FLAGS,
    ...LINK_FLAGS,
    ...EMULATION_LINK,
    "-o",
    OUTPUT,
  ];

  const chunks: string[] = [];
  const decoder = new TextDecoder();
  const capture = (bytes: Uint8Array | null) => void (bytes && chunks.push(decoder.decode(bytes, { stream: true })));
  let out: Tree | undefined;
  try {
    out = await toolchain[cpp ? "clang++" : "clang"](args, tree, { stdout: capture, stderr: capture });
  } catch (error) {
    const log = chunks.join("");
    // YoWASP's Exit error (numeric exit code plus the file tree): the tool ran and failed (compile or link errors).
    if (error instanceof Error && typeof (error as { code?: unknown }).code === "number" && "files" in error) {
      return { ok: false, diagnostics: explainReserved(parseDiagnostics(log)), log: cleanLog(log) };
    }
    // The program made the compiler itself fail. Both are about the user's code, so they are compile errors.
    // Stack exhaustion is a RangeError in V8/JSC and an InternalError in Firefox; match the message, not the class.
    if (error instanceof Error && /call stack|too much recursion/i.test(error.message)) {
      return failure("the program is too deeply nested for the browser compiler (deep templates, recursion in constexpr or very long expressions); simplify it", cleanLog(log));
    }
    if (error instanceof WebAssembly.RuntimeError) {
      // e.g. wasm-ld asserts on some references to wrapped names such as __real_malloc instead of reporting them.
      return failure(
        "the compiler crashed on this program; if it uses names starting with __embeddit, embeddit_, __wrap_, __real_ or __ubsan_, rename them",
        cleanLog(log),
      );
    }
    throw error;
  }

  const log = chunks.join("");
  const wasm = out?.[OUTPUT];
  if (!(wasm instanceof Uint8Array)) throw new Error("compiler produced no output");
  const reserved = "the program defines or exports a name reserved by EmbeddIt; rename it";

  // A program that replaced a host import (by spelling its asm label) would run without limits or reports.
  const linked = await WebAssembly.compile(wasm as Uint8Array<ArrayBuffer>).catch(() => null);
  if (!linked) return failure(reserved, cleanLog(log));
  const imported = new Set(WebAssembly.Module.imports(linked).filter((i) => i.module === "embeddit").map((i) => i.name));
  if (HOST_IMPORTS.some((name) => !imported.has(name))) return failure(reserved, cleanLog(log));

  let data: Uint8Array<ArrayBuffer>;
  try {
    data = instrument(wasm);
  } catch (error) {
    // e.g. the program exports __ei_work or __ei_budget itself.
    if (error instanceof InstrumentError) return failure(reserved, cleanLog(log));
    throw error;
  }
  return { ok: true, artifact: { kind: "wasm", data }, diagnostics: parseDiagnostics(log), log: cleanLog(log) };
};
