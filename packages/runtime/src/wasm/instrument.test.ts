import { commands } from "@yowasp/clang";
import { spawnSync } from "node:child_process";
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WASI } from "node:wasi";
import { describe, expect, test } from "vitest";
import { BUDGET_EXPORT, DEPTH_EXCEEDED_EXPORT, DEPTH_EXPORT, DEPTH_LIMIT_EXPORT, FRAME_BASE, instrument, InstrumentError, MIN_SP_EXPORT, WORK_EXPORT } from "./instrument.ts";

const COMPILE_TIMEOUT = 120_000;
type Bytes = Uint8Array<ArrayBuffer>;

const compile = async (source: string, flags: string[] = []): Promise<Bytes> => {
  const out = await commands.clang(
    ["-O1", "-Wl,--export=__stack_pointer", "-Wl,-z,stack-size=8388608", ...flags, "main.c", "-o", "main.wasm"],
    { "main.c": source },
  );
  return out!["main.wasm"] as Bytes;
};

type Run = { stdout: string; work: bigint; stackPeak: number; trapped: boolean };

const run = async (wasm: Bytes, stdin: string, budget?: bigint): Promise<Run> => {
  const dir = mkdtempSync(join(tmpdir(), "ei-instr-"));
  const fds: number[] = [];
  try {
    writeFileSync(join(dir, "in"), stdin);
    fds.push(openSync(join(dir, "in"), "r"), openSync(join(dir, "out"), "w"));
    const wasi = new WASI({ version: "preview1", stdin: fds[0], stdout: fds[1], returnOnExit: true });
    const instance = await WebAssembly.instantiate(await WebAssembly.compile(wasm), { wasi_snapshot_preview1: wasi.wasiImport });
    const e = instance.exports as Record<string, WebAssembly.Global>;
    const sp0 = e.__stack_pointer!.value as number;
    if (budget !== undefined) e[BUDGET_EXPORT]!.value = budget;
    let trapped = false;
    try {
      wasi.start(instance as unknown as { exports: { memory: WebAssembly.Memory; _start: () => unknown } });
    } catch (error) {
      if (!(error instanceof WebAssembly.RuntimeError)) throw error;
      trapped = true;
    }
    return {
      stdout: readFileSync(join(dir, "out"), "utf8"),
      work: e[WORK_EXPORT]?.value ?? 0n,
      stackPeak: e[MIN_SP_EXPORT] ? sp0 - ((e[MIN_SP_EXPORT].value as number) >>> 0) : 0,
      trapped,
    };
  } finally {
    fds.forEach((fd) => closeSync(fd));
    rmSync(dir, { recursive: true, force: true });
  }
};

// ---------- hand-built modules for exact counts ----------

const u = (n: number): number[] => {
  const out: number[] = [];
  do {
    let b = n & 0x7f;
    n >>>= 7;
    if (n) b |= 0x80;
    out.push(b);
  } while (n);
  return out;
};
/** Signed LEB128 for i32.const operands. */
const sleb = (n: number): number[] => {
  const out: number[] = [];
  for (;;) {
    const b = n & 0x7f;
    n >>= 7;
    if ((n === 0 && !(b & 0x40)) || (n === -1 && b & 0x40)) return [...out, b];
    out.push(b | 0x80);
  }
};
const vec = (items: number[][]) => [...u(items.length), ...items.flat()];
const str = (s: string) => [...u(s.length), ...new TextEncoder().encode(s)];
const sec = (id: number, body: number[]) => [id, ...u(body.length), ...body];
const I32 = 0x7f;

type Func = { type: number; locals?: [number, number][]; body: number[] };

/**
 * A module with: type 0 = () -> (), type 1 = (i32) -> (); an exported mutable i32 global
 * "__stack_pointer" (index 0, value 1000); one memory page; a funcref table holding every function.
 */
const build = (funcs: Func[], extra: { datacount?: boolean; data?: number[]; tag?: boolean } = {}): Bytes => {
  const body = [
    0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00,
    ...sec(1, vec([[0x60, 0x00, 0x00], [0x60, 0x01, I32, 0x00]])),
    ...sec(3, vec(funcs.map((f) => u(f.type)))),
    ...sec(4, vec([[0x70, 0x00, ...u(funcs.length)]])),
    ...sec(5, vec([[0x00, 0x01]])),
    ...(extra.tag ? sec(13, vec([[0x00, 0x00]])) : []),
    ...sec(6, vec([[I32, 0x01, 0x41, ...sleb(1000), 0x0b]])),
    ...sec(7, vec([[...str("__stack_pointer"), 0x03, 0x00], ...funcs.map((_, i) => [...str(`f${i}`), 0x00, ...u(i)])])),
    ...sec(9, vec([[0x00, 0x41, 0x00, 0x0b, ...vec(funcs.map((_, i) => u(i)))]])),
    ...(extra.datacount ? sec(12, u(1)) : []),
    ...sec(10, vec(funcs.map((f) => {
      const fn = [...vec((f.locals ?? []).map(([n, t]) => [...u(n), t])), ...f.body, 0x0b];
      return [...u(fn.length), ...fn];
    }))),
    ...(extra.data ? sec(11, vec([[0x01, ...u(extra.data.length), ...extra.data]])) : []),
  ];
  return new Uint8Array(body);
};

const exec = async (module: Bytes, func: string, ...args: number[]) => {
  const wasm = instrument(module);
  const instance = await WebAssembly.instantiate(await WebAssembly.compile(wasm), {});
  const e = instance.exports as Record<string, WebAssembly.Global & ((...a: number[]) => void)>;
  e[func]!(...args);
  return { work: e[WORK_EXPORT]!.value as bigint, minSp: (e[MIN_SP_EXPORT]!.value as number) >>> 0 };
};

describe("exact counts on hand-built modules", () => {
  test("loop back-edges count every iteration: entry + 3 iterations", async () => {
    // local i; loop { i++; br_if 0 (i < 3) }
    const m = build([{ type: 0, locals: [[1, I32]], body: [
      0x03, 0x40, 0x20, 0x00, 0x41, 0x01, 0x6a, 0x22, 0x00, 0x41, 0x03, 0x48, 0x0d, 0x00, 0x0b,
    ] }]);
    expect((await exec(m, "f0")).work).toBe(4n);
  });

  test("memory.fill of 160 bytes adds 160/16 = 10; memory.copy of 32 adds 2", async () => {
    const fill = build([{ type: 0, body: [0x41, 0x00, 0x41, 0x07, 0x41, ...sleb(160), 0xfc, 0x0b, 0x00] }]);
    expect((await exec(fill, "f0")).work).toBe(11n);
    const copy = build([{ type: 0, body: [0x41, 0x00, 0x41, ...sleb(64), 0x41, ...sleb(32), 0xfc, 0x0a, 0x00, 0x00] }]);
    expect((await exec(copy, "f0")).work).toBe(3n);
  });

  test("memory.init is weighted like the other bulk operations", async () => {
    const m = build([{ type: 0, body: [0x41, 0x00, 0x41, 0x00, 0x41, 0x20, 0xfc, 0x08, 0x00, 0x00] }], {
      datacount: true,
      data: Array(32).fill(1),
    });
    expect((await exec(m, "f0")).work).toBe(3n);
  });

  test("recursion through call_indirect counts every call", async () => {
    // f(n): if (n > 0) call_indirect type1 (n - 1, table[0])
    const m = build([{ type: 1, body: [
      0x20, 0x00, 0x41, 0x00, 0x4a, 0x04, 0x40, 0x20, 0x00, 0x41, 0x01, 0x6b, 0x41, 0x00, 0x11, 0x01, 0x00, 0x0b,
    ] }]);
    expect((await exec(m, "f0", 10)).work).toBe(11n);
  });

  test("the extra local goes after the parameter and 300 locals, overwriting neither", async () => {
    // param p = 5; local 300 = 7; memory.fill(0, 1, 32) uses the extra local; then trap unless p + local300 == 12
    const m = build([{ type: 1, locals: [[300, I32]], body: [
      0x41, 0x07, 0x21, ...u(300),
      0x41, 0x00, 0x41, 0x01, 0x41, ...sleb(32), 0xfc, 0x0b, 0x00,
      0x20, 0x00, 0x20, ...u(300), 0x6a, 0x41, 0x0c, 0x47, 0x04, 0x40, 0x00, 0x0b,
    ] }]);
    expect((await exec(m, "f0", 5)).work).toBe(3n);
  });

  test("call depth is weighted by the callee's frame and limited deterministically", async () => {
    // f(n): if (n > 0) call f(n - 1)   (direct recursion); frame cost = 1 param + 1 extra local + FRAME_BASE
    const m = instrument(build([{ type: 1, body: [0x20, 0x00, 0x41, 0x00, 0x4a, 0x04, 0x40, 0x20, 0x00, 0x41, 0x01, 0x6b, 0x10, 0x00, 0x0b] }]));
    const cost = 1 + FRAME_BASE; // the extra i32 local is added by instrument() after costs are measured
    const instance = await WebAssembly.instantiate(await WebAssembly.compile(m), {});
    const e = instance.exports as Record<string, WebAssembly.Global & ((n: number) => void)>;
    e[DEPTH_LIMIT_EXPORT]!.value = 10 * cost;
    e.f0!(10); // 10 nested calls: allowed, depth back to 0
    expect(e[DEPTH_EXPORT]!.value).toBe(0);
    expect(e[DEPTH_EXCEEDED_EXPORT]!.value).toBe(0);
    expect(() => e.f0!(11)).toThrow(WebAssembly.RuntimeError);
    expect(e[DEPTH_EXCEEDED_EXPORT]!.value).toBe(1);
  });

  test("SP writes track the minimum; a module that never writes SP keeps the sentinel", async () => {
    const lower = build([{ type: 0, body: [0x23, 0x00, 0x41, 0x30, 0x6b, 0x24, 0x00] }]);
    expect((await exec(lower, "f0")).minSp).toBe(952);
    const none = build([{ type: 0, body: [] }]);
    expect((await exec(none, "f0")).minSp).toBe(0xffffffff);
  });

  test("layouts with datacount and tag sections stay valid", () => {
    for (const extra of [{ datacount: true, data: [1, 2] }, { tag: true }]) {
      const m = build([{ type: 0, body: [] }], extra);
      expect(WebAssembly.validate(m)).toBe(true);
      expect(WebAssembly.validate(instrument(m))).toBe(true);
    }
  });

  test("a module is not instrumented twice", () => {
    const m = build([{ type: 0, body: [] }]);
    expect(() => instrument(instrument(m))).toThrow(/already instrumented/);
  });
});

// ---------- real programs from the toolchain ----------

const SUM = `#include <stdio.h>
int main(void) { int n; long s = 0; if (scanf("%d", &n) != 1) return 1;
  for (volatile int i = 0; i < n; i++) s += i; /* volatile: no closed-form sum */
  printf("%ld\\n", s % 10); /* same output length for every n */ return 0; }`;

const RECURSION = `#include <stdio.h>
static long depth(int n) { volatile char pad[64]; pad[0] = (char)n; return n == 0 ? pad[0] : 1 + depth(n - 1); }
int main(void) { int n; if (scanf("%d", &n) != 1) return 1; printf("%ld\\n", depth(n)); return 0; }`;

describe("instrumented C programs", () => {
  test(
    "output is unchanged and work grows by exactly the same amount per 1000 iterations",
    async () => {
      const plain = await compile(SUM);
      const wasm = instrument(plain);
      const [a, b, c] = await Promise.all([1000, 2000, 3000].map((n) => run(wasm, `${n}`)));
      expect(a!.stdout).toBe((await run(plain, "1000")).stdout);
      expect(b!.work - a!.work).toBe(c!.work - b!.work);
      expect(b!.work - a!.work).toBeGreaterThanOrEqual(1000n);
    },
    COMPILE_TIMEOUT,
  );

  test(
    "the same run gives the same work every time",
    async () => {
      const wasm = instrument(await compile(SUM));
      const runs = await Promise.all(Array.from({ length: 5 }, () => run(wasm, "5000")));
      expect(new Set(runs.map((r) => r.work)).size).toBe(1);
    },
    COMPILE_TIMEOUT,
  );

  test(
    "the budget stops an endless loop exactly one unit past it",
    async () => {
      const wasm = instrument(await compile(`int main(void) { volatile int x = 0; for (;;) x++; }`));
      const result = await run(wasm, "", 1_000_000n);
      expect(result.trapped).toBe(true);
      expect(result.work).toBe(1_000_001n);
    },
    COMPILE_TIMEOUT,
  );

  test(
    "peak stack grows with recursion depth",
    async () => {
      const wasm = instrument(await compile(RECURSION, ["-O0"]));
      const [small, big] = await Promise.all([run(wasm, "1000"), run(wasm, "2000")]);
      expect(big.stdout).toBe("2000\n");
      expect(big.stackPeak - small.stackPeak).toBeGreaterThanOrEqual(1000 * 64);
    },
    COMPILE_TIMEOUT,
  );

  test(
    "C++ modules are instrumented and stay valid",
    async () => {
      const out = await commands["clang++"](["-O1", "-fno-exceptions", "-Wl,--export=__stack_pointer", "m.cpp", "-o", "m.wasm"], {
        "m.cpp": `#include <array>\n#include <cstdio>\nint main(){ std::array<int,4> a{1,2,3,4}; int s=0; for(int x: a) s+=x; std::printf("%d\\n", s); }`,
      });
      const wasm = instrument(out!["m.wasm"] as Bytes);
      expect((await run(wasm, "")).stdout).toBe("10\n");
    },
    COMPILE_TIMEOUT,
  );

  test(
    "a 20 000-statement function does not overflow the call stack",
    async () => {
      const lines = Array.from({ length: 20_000 }, (_, i) => `  x = x * 31 + ${i};`).join("\n");
      const wasm = instrument(await compile(`#include <stdio.h>\nint main(void) { volatile unsigned x = 1;\n${lines}\n  printf("%u\\n", x); }`, ["-O0"]));
      expect((await run(wasm, "")).stdout).toMatch(/^\d+\n$/);
    },
    COMPILE_TIMEOUT,
  );
});

describe("rejected input", () => {
  test.each([
    ["empty", new Uint8Array()],
    ["not wasm", new TextEncoder().encode("hello world, not a module")],
    ["truncated", new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, 0x01, 0x10, 0x01])],
  ])("%s", (_name, bytes) => {
    expect(() => instrument(bytes)).toThrow(InstrumentError);
  });

  test(
    "a module without the __stack_pointer export",
    async () => {
      const out = await commands.clang(["-O1", "main.c", "-o", "main.wasm"], { "main.c": "int main(void) { return 0; }" });
      expect(() => instrument(out!["main.wasm"] as Bytes)).toThrow(/__stack_pointer/);
    },
    COMPILE_TIMEOUT,
  );

  test(
    "SIMD code",
    async () => {
      const simd = await compile(
        `#include <wasm_simd128.h>\nint main(void) { v128_t a = wasm_i32x4_splat(1); return wasm_i32x4_extract_lane(wasm_i32x4_add(a, a), 0) - 2; }`,
        ["-msimd128", "-O0"],
      );
      expect(() => instrument(simd)).toThrow(/SIMD/);
    },
    COMPILE_TIMEOUT,
  );

  test(
    "mutated modules either instrument to a valid module or throw InstrumentError (seeded fuzz)",
    async () => {
      const original = await compile(SUM);
      let seed = 42;
      const random = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32;
      let instrumented = 0;
      for (let i = 0; i < 3000; i++) {
        const m = original.slice();
        for (let k = 1 + Math.floor(random() * 4); k > 0; k--) m[Math.floor(random() * m.length)] = Math.floor(random() * 256);
        try {
          expect(WebAssembly.validate(instrument(m))).toBe(true);
          instrumented++;
        } catch (error) {
          expect(error).toBeInstanceOf(InstrumentError);
        }
      }
      // Most mutants fail the up-front validation; enough must still reach the rewriter.
      expect(instrumented).toBeGreaterThanOrEqual(50);
    },
    COMPILE_TIMEOUT,
  );
});

test("plain Node can run the module (type stripping, as used by scripts and the Node adapter)", () => {
  const url = new URL("./instrument.ts", import.meta.url).href;
  const code = `import { instrument } from ${JSON.stringify(url)}; console.log(typeof instrument);`;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8" });
  expect(result.stderr).toBe("");
  expect(result.stdout.trim()).toBe("function");
});
